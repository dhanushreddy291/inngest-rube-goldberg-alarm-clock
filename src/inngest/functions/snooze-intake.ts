import { inngest } from "../client";
import { protocolStart, snoozePressed } from "../events";
import { getSession, logEvent } from "@/db/queries";
import { DEBOUNCE_MS } from "@/lib/types";

/**
 * Day 8 · Debounce
 * Sleepy button-mashing (4 taps in 2s) collapses into ONE protocol.start event.
 * Debounce keeps the LAST event, so the client counts taps and sends tapCount.
 */
export const snoozeIntake = inngest.createFunction(
  {
    id: "snooze-intake",
    triggers: [snoozePressed],
    debounce: {
      key: "event.data.sessionId",
      period: "3s",
    },
  },
  async ({ event, step }) => {
    const { sessionId, waveId, tapCount } = event.data;

    const result = await step.run("collapse-snooze", async () => {
      const session = await getSession(sessionId);
      // A newer wave, a cancel, or an already-started protocol superseded this burst.
      if (!session || session.current_wave !== waveId || session.status !== "mercy") {
        return { emit: false as const };
      }

      const detail =
        tapCount === 1
          ? "1 snooze tap → 1 butler/protocol.start after the 3s quiet period"
          : `${tapCount} snooze taps in 2s → collapsed into 1 butler/protocol.start (quiet period 3s)`;
      await logEvent(sessionId, 8, "Debounce", "done", detail, {
        waveId,
        stepKey: "snooze",
        meta: { tapCount, debounceMs: DEBOUNCE_MS, emitted: "butler/protocol.start" },
      });
      return { emit: true as const };
    });

    if (!result.emit) return { skipped: "stale-wave" };

    await step.sendEvent("start-protocol", protocolStart.create({ sessionId, waveId, tapCount }));
    return { emitted: "butler/protocol.start", tapCount };
  },
);
