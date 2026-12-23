import { inngest } from "../client";
import { taskCompleted, taskRequested } from "../events";
import { getSession, logEvent, setDeviceState } from "@/db/queries";
import { runDepartmentTask } from "@/lib/scenario";
import type { Scenario } from "@/lib/types";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Day 7 · Throttling — smart-home hub only accepts 2 new commands per 2s.
 *                        Excess runs are QUEUED (not dropped) and paced out.
 * Day 10 · Priority  — critical commands (boss meeting) get priority 120
 *                       and jump ahead of queued routine tasks.
 */
export const departmentWorker = inngest.createFunction(
  {
    id: "department-worker",
    triggers: [taskRequested],
    throttle: {
      limit: 2,
      period: "2s",
      key: "event.data.sessionId",
    },
    priority: { run: "event.data.urgency == 'critical' ? 120 : 0" },
  },
  async ({ event, step }) => {
    const { sessionId, waveId, task, deviceKey, label, urgency } = event.data;

    const outcome = await step.run("execute-task", async () => {
      const session = await getSession(sessionId);
      // Stale tasks from a superseded wave should never touch the apartment.
      if (!session || session.current_wave !== waveId || session.status === "cancelled") {
        return { skipped: true as const };
      }

      const priority = urgency === "critical" ? 120 : 0;
      const startedAt = Date.now();

      await logEvent(
        sessionId,
        7,
        `Throttle · ${label}`,
        "running",
        `Hub throttle slot granted (2/2s per session) · started "${label}"`,
        {
          waveId,
          stepKey: `task:${task}`,
          meta: {
            task,
            label,
            urgency,
            priority,
            startedAt,
            throttle: { limit: 2, period: "2s" },
          },
        },
      );

      if (urgency === "critical") {
        await logEvent(
          sessionId,
          10,
          "Priority",
          "done",
          `Urgency 120 · "${label}" jumped ahead of queued routine tasks`,
          {
            waveId,
            stepKey: "priority",
            meta: {
              task,
              label,
              urgency,
              priority: 120,
              jumpedQueue: true,
            },
          },
        );
      }

      // Simulated device actuation time so cards update visibly one-by-one.
      await sleep(350 + Math.floor(Math.random() * 250));

      // Re-check the wave after the actuation pause: a new snooze wave may have
      // superseded this run while we were "driving the blinds".
      const fresh = await getSession(sessionId);
      if (!fresh || fresh.current_wave !== waveId || fresh.status === "cancelled") {
        return { skipped: true as const };
      }

      const { state, summary } = runDepartmentTask(task, session.scenario as Scenario);
      await setDeviceState(sessionId, deviceKey, state, waveId);

      await logEvent(
        sessionId,
        7,
        `Actuated · ${label}`,
        "done",
        summary,
        {
          waveId,
          stepKey: `task:${task}`,
          meta: {
            task,
            label,
            urgency,
            priority,
            startedAt,
            durationMs: Date.now() - startedAt,
            summary,
            deviceKey,
          },
        },
      );

      return { skipped: false as const, summary };
    });

    if (outcome.skipped) return { skipped: "stale-task" };

    await step.sendEvent(
      "report-completion",
      taskCompleted.create({ sessionId, waveId, task, label, summary: outcome.summary }),
    );

    return { task, summary: outcome.summary };
  },
);
