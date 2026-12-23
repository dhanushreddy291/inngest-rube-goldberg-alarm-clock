import { inngest } from "../client";
import { TASK_IDS, taskCompleted } from "../events";
import { getSession, logEvent, setDeviceState } from "@/db/queries";
import { PERSONAS } from "@/lib/personas";
import type { BriefingState } from "@/lib/types";

/**
 * Day 11 · Batching
 * Exactly 5 department completions arrive for a session → one Morning Briefing
 * card instead of 5 back-to-back notifications. (maxSize 5 closes immediately;
 * timeout 5s is the safety net.)
 */
export const morningBriefingBatcher = inngest.createFunction(
  {
    id: "morning-briefing-batcher",
    triggers: [taskCompleted],
    batchEvents: {
      maxSize: 5,
      timeout: "5s",
      key: "event.data.sessionId",
    },
  },
  async ({ events, step }) => {
    const first = events[0].data;
    const { sessionId, waveId } = first;

    const result = await step.run("consolidate-briefing", async () => {
      const session = await getSession(sessionId);
      if (!session || session.current_wave !== waveId || session.status === "cancelled") {
        return { skipped: true as const };
      }

      // Only consolidate reports belonging to this wave.
      const waveEvents = events.filter((e) => e.data.waveId === waveId);

      // Present the briefing in a calm, logical order regardless of queue order.
      const ordered = [...waveEvents].sort(
        (a, b) => TASK_IDS.indexOf(a.data.task) - TASK_IDS.indexOf(b.data.task),
      );

      const briefing: BriefingState = {
        title:
          session.scenario === "boss_meeting"
            ? "Morning Briefing · Boss Presentation at 08:30"
            : "Morning Briefing · Lazy Sunday",
        lines: ordered.map((e) => e.data.summary),
        persona: session.persona,
        createdAt: new Date().toISOString(),
      };

      await setDeviceState(sessionId, "briefing", briefing, waveId);

      const personaName = session.persona ? PERSONAS[session.persona].name : "the butler";
      await logEvent(
        sessionId,
        11,
        "Batching",
        "done",
        `${waveEvents.length} department reports consolidated into 1 ${briefing.title.split(" · ")[0]} (${personaName}) — one calm report, not 5 popups`,
        {
          waveId,
          stepKey: "batch",
          meta: {
            count: waveEvents.length,
            maxSize: 5,
            timeoutMs: 5000,
            title: briefing.title,
            lines: briefing.lines,
            persona: session.persona,
          },
        },
      );

      await logEvent(
        sessionId,
        7,
        "Throttling",
        "done",
        `${waveEvents.length} tasks admitted through the 2-per-2s hub throttle — critical traffic jumped the queue via priority 120`,
        {
          waveId,
          stepKey: "throttle",
          meta: {
            limit: 2,
            period: "2s",
            admitted: waveEvents.length,
            queued: Math.max(0, waveEvents.length - 2),
          },
        },
      );

      return { skipped: false as const, count: waveEvents.length };
    });

    if (result.skipped) return { skipped: "stale-batch" };
    return { consolidated: result.count };
  },
);
