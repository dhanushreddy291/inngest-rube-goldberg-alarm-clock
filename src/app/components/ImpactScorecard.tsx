"use client";

import { Icon, type IconName } from "./Icon";
import { PERSONAS } from "@/lib/personas";
import type { StationState, TaskLaneState } from "@/lib/runModel";
import type { PersonaId, Scenario, SessionStatus, TimelineEvent } from "@/lib/types";

interface ImpactScorecardProps {
  lanes: TaskLaneState[];
  timeline: TimelineEvent[];
  status: SessionStatus;
  scenario: Scenario;
  onSelectDay: (day: number) => void;
}

type ImpactTone = "idle" | "active" | "done" | "failed" | "cancelled";

interface ImpactItem {
  day: number;
  icon: IconName;
  name: string;
  before: string;
  after: string;
  note: string;
  tone: ImpactTone;
}

function lastEvent(
  timeline: TimelineEvent[],
  predicate: (event: TimelineEvent) => boolean,
): TimelineEvent | undefined {
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (predicate(timeline[i])) return timeline[i];
  }
  return undefined;
}

function metaOf(event: TimelineEvent | undefined): Record<string, unknown> {
  return (event?.meta ?? {}) as Record<string, unknown>;
}

function toneOf(status: StationState["status"]): ImpactTone {
  if (status === "done") return "done";
  if (status === "failed" || status === "retrying") return "failed";
  if (status === "cancelled") return "cancelled";
  if (status === "idle") return "idle";
  return "active";
}

/**
 * The before → after strip: what each group of primitives actually bought
 * this run, derived from the same Postgres timeline as the machine map.
 */
