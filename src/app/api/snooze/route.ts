import { NextResponse, NextRequest } from "next/server";
import { z } from "zod";
import { inngest } from "@/inngest/client";
import { protocolCancelled, snoozePressed } from "@/inngest/events";
import {
  getSession,
  hasDebounceFired,
  logEvent,
  markRunCancelled,
  resetWave,
  updateSession,
} from "@/db/queries";
import { DEBOUNCE_MS } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  sessionId: z.string().min(1),
  waveId: z.string().min(1),
  tapCount: z.number().int().min(1).max(99),
  scenario: z.enum(["sunday", "boss_meeting"]),
  sabotage: z.object({
    flakyWifi: z.boolean(),
    emptyTank: z.boolean(),
    coldBoiler: z.boolean(),
  }),
});

const ACTIVE = new Set(["mercy", "running", "waiting_proof"]);

/**
 * Every SNOOZE tap lands here. The first tap of a new wave resets the session
 * (fresh device states + a new durable run record) and supersedes any run still
 * in flight; every tap emits butler/snooze.pressed, which snooze-intake
 * debounces into a single protocol.start.
 */
export async function POST(req: NextRequest) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Bad request", issues: parsed.error.issues }, { status: 400 });
    }
    const { sessionId, waveId, tapCount, scenario, sabotage } = parsed.data;

    const session = await getSession(sessionId);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const sameWave = session.current_wave === waveId;
    if (sameWave) {
      // A finished wave keeps its id in sessions.current_wave — a late/duplicate
      // tap must not resurrect it. Same for taps after the debounce already
      // fired or after the run moved past the mercy window.
      if (!ACTIVE.has(session.status)) {
        return NextResponse.json({ ok: true, ignored: true, waveId, tapCount });
      }
      if (session.status !== "mercy" || (await hasDebounceFired(sessionId, waveId))) {
        return NextResponse.json({ ok: true, ignored: true, waveId, tapCount });
      }
    }

    const wasActive = ACTIVE.has(session.status) && session.current_wave !== null;
    const isNewWave = !sameWave || !ACTIVE.has(session.status);

    if (isNewWave) {
      if (wasActive && session.current_wave && session.current_wave !== waveId) {
        // Freeze the superseded run in history and cancel it in Inngest.
        await markRunCancelled(sessionId, session.current_wave, "superseded");
        await logEvent(
          sessionId,
          5,
          "Sleep & Cancel",
          "cancelled",
          "Superseded by a fresh snooze wave — cancelOn stopped the old run",
          {
            waveId: session.current_wave,
            stepKey: "mercy",
            meta: { reason: "superseded" },
          },
        );
        await inngest.send(protocolCancelled.create({ sessionId, reason: "superseded" }));
      }
      await resetWave(sessionId, waveId, scenario, sabotage);
    } else {
      await updateSession(
        sessionId,
        {
          scenario,
          sabotage_flags: sabotage,
          status: "mercy",
        },
        waveId,
      );
    }

    await logEvent(
      sessionId,
      8,
      "Debounce",
      "running",
      `${tapCount} snooze tap${tapCount === 1 ? "" : "s"} buffered — debounce fires 3s after the last tap`,
      {
        waveId,
        stepKey: "snooze",
        meta: { tapCount, debounceMs: DEBOUNCE_MS },
      },
    );

    await inngest.send(snoozePressed.create({ sessionId, waveId, tapCount }));
    return NextResponse.json({ ok: true, waveId, tapCount });
  } catch (err) {
    console.error("[api/snooze] failed", err);
    return NextResponse.json({ error: "Could not register snooze" }, { status: 500 });
  }
}
