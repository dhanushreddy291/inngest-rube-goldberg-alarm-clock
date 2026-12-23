import { NextResponse } from "next/server";
import { createSession } from "@/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Create an anonymous visitor session. No login wall. */
export async function POST() {
  try {
    const session = await createSession();
    return NextResponse.json({ sessionId: session.id, session });
  } catch (err) {
    console.error("[api/session] create failed", err);
    return NextResponse.json({ error: "Could not create session" }, { status: 500 });
  }
}
