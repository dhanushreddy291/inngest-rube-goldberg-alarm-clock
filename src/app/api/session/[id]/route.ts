import { NextResponse } from "next/server";
import { getLeaderboard, getRun, getRuns, getSession, getTimeline } from "@/db/queries";
import type { LeaderboardRow, TimelineEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The leaderboard aggregates all of eval_runs, but only changes when a run
// finishes an eval — not every 400ms poll tick. Cache it per server instance.
const LEADERBOARD_TTL_MS = 2000;
let leaderboardCache: { at: number; rows: LeaderboardRow[] } | null = null;

async function cachedLeaderboard(): Promise<LeaderboardRow[]> {
  if (leaderboardCache && Date.now() - leaderboardCache.at < LEADERBOARD_TTL_MS) {
    return leaderboardCache.rows;
  }
  const rows = await getLeaderboard();
  leaderboardCache = { at: Date.now(), rows };
  return rows;
}

/**
 * Polled by the app UI. Pass ?wave=<waveId> to inspect an archived run
 * while still receiving the live session + leaderboard.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const url = new URL(req.url);
    const requestedWave = url.searchParams.get("wave");
    const session = await getSession(id);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const liveWave = session.current_wave;
    const runs = await getRuns(id);
    // "I'm up" clears current_wave while keeping the cancelled run in history;
    // show that most recent run in the live view instead of an empty timeline.
    const resolvedLiveWave = liveWave ?? runs[0]?.id ?? null;
    const timelineWave = requestedWave ?? resolvedLiveWave;
    const viewingHistory = Boolean(requestedWave && requestedWave !== resolvedLiveWave);

    const [timeline, liveTimeline, leaderboard, viewedRun] = await Promise.all([
      getTimeline(id, timelineWave),
      viewingHistory
        ? getTimeline(id, resolvedLiveWave)
        : Promise.resolve<TimelineEvent[] | null>(null),
      cachedLeaderboard(),
      viewingHistory && requestedWave ? getRun(id, requestedWave) : Promise.resolve(null),
    ]);

    return NextResponse.json(
      {
        session,
        timeline,
        liveTimeline: liveTimeline ?? timeline,
        leaderboard,
        runs,
        viewedRun,
        now: Date.now(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/session/:id] failed", err);
    return NextResponse.json({ error: "Could not load session" }, { status: 500 });
  }
}
