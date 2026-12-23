import { NonRetriableError, RetryAfterError } from "inngest";
import { inngest } from "../client";
import { brewRequested } from "../events";
import { getSession, logEvent } from "@/db/queries";
import type { CoffeeState } from "@/lib/types";

/**
 * Day 3 · Invoke target (called via step.invoke from the orchestrator)
 * Day 2 · Fail Fast — three real failure modes:
 *   - empty water tank  → NonRetriableError (retrying never fills a tank)
 *   - cold boiler       → RetryAfterError("4s") (just needs a timed pause)
 *   - flaky kitchen Wi-Fi → transient errors on attempts 0 & 1, succeeds on attempt 2
 *
 * Own retries: 10. Returns the result to the orchestrator instead of emitting an
 * event, so the briefing batcher still receives exactly 5 department events.
 */
export const espressoMaker = inngest.createFunction(
  {
    id: "smart-espresso-maker",
    retries: 10,
    triggers: [brewRequested],
  },
  async ({ event, step, attempt }) => {
    const { sessionId, waveId, emptyTank, coldBoiler, flakyWifi } = event.data;

    const coffee = await step.run("brew-espresso", async (): Promise<CoffeeState> => {
      const session = await getSession(sessionId);
      const currentWave = Boolean(session && session.current_wave === waveId);

      if (emptyTank) {
        if (currentWave) {
          await logEvent(
            sessionId,
            2,
            "Fail Fast",
            "failed",
            "NonRetriableError: water tank empty — retry budget untouched, orchestrator pivots to iced latte",
            {
              waveId,
              stepKey: "failfast",
              meta: {
                error: "NonRetriableError",
                attempt: attempt + 1,
                retryable: false,
                reason: "empty_tank",
              },
            },
          );
        }
        throw new NonRetriableError(
          "Water tank is empty — retrying will never fill it. Pivot to backup caffeine.",
        );
      }

      if (coldBoiler && attempt === 0) {
        if (currentWave) {
          await logEvent(
            sessionId,
            2,
            "Fail Fast",
            "retrying",
            'Cold boiler → RetryAfterError("4s") — pausing the retry, not burning attempts',
            {
              waveId,
              stepKey: "failfast",
              meta: {
                error: "RetryAfterError",
                delayMs: 4000,
                attempt: attempt + 1,
                retryable: true,
                reason: "cold_boiler",
              },
            },
          );
        }
        throw new RetryAfterError("Boiler is cold — giving it 4s to warm up", "4s");
      }

      if (flakyWifi && attempt < 2) {
        if (currentWave) {
          await logEvent(
            sessionId,
            2,
            "Fail Fast",
            "retrying",
            `Flaky espresso Wi-Fi dropped mid-brew — transient error, retrying (attempt ${attempt + 1})`,
            {
              waveId,
              stepKey: "failfast",
              meta: {
                error: "RetryAfterError",
                delayMs: 2000,
                attempt: attempt + 1,
                retryable: true,
                reason: "flaky_wifi",
              },
            },
          );
        }
        // A transient failure that just needs a short pause before reconnecting.
        // RetryAfterError("2s") keeps the run snappy — Inngest's default
        // exponential backoff starts at ~15s.
        throw new RetryAfterError("Kitchen Wi-Fi reconnecting — retrying in 2s", "2s");
      }

      const attempts = attempt + 1;
      return {
        status: "hot",
        label: "Espresso ready ☕",
        detail: `92°C · 36g yield · brewed on attempt ${attempts}`,
        attempts,
      };
    });

    return coffee;
  },
);
