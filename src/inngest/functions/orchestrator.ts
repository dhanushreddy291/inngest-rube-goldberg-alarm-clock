import { experiment } from "inngest";
import { inngest } from "../client";
import {
  protocolCancelled,
  protocolStart,
  proofSubmitted,
  taskRequested,
} from "../events";
import { espressoMaker } from "./espresso-maker";
import {
  finishEvalRun,
  getSession,
  insertEvalRun,
  logEvent,
  setDeviceState,
  updateSessionIfWave,
} from "@/db/queries";
import { PERSONAS, PERSONA_ORDER, SCRIPTS, scoreScript } from "@/lib/personas";
import {
  buildDepartmentTasks,
  buildNuclearSlack,
  buildScenarioContext,
} from "@/lib/scenario";
import {
  MERCY_MS,
  PROOF_TIMEOUT_MS,
  makeProofQuestion,
  type CoffeeState,
  type PersonaId,
  type SabotageFlags,
  type Scenario,
} from "@/lib/types";

function sabotageSummary(flags: SabotageFlags): string {
  const active = [
    flags.flakyWifi && "flaky Wi-Fi",
    flags.emptyTank && "empty tank",
    flags.coldBoiler && "cold boiler",
  ].filter(Boolean);
  return active.length ? active.join(" + ") : "none";
}

