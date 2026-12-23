import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";

/**
 * In v4 the client defaults to Inngest Cloud mode.
 * Local dev: set INNGEST_DEV=1 (see .env.example).
 * Production: set INNGEST_EVENT_KEY + INNGEST_SIGNING_KEY in Vercel.
 *
 * scoreMiddleware enables durable `step.score()` calls for Agent Evals.
 */
export const inngest = new Inngest({
  id: "morning-butler",
  middleware: [scoreMiddleware()],
});
