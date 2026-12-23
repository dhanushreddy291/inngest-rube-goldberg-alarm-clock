import { NextResponse, NextRequest } from "next/server";
import { z } from "zod";
import { inngest } from "@/inngest/client";
import { proofSubmitted } from "@/inngest/events";
import { getProofQuestion, getSession } from "@/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  sessionId: z.string().min(1),
  waveId: z.string().min(1),
  answer: z.number().int(),
});

/**
 * Proof of Life submitted → butler/proof.submitted, which the orchestrator is
 * waiting for (Day 4 · waitForEvent, 20s timeout). The expected answer comes
 * from the question the arm-proof step generated and stored for this wave —
 * every run gets fresh random numbers, so nothing is guessable client-side.
 */
export async function POST(req: NextRequest) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Bad request" }, { status: 400 });
    }
    const { sessionId, waveId, answer } = parsed.data;

    const session = await getSession(sessionId);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (session.status !== "waiting_proof" || session.current_wave !== waveId) {
      return NextResponse.json(
        { error: "The butler is not waiting for proof right now", status: session.status },
        { status: 409 },
      );
    }

    const question = await getProofQuestion(sessionId, waveId);
    if (!question) {
      return NextResponse.json({ error: "No proof challenge armed for this wave" }, { status: 409 });
    }
    if (answer !== question.answer) {
      return NextResponse.json({ error: "Wrong answer — groggy?" }, { status: 422 });
    }

    await inngest.send(proofSubmitted.create({ sessionId, waveId, answer, correct: true }));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/proof] failed", err);
    return NextResponse.json({ error: "Could not submit proof" }, { status: 500 });
  }
}