function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 10)}…` : id;
}

/**
 * The Morning Butler orchestrator.
 *
 * Day 6 · Concurrency Keys  — one active butler run per session
 * Day 5 · Sleep & Cancel    — 6s mercy window (stand-in for 5 real minutes) + cancelOn
 * Day 1 · Durable Steps     — memoized planning + persona steps
 * Day 12 · Agent Evals      — group.experiment persona variants + scoreMiddleware
 *                              step.score() + inngest.score.experiment() outcome attribution
 * Day 3 · Invoke            — smart-espresso-maker with its own retries
 * Day 2 · Fail Fast         — NonRetriableError caught → iced-latte pivot
 * Day 9 · Fan-Out           — 5 independent department events
 * Day 4 · Wait for Event    — 20s Proof of Life, timeout → Nuclear Option
 */
export const morningButlerOrchestrator = inngest.createFunction(
  {
    id: "morning-butler-orchestrator",
    triggers: [protocolStart],
    concurrency: [{ key: "event.data.sessionId", limit: 1 }],
    cancelOn: [
      {
        event: protocolCancelled,
        if: "event.data.sessionId == async.data.sessionId",
      },
    ],
  },
  async ({ event, step, runId, group }) => {
    const { sessionId, waveId, tapCount } = event.data;

    // ── Step 0: Guardrail + stale-run check ────────────────────────────────
    const guard = await step.run("guardrail", async () => {
      const session = await getSession(sessionId);
      // Only a wave still waiting in its mercy window may start a protocol.
      if (!session || session.current_wave !== waveId || session.status !== "mercy") {
        return { proceed: false as const };
      }
      const applied = await updateSessionIfWave(sessionId, waveId, {
        status: "mercy",
        run_id: runId,
      });
      if (!applied) return { proceed: false as const };
      await logEvent(
        sessionId,
        6,
        "Concurrency Keys",
        "done",
        `Guardrail armed: concurrency key "${shortId(sessionId)}" · limit 1 — no overlapping butler runs`,
        {
          waveId,
          stepKey: "guardrail",
          meta: { key: sessionId, limit: 1, runId },
        },
      );
      await logEvent(
        sessionId,
        5,
        "Sleep & Cancel",
        "running",
        `Mercy window: 6s grace (stand-in for 5 real minutes) · ${tapCount} snooze tap${tapCount === 1 ? "" : "s"} collapsed`,
        {
          waveId,
          stepKey: "mercy",
          meta: { durationMs: MERCY_MS, tapCount, cancelEvent: "butler/protocol.cancelled" },
        },
      );
      return { proceed: true as const };
    });
    if (!guard.proceed) return { skipped: "stale-wave" };

    // ── Day 5: Mercy window (durable sleep, cancellable) ───────────────────
    await step.sleep("mercy-window", "6s");

    // ── Day 1: Planning (checkpointed context) ─────────────────────────────
    const plan = await step.run("plan-context", async () => {
      const session = await getSession(sessionId);
      if (!session || session.current_wave !== waveId) return null;

      const applied = await updateSessionIfWave(sessionId, waveId, { status: "running" });
      if (!applied) return null;
      await logEvent(
        sessionId,
        5,
        "Sleep & Cancel",
        "done",
        "Mercy window elapsed — no cancellation, protocol continues",
        {
          waveId,
          stepKey: "mercy",
          meta: { durationMs: MERCY_MS, cancelled: false },
        },
      );
      await logEvent(
        sessionId,
        1,
        "Durable Steps",
        "running",
        "Checkpointing calendar + weather lookup as its own step",
        { waveId, stepKey: "plan", meta: { stepId: "plan-context" } },
      );
      const context = buildScenarioContext(session.scenario);
      await logEvent(
        sessionId,
        1,
        "Durable Steps",
        "done",
        `Checkpoint saved: ${context.headline} — won't re-run or re-charge if coffee fails`,
        {
          waveId,
          stepKey: "plan",
          meta: { stepId: "plan-context", checkpoint: context },
        },
      );
      return {
        scenario: session.scenario as Scenario,
        sabotage: session.sabotage_flags as SabotageFlags,
        context,
      };
    });
    if (!plan) return { skipped: "cancelled-before-planning" };

    // ── Day 12: Agent Evals — real Inngest experiment + scoring ────────────
    await step.run("mark-eval-running", () =>
      logEvent(
        sessionId,
        12,
        "Agent Evals",
        "running",
        "Inngest Agent Evals experiment: 3 butler persona variants · scoring tone + relevance + wake-up outcome",
        {
          waveId,
          stepKey: "eval",
          meta: { experiment: "butler-persona", variants: PERSONA_ORDER },
        },
      ),
    );

    const runPersonaVariant = (persona: PersonaId) =>
      step.run(`persona-eval-${persona}`, async () => {
        const session = await getSession(sessionId);
        if (!session || session.current_wave !== waveId) return null;

        const script = SCRIPTS[persona][plan.scenario];
        const scored = scoreScript(persona, plan.scenario, script);
        const variantScores = Object.fromEntries(
          PERSONA_ORDER.map((pid) => [
            pid,
            scoreScript(pid, plan.scenario, SCRIPTS[pid][plan.scenario]).score,
          ]),
        ) as Record<PersonaId, number>;
        const evalRunId = await insertEvalRun({
          sessionId,
          persona,
          script,
          toneScore: scored.toneScore,
        });
        const applied = await updateSessionIfWave(sessionId, waveId, {
          persona,
          script_text: script,
        });
        if (!applied) return null;

        await logEvent(
          sessionId,
          12,
          "Agent Evals",
          "done",
          `${PERSONAS[persona].name} variant scored ${scored.score}/100 · ${scored.rationale} · wake-up outcome pending`,
          {
            waveId,
            stepKey: "eval",
            meta: {
              experiment: "butler-persona",
              selectedVariant: persona,
              score: scored.score,
              toneScore: scored.toneScore,
              relevanceScore: scored.relevanceScore,
              rationale: scored.rationale,
              variantScores,
              evalRunId,
              outcomePending: true,
            },
          },
        );
        return {
          persona,
          script,
          score: scored.score,
          toneScore: scored.toneScore,
          relevanceScore: scored.relevanceScore,
          evalRunId,
        };
      });

    const { result: roast, experimentRef } = await group.experiment("butler-persona", {
      variants: {
        distinguished: () => runPersonaVariant("distinguished"),
        passive_aggressive: () => runPersonaVariant("passive_aggressive"),
        drill_sergeant: () => runPersonaVariant("drill_sergeant"),
      },
      select: experiment.weighted({
        distinguished: 1,
        passive_aggressive: 1,
        drill_sergeant: 1,
      }),
    });
    if (!roast) return { skipped: "cancelled-before-roast" };

    await step.score("score-roast-quality", {
      name: "roast-quality",
      value: roast.score,
    });
    await step.score("score-roast-tone", {
      name: "roast-tone",
      value: roast.toneScore,
    });
    await step.score("score-roast-relevance", {
      name: "roast-relevance",
      value: roast.relevanceScore,
    });

    // ── Day 3 + Day 2: Invoke espresso maker, fail fast on empty tank ──────
    await step.run("mark-invoke", () =>
      logEvent(
        sessionId,
        3,
        "Invoke",
        "running",
        `Invoking smart-espresso-maker (own retries: 10) · sabotage: ${sabotageSummary(plan.sabotage)}`,
        {
          waveId,
          stepKey: "invoke",
          meta: {
            function: "smart-espresso-maker",
            retries: 10,
            sabotage: plan.sabotage,
            sabotageSummary: sabotageSummary(plan.sabotage),
          },
        },
      ),
    );

    let coffee: CoffeeState;
    let invokeFailed = false;
    try {
      coffee = await step.invoke("brew-espresso", {
        function: espressoMaker,
        data: {
          sessionId,
          waveId,
          flakyWifi: plan.sabotage.flakyWifi,
          emptyTank: plan.sabotage.emptyTank,
          coldBoiler: plan.sabotage.coldBoiler,
        },
        timeout: "30s",
      });
    } catch (err) {
      invokeFailed = true;
      console.warn("[butler] espresso invoke failed:", err instanceof Error ? err.message : err);
      coffee = {
        status: "iced_latte",
        label: "Backup iced latte ordered 🧋",
        detail: "Empty water tank → NonRetriableError → butler pivots to backup caffeine",
        attempts: 1,
      };
    }

    await step.run("record-coffee", async () => {
      const current = await getSession(sessionId);
      if (!current || current.current_wave !== waveId) return coffee;

      if (invokeFailed) {
        await logEvent(
          sessionId,
          3,
          "Invoke",
          "failed",
          "smart-espresso-maker failed permanently — isolated from the orchestrator's own retries",
          {
            waveId,
            stepKey: "invoke",
            meta: {
              function: "smart-espresso-maker",
              failed: true,
              error: "NonRetriableError",
              attempts: 1,
              isolated: true,
              coffee,
            },
          },
        );
        await logEvent(
          sessionId,
          2,
          "Fail Fast",
          "done",
          "NonRetriableError caught: an empty tank never fills → pivoting to backup iced latte",
          {
            waveId,
            stepKey: "failfast",
            meta: {
              kind: "non_retriable",
              error: "NonRetriableError",
              attempts: 1,
              pivot: "iced_latte",
              recovered: true,
              coffee,
            },
          },
        );
      } else if ((coffee.attempts ?? 1) > 1) {
        await logEvent(
          sessionId,
          3,
          "Invoke",
          "done",
          `Espresso returned: ${coffee.label} (${coffee.attempts} attempts)`,
          {
            waveId,
            stepKey: "invoke",
            meta: {
              function: "smart-espresso-maker",
              failed: false,
              attempts: coffee.attempts,
              retriesUsed: (coffee.attempts ?? 1) - 1,
              coffee,
            },
          },
        );
        const faults: string[] = [];
        if (plan.sabotage.coldBoiler) faults.push('RetryAfterError("4s") honored — boiler warmed up');
        if (plan.sabotage.flakyWifi) faults.push("flaky Wi-Fi — transient drops retried after a 2s pause");
        const why = faults.join(" + ") || "transient errors retried";
        await logEvent(
          sessionId,
          2,
          "Fail Fast",
          "done",
          `${why} · succeeded on attempt ${coffee.attempts} · retries stayed inside the espresso function`,
          {
            waveId,
            stepKey: "failfast",
            meta: {
              kind: "retried",
              attempts: coffee.attempts,
              faults,
              retriesUsed: (coffee.attempts ?? 1) - 1,
              recovered: true,
              coffee,
            },
          },
        );
      } else {
        await logEvent(
          sessionId,
          3,
          "Invoke",
          "done",
          `Espresso returned: ${coffee.label}`,
          {
            waveId,
            stepKey: "invoke",
            meta: {
              function: "smart-espresso-maker",
              failed: false,
              attempts: coffee.attempts ?? 1,
              coffee,
            },
          },
        );
        await logEvent(
          sessionId,
          2,
          "Fail Fast",
          "done",
          "No faults hit — retry policy armed (10 retries), nothing to catch",
          {
            waveId,
            stepKey: "failfast",
            meta: {
              kind: "none",
              attempts: coffee.attempts ?? 1,
              retryPolicy: 10,
              recovered: false,
              coffee,
            },
          },
        );
      }
      await setDeviceState(sessionId, "coffee", coffee, waveId);
      return coffee;
    });

    // ── Day 9: Fan-Out — 5 independent department tasks ────────────────────
    const tasks = buildDepartmentTasks(plan.scenario);

    await step.run("open-batch", async () => {
      const current = await getSession(sessionId);
      if (!current || current.current_wave !== waveId) return;

      await logEvent(
        sessionId,
        9,
        "Fan-Out",
        "running",
        "Dispatching 5 independent department tasks via step.sendEvent",
        {
          waveId,
          stepKey: "fanout",
          meta: { count: tasks.length, event: "department/task.requested" },
        },
      );
      await logEvent(
        sessionId,
        7,
        "Throttling",
        "running",
        "Smart-home hub throttle: 2 starts / 2s per session — 3 tasks will queue behind the cap",
        {
          waveId,
          stepKey: "throttle",
          meta: { limit: 2, period: "2s", key: "event.data.sessionId", queuedExpected: 3 },
        },
      );
      await logEvent(
        sessionId,
        11,
        "Batching",
        "waiting",
        "Batch buffer open: closes at 5 reports or 5s, keyed by session",
        {
          waveId,
          stepKey: "batch",
          meta: { maxSize: 5, timeoutMs: 5000, key: "event.data.sessionId" },
        },
      );
      if (plan.scenario === "sunday") {
        await logEvent(
          sessionId,
          10,
          "Priority",
          "done",
          "Lazy Sunday: no critical tasks — every command runs at priority 0 (FIFO)",
          {
            waveId,
            stepKey: "priority",
            meta: { priority: 0, criticalTasks: 0 },
          },
        );
      } else {
        await logEvent(
          sessionId,
          10,
          "Priority",
          "waiting",
          "Critical Boss Meeting Alert entering the hub queue at priority 120 — routine tasks beware",
          {
            waveId,
            stepKey: "priority",
            meta: {
              task: "calendar",
              label: "Boss Meeting Alert",
              priority: 120,
              urgency: "critical",
            },
          },
        );
      }

      // Record every task's queue entry so the UI can show real per-lane state.
      for (const [index, t] of tasks.entries()) {
        const priority = t.urgency === "critical" ? 120 : 0;
        await logEvent(
          sessionId,
          7,
          `Queue · ${t.label}`,
          "queued",
          `${t.label} queued at hub — priority ${priority}${t.urgency === "critical" ? " (critical)" : " (routine)"}`,
          {
            waveId,
            stepKey: `task:${t.task}`,
            meta: {
              task: t.task,
              deviceKey: t.deviceKey,
              label: t.label,
              urgency: t.urgency,
              priority,
              index,
            },
          },
        );
      }
    });

    await step.sendEvent(
      "fan-out-departments",
      tasks.map((t) =>
        taskRequested.create({
          sessionId,
          waveId,
          task: t.task,
          deviceKey: t.deviceKey,
          label: t.label,
          urgency: t.urgency,
        }),
      ),
    );

    await step.run("mark-fanout-done", () =>
      logEvent(
        sessionId,
        9,
        "Fan-Out",
        "done",
        "5 events sent — one jammed blind retries alone without flickering the lights",
        {
          waveId,
          stepKey: "fanout",
          meta: { count: tasks.length, event: "department/task.requested", isolated: true },
        },
      ),
    );

    // ── Day 4: Wait for Event — Proof of Life ──────────────────────────────
    const armed = await step.run("arm-proof", async () => {
      const applied = await updateSessionIfWave(sessionId, waveId, {
        status: "waiting_proof",
      });
      if (!applied) return null;
      const startedAt = Date.now();
      // Generated inside the durable step: replay-safe, and the question is
      // persisted in the timeline event so the UI and /api/proof read the
      // exact same numbers — nothing is hardcoded client-side.
      const question = makeProofQuestion();
      await logEvent(
        sessionId,
        4,
        "Wait for Event",
        "waiting",
        `Proof of Life: solve ${question.a} + ${question.b} within ${PROOF_TIMEOUT_MS / 1000}s or face the Nuclear Option`,
        {
          waveId,
          stepKey: "proof",
          meta: {
            timeoutMs: PROOF_TIMEOUT_MS,
            question,
            event: "butler/proof.submitted",
            startedAt,
          },
        },
      );
      return { startedAt, question };
    });
    if (!armed) return { skipped: "cancelled-before-proof" };

    const proof = await step.waitForEvent("proof-of-life", {
      event: proofSubmitted,
      timeout: "20s",
      if: "event.data.sessionId == async.data.sessionId && event.data.waveId == async.data.waveId",
    });

    if (proof && proof.data.correct) {
      const outcome = await step.run("wake-up", async () => {
        const wakeTimeMs = Math.max(0, Date.now() - armed.startedAt);
        const applied = await updateSessionIfWave(sessionId, waveId, { status: "awake" });
        if (!applied) return { wakeTimeMs, applied: false as const };
        await logEvent(
          sessionId,
          4,
          "Wait for Event",
          "done",
          `Proof accepted in ${(wakeTimeMs / 1000).toFixed(1)}s — ${armed.question.a} + ${armed.question.b} = ${armed.question.answer} ✓ You're awake!`,
          {
            waveId,
            stepKey: "proof",
            meta: {
              timeoutMs: PROOF_TIMEOUT_MS,
              question: armed.question,
              correct: true,
              answer: proof.data.answer,
              wakeTimeMs,
            },
          },
        );
        await finishEvalRun(roast.evalRunId, true, wakeTimeMs);
        await logEvent(
          sessionId,
          12,
          "Agent Evals",
          "done",
          `Outcome attributed: woke_up = true in ${(wakeTimeMs / 1000).toFixed(1)}s · ${PERSONAS[roast.persona].name} variant`,
          {
            waveId,
            stepKey: "eval",
            meta: {
              experiment: "butler-persona",
              selectedVariant: roast.persona,
              score: roast.score,
              toneScore: roast.toneScore,
              relevanceScore: roast.relevanceScore,
              variantScores: Object.fromEntries(
                PERSONA_ORDER.map((pid) => [
                  pid,
                  scoreScript(pid, plan.scenario, SCRIPTS[pid][plan.scenario]).score,
                ]),
              ),
              evalRunId: roast.evalRunId,
              wokeUp: true,
              wakeTimeMs,
              outcomeAttributed: true,
            },
          },
        );
        return { wakeTimeMs, applied: true as const };
      });
      if (outcome.applied) {
        await inngest.score.experiment({
          name: "woke-up",
          value: true,
          experiment: experimentRef,
        });
        await inngest.score.experiment({
          name: "wake-time-ms",
          value: outcome.wakeTimeMs,
          experiment: experimentRef,
        });
      }
      return { outcome: "awake", persona: roast.persona, wakeTimeMs: outcome.wakeTimeMs };
    }

    const nuclear = await step.run("nuclear-option", async () => {
      const draft = buildNuclearSlack(plan.scenario, roast.persona);
      const applied = await updateSessionIfWave(sessionId, waveId, { status: "nuclear" });
      if (!applied) return { draft, applied: false as const };
      await setDeviceState(
        sessionId,
        "nuclear",
        {
          ...draft,
          draftedAt: new Date().toISOString(),
        },
        waveId,
      );
      await logEvent(
        sessionId,
        4,
        "Wait for Event",
        "failed",
        `${PROOF_TIMEOUT_MS / 1000}s elapsed with no proof of life — drafting the Nuclear Option Slack message`,
        {
          waveId,
          stepKey: "proof",
          meta: {
            timeoutMs: PROOF_TIMEOUT_MS,
            question: armed.question,
            correct: false,
            timedOut: true,
            draft,
          },
        },
      );
      await finishEvalRun(roast.evalRunId, false, null);
      await logEvent(
        sessionId,
        12,
        "Agent Evals",
        "done",
        `Outcome attributed: woke_up = false after ${PROOF_TIMEOUT_MS / 1000}s · ${PERSONAS[roast.persona].name} variant`,
        {
          waveId,
          stepKey: "eval",
          meta: {
            experiment: "butler-persona",
            selectedVariant: roast.persona,
            score: roast.score,
            toneScore: roast.toneScore,
            relevanceScore: roast.relevanceScore,
            variantScores: Object.fromEntries(
              PERSONA_ORDER.map((pid) => [
                pid,
                scoreScript(pid, plan.scenario, SCRIPTS[pid][plan.scenario]).score,
              ]),
            ),
            evalRunId: roast.evalRunId,
            wokeUp: false,
            timedOut: true,
            outcomeAttributed: true,
          },
        },
      );
      return { draft, applied: true as const };
    });
    if (nuclear.applied) {
      await inngest.score.experiment({
        name: "woke-up",
        value: false,
        experiment: experimentRef,
      });
    }
    return { outcome: "nuclear", persona: roast.persona, slackTo: nuclear.draft.to };
  },
);
