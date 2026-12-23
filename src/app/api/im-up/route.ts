import { NextResponse, NextRequest } from "next/server";
import { z } from "zod";
import { inngest } from "@/inngest/client";
import { protocolCancelled } from "@/inngest/events";
import { getSession, logEvent, updateSession } from "@/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ sessionId: z.string().min(1) });

const ACTIVE = new Set(["mercy", "running", "waiting_proof"]);

/**
 * "Nevermind, I'm Up!" — emits butler/protocol.cancelled, which cancels the
 * orchestrator via cancelOn (Day 5). Also clears current_wave so a protocol
 * that hasn't started yet (still debouncing) exits at its stale-run guard.
 */
export async function POST(req: NextRequest) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Bad request" }, { status: 400 });
    }
    const { sessionId } = parsed.data;

    const session = await getSession(sessionId);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    if (!ACTIVE.has(session.status)) {
      return NextResponse.json({ ok: true, status: session.status });
    }

    const previous = session.status;
    const waveId = session.current_wave;
    await updateSession(sessionId, { status: "cancelled", current_wave: null }, waveId);

    if (previous === "mercy" || previous === "running") {
      await logEvent(
        sessionId,
        5,
        "Sleep & Cancel",
        "cancelled",
        "You got up — butler protocol cancelled cleanly via cancelOn (butler/protocol.cancelled)",
        { waveId, stepKey: "mercy", meta: { reason: "user_up" } },
      );
    } else {
      await logEvent(
        sessionId,
        4,
        "Wait for Event",
        "cancelled",
        "Proof of Life cancelled — you got up on your own terms",
        { waveId, stepKey: "proof", meta: { reason: "user_up" } },
      );
    }

    await inngest.send(protocolCancelled.create({ sessionId, reason: "user_up" }));
    return NextResponse.json({ ok: true, status: "cancelled" });
  } catch (err) {
    console.error("[api/im-up] failed", err);
    return NextResponse.json({ error: "Could not cancel protocol" }, { status: 500 });
  }
}