export function ImpactScorecard({
  lanes,
  timeline,
  status,
  scenario,
  onSelectDay,
}: ImpactScorecardProps) {
  // ── Day 8 · Debounce ────────────────────────────────────────────────────
  const debounce = lastEvent(
    timeline,
    (e) => e.primitive_day === 8 && e.step_key === "snooze",
  );
  const debounceMeta = metaOf(debounce);
  const tapCount = typeof debounceMeta.tapCount === "number" ? debounceMeta.tapCount : null;
  const debounceDone = debounce?.status === "done";
  const debounceItem: ImpactItem = {
    day: 8,
    icon: "bell",
    name: "Debounce",
    before: tapCount ? `${tapCount} tap${tapCount === 1 ? "" : "s"} in 2s` : "4 taps in 2s",
    after: debounceDone
      ? "1 protocol run"
      : debounce
        ? "waiting 3s quiet"
        : "1 protocol run",
    note: debounceDone
      ? "quiet period elapsed · only the last tap survived"
      : "3s quiet period",
    tone: status === "cancelled" && !debounceDone ? "cancelled" : toneOf(debounce?.status ?? "idle"),
  };

  // ── Day 3 + Day 2 · Invoke + Fail Fast ──────────────────────────────────
  const failFast = lastEvent(
    timeline,
    (e) => e.primitive_day === 2 && e.step_key === "failfast",
  );
  const failMeta = metaOf(failFast);
  const failKind = typeof failMeta.kind === "string" ? failMeta.kind : null;
  const failAttempts = typeof failMeta.attempts === "number" ? failMeta.attempts : null;
  let failFastItem: ImpactItem;
  if (failKind === "non_retriable") {
    failFastItem = {
      day: 2,
      icon: "brake",
      name: "Invoke + Fail Fast",
      before: "empty tank",
      after: "iced latte",
      note: "NonRetriableError · 1 attempt · 0 wasted retries",
      tone: "done",
    };
  } else if (failKind === "retried") {
    failFastItem = {
      day: 2,
      icon: "brake",
      name: "Invoke + Fail Fast",
      before: "transient faults",
      after: `hot espresso · attempt ${failAttempts ?? 2}`,
      note: "RetryAfterError honored · retries stayed inside espresso fn",
      tone: "done",
    };
  } else if (failKind === "none") {
    failFastItem = {
      day: 2,
      icon: "brake",
      name: "Invoke + Fail Fast",
      before: "no faults",
      after: "hot espresso",
      note: "retry policy armed · 10 retries available",
      tone: "done",
    };
  } else if (failFast && (failFast.status === "retrying" || failFast.status === "failed")) {
    const reason = typeof failMeta.reason === "string" ? failMeta.reason.replace(/_/g, " ") : "fault";
    const delayMs = typeof failMeta.delayMs === "number" ? failMeta.delayMs : null;
    failFastItem = {
      day: 2,
      icon: "brake",
      name: "Invoke + Fail Fast",
      before: reason,
      after: delayMs ? `retry in ${delayMs / 1000}s` : "NonRetriableError",
      note: delayMs ? "RetryAfterError · timed pause" : "permanent error · retry budget untouched",
      tone: failFast.status === "failed" ? "failed" : "active",
    };
  } else {
    failFastItem = {
      day: 2,
      icon: "brake",
      name: "Invoke + Fail Fast",
      before: "empty tank",
      after: "iced latte",
      note: "step.invoke + NonRetriableError pivot",
      tone: "idle",
    };
  }

  // ── Day 7 + Day 10 · Throttle + Priority ────────────────────────────────
  const anyLaneStarted = lanes.some((lane) => lane.startedAt !== null || lane.status !== "idle");
  const allLanesDone = lanes.every((lane) => lane.status === "done");
  const startedLanes = lanes.filter((lane) => lane.startOrder !== null);
  const criticalLane = lanes.find((lane) => lane.urgency === "critical");
  const jumpedCount = criticalLane?.jumpedAheadOf.length ?? 0;
  const priorityOrder = criticalLane?.startOrder ?? null;
  const flowItem: ImpactItem = anyLaneStarted
    ? {
        day: 7,
        icon: "gauge",
        name: "Throttle + Priority",
        before: "5 tasks at once",
        after: `${startedLanes.length}/5 admitted${priorityOrder ? ` · P120 #${priorityOrder}` : ""}`,
        note:
          jumpedCount > 0
            ? `P120 jumped ${jumpedCount} queued routine task${jumpedCount === 1 ? "" : "s"}`
            : "2 starts / 2s per session · excess queued",
        tone: allLanesDone ? "done" : status === "cancelled" ? "cancelled" : "active",
      }
    : {
        day: 7,
        icon: "gauge",
        name: "Throttle + Priority",
        before: "5 tasks at once",
        after: scenario === "sunday" ? "2 per 2s · priority 0" : "2 per 2s · P120 jumps queue",
        note:
          scenario === "sunday"
            ? "throttle queues excess · FIFO (priority 0)"
            : "throttle queues excess · priority reorders it",
        tone: "idle",
      };

  // ── Day 11 · Batching ───────────────────────────────────────────────────
  const batch = lastEvent(timeline, (e) => e.primitive_day === 11 && e.step_key === "batch");
  const batchMeta = metaOf(batch);
  const batchCount = typeof batchMeta.count === "number" ? batchMeta.count : null;
  const batchItem: ImpactItem =
    batch?.status === "done"
      ? {
          day: 11,
          icon: "batch",
          name: "Batching",
          before: `${batchCount ?? 5} reports`,
          after: "1 briefing",
          note: "batchEvents · maxSize 5 · 5s timeout",
          tone: "done",
        }
      : batch && status === "cancelled"
        ? {
            day: 11,
            icon: "batch",
            name: "Batching",
            before: "5 reports",
            after: "cancelled",
            note: "run cancelled before the batch closed",
            tone: "cancelled",
          }
        : batch
          ? {
              day: 11,
              icon: "batch",
              name: "Batching",
              before: "5 reports",
              after: "buffer open",
              note: "closes at 5 events or 5s",
              tone: "active",
            }
          : {
            day: 11,
            icon: "batch",
            name: "Batching",
            before: "5 reports",
            after: "1 briefing",
            note: "batchEvents · maxSize 5 · 5s timeout",
            tone: "idle",
          };

  // ── Day 12 · Agent Evals ────────────────────────────────────────────────
  const evalEvent = lastEvent(
    timeline,
    (e) => e.primitive_day === 12 && e.step_key === "eval",
  );
  const evalMeta = metaOf(evalEvent);
  const selectedVariant =
    typeof evalMeta.selectedVariant === "string"
      ? (evalMeta.selectedVariant as PersonaId)
      : null;
  const evalScore = typeof evalMeta.score === "number" ? evalMeta.score : null;
  const outcomeNote =
    status === "awake"
      ? "woke up ✓ · outcome attributed to variant"
      : status === "nuclear"
        ? "still asleep · outcome attributed to variant"
        : status === "cancelled"
          ? "cancelled · outcome excluded from leaderboard"
          : "weighted pick · wake-up outcome pending";
  const evalItem: ImpactItem = evalEvent
    ? {
        day: 12,
        icon: "flask",
        name: "Agent Evals",
        before: "3 persona variants",
        after:
          selectedVariant && evalScore !== null
            ? `${PERSONAS[selectedVariant]?.name ?? selectedVariant} · ${evalScore}/100`
            : "experiment running",
        note: evalEvent.status === "done" ? outcomeNote : "group.experiment() selecting a variant",
        tone: toneOf(evalEvent.status),
      }
    : {
        day: 12,
        icon: "flask",
        name: "Agent Evals",
        before: "3 persona variants",
        after: "1 weighted pick",
        note: "group.experiment() + step.score() + outcome scoring",
        tone: "idle",
      };

  // ── Day 4 · Wait for Event ──────────────────────────────────────────────
  const proof = lastEvent(timeline, (e) => e.primitive_day === 4 && e.step_key === "proof");
  const proofMeta = metaOf(proof);
  const wakeTimeMs =
    typeof proofMeta.wakeTimeMs === "number" ? proofMeta.wakeTimeMs : null;
  let proofItem: ImpactItem;
  if (proof?.status === "done") {
    proofItem = {
      day: 4,
      icon: "inbox",
      name: "Wait for Event",
      before: "human math check",
      after: wakeTimeMs !== null ? `awake in ${(wakeTimeMs / 1000).toFixed(1)}s` : "awake",
      note: "proof accepted · waitForEvent resumed the run",
      tone: "done",
    };
  } else if (proof?.status === "failed") {
    proofItem = {
      day: 4,
      icon: "inbox",
      name: "Wait for Event",
      before: "20s timeout",
      after: "nuclear Slack draft",
      note: "woke_up = false · still asleep",
      tone: "failed",
    };
  } else if (proof?.status === "waiting") {
    proofItem = {
      day: 4,
      icon: "inbox",
      name: "Wait for Event",
      before: "human math check",
      after: "waiting on human",
      note: "step.waitForEvent · 20s timeout",
      tone: "active",
    };
  } else if (status === "cancelled") {
    proofItem = {
      day: 4,
      icon: "inbox",
      name: "Wait for Event",
      before: "20s human check",
      after: "cancelled",
      note: "I'm up — cancel run stopped the protocol",
      tone: "cancelled",
    };
  } else {
    proofItem = {
      day: 4,
      icon: "inbox",
      name: "Wait for Event",
      before: "human math check",
      after: "awake or nuclear",
      note: "step.waitForEvent · 20s timeout",
      tone: "idle",
    };
  }

  const items: ImpactItem[] = [
    debounceItem,
    failFastItem,
    flowItem,
    batchItem,
    evalItem,
    proofItem,
  ];

  return (
    <section className="impact-strip" aria-label="What the primitives bought you">
      <div className="impact-head">
        <div>
          <span className="impact-kicker">Before → after</span>
          <strong className="impact-title">What the 12 primitives bought you</strong>
        </div>
        <span className="impact-hint">Click a card to inspect</span>
      </div>

      <div className="impact-grid">
        {items.map((item) => (
          <button
            key={item.name}
            type="button"
            className={`impact-card tone-${item.tone}`}
            onClick={() => onSelectDay(item.day)}
            title={`Inspect ${item.name} evidence`}
          >
            <span className="impact-top">
              <span className="impact-icon">
                <Icon name={item.icon} size={13} />
              </span>
              <span className="impact-tone">
                {item.tone === "done"
                  ? "done ✓"
                  : item.tone === "failed"
                    ? "failed"
                    : item.tone === "active"
                      ? "live"
                      : item.tone === "cancelled"
                        ? "cancelled"
                        : "standby"}
              </span>
            </span>
            <strong className="impact-name">{item.name}</strong>
            <span className="impact-flow">
              <span className="impact-before">{item.before}</span>
              <span className="impact-arrow" aria-hidden="true">
                →
              </span>
              <span className="impact-after">{item.after}</span>
            </span>
            <span className="impact-note">{item.note}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
