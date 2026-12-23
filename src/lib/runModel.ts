import { PRIMITIVES, type PrimitiveDef } from "./primitives";
import { buildDepartmentTasks } from "./scenario";
import type { EventStatus, Scenario, SessionStatus, TimelineEvent } from "./types";

export type StationStatus = EventStatus | "idle";

export interface StationState {
  def: PrimitiveDef;
  status: StationStatus;
  latest: TimelineEvent | null;
  primaryEvents: TimelineEvent[];
  allEvents: TimelineEvent[];
  firstAt: number | null;
  lastAt: number | null;
  durationMs: number | null;
  hadFailure: boolean;
  evidenceCount: number;
  label: string;
}

export const STATUS_LABEL: Record<StationStatus, string> = {
  idle: "Standby",
  queued: "Queued",
  waiting: "Waiting",
  running: "Running",
  retrying: "Retrying",
  done: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  idle: "Sleeper asleep",
  mercy: "Mercy window",
  running: "Waking up…",
  waiting_proof: "Prove you're awake",
  awake: "Awake!",
  nuclear: "Still asleep",
  cancelled: "Cancelled",
};

export function ts(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : null;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${Math.max(0, Math.round(ms))}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}

const IN_FLIGHT: ReadonlySet<StationStatus> = new Set([
  "queued",
  "waiting",
  "running",
  "retrying",
]);

export function buildStations(
  timeline: TimelineEvent[],
  sessionStatus?: SessionStatus,
): StationState[] {
  return PRIMITIVES.map((def) => {
    const allEvents = timeline.filter((e) => e.primitive_day === def.day);
    const primaryEvents = allEvents.filter((e) => e.step_key === def.stepKey);
    const relevant = primaryEvents.length > 0 ? primaryEvents : allEvents;
    const latest = relevant.length > 0 ? relevant[relevant.length - 1] : null;
    const firstAt = relevant.length > 0 ? ts(relevant[0].created_at) : null;
    const lastAt = relevant.length > 0 ? ts(relevant[relevant.length - 1].created_at) : null;
    const hadFailure = allEvents.some((e) => e.status === "failed" || e.status === "retrying");
    let status: StationStatus = latest?.status ?? "idle";
    // A cancelled run leaves in-flight steps without their own terminal event.
    if (sessionStatus === "cancelled" && IN_FLIGHT.has(status)) status = "cancelled";
    let label = STATUS_LABEL[status];
    if (def.day === 2 && hadFailure && status === "done") label = "Recovered";
    if (def.day === 3 && status === "failed") {
      // The orchestrator catches the invoke failure and pivots to iced latte;
      // treat the station as recovered once Fail Fast logs the recovery so the
      // coverage strip doesn't show a scary red X on a successful run.
      const recovered = timeline.some(
        (e) => e.primitive_day === 2 && e.step_key === "failfast" && e.status === "done",
      );
      if (recovered) {
        status = "done";
        label = "Recovered → pivot";
      } else {
        label = "Failed → pivot";
      }
    }
    return {
      def,
      status,
      latest,
      primaryEvents,
      allEvents,
      firstAt,
      lastAt,
      durationMs: firstAt !== null && lastAt !== null && relevant.length > 1 ? lastAt - firstAt : null,
      hadFailure,
      evidenceCount: allEvents.length,
      label,
    };
  });
}

export interface TaskLaneState {
  task: string;
  label: string;
  urgency: "normal" | "critical";
  priority: number;
  status: StationStatus;
  latest: TimelineEvent | null;
  events: TimelineEvent[];
  summary: string;
  queuedAt: number | null;
  startedAt: number | null;
  finishedAt: number | null;
  durationMs: number | null;
  startOrder: number | null;
  jumpedAheadOf: string[];
}

export function buildTaskLanes(
  timeline: TimelineEvent[],
  scenario: Scenario = "boss_meeting",
  sessionStatus?: SessionStatus,
): TaskLaneState[] {
  const baseTasks = buildDepartmentTasks(scenario).map((t) => ({
    task: t.task,
    label: t.label,
    urgency: t.urgency,
    priority: t.urgency === "critical" ? 120 : 0,
  }));
  const lanes = baseTasks.map((base) => {
    const events = timeline.filter((e) => e.step_key === `task:${base.task}`);
    const latest = events.length > 0 ? events[events.length - 1] : null;
    const queued = events.find((e) => e.status === "queued");
    const started = events.find((e) => e.status === "running");
    const done = [...events].reverse().find((e) => e.status === "done");
    const meta = (latest?.meta ?? queued?.meta ?? {}) as Record<string, unknown>;
    const urgency = (meta.urgency as "normal" | "critical" | undefined) ?? base.urgency;
    const priority = typeof meta.priority === "number" ? meta.priority : base.priority;
    const label = typeof meta.label === "string" ? meta.label : base.label;
    const startedAt =
      typeof meta.startedAt === "number"
        ? meta.startedAt
        : started
          ? ts(started.created_at)
          : null;
    const queuedAt = queued ? ts(queued.created_at) : null;
    const finishedAt = done ? ts(done.created_at) : null;
    let status = (latest?.status ?? "idle") as StationStatus;
    if (sessionStatus === "cancelled" && IN_FLIGHT.has(status)) status = "cancelled";
    return {
      task: base.task,
      label,
      urgency,
      priority,
      status,
      latest,
      events,
      summary: latest?.detail ?? "Waiting for fan-out",
      queuedAt,
      startedAt,
      finishedAt,
      durationMs: startedAt !== null && finishedAt !== null ? finishedAt - startedAt : null,
      startOrder: null as number | null,
      jumpedAheadOf: [] as string[],
    };
  });

  // Determine real start order from worker start timestamps.
  const started = lanes
    .filter((l) => l.startedAt !== null)
    .sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
  started.forEach((lane, idx) => {
    const target = lanes.find((l) => l.task === lane.task);
    if (target) target.startOrder = idx + 1;
  });

  // Did the critical lane start before a routine lane that queued earlier?
  const critical = lanes.find((l) => l.urgency === "critical");
  if (critical && critical.startedAt !== null) {
    const queuedEarlier = lanes.filter(
      (l) =>
        l.task !== critical.task &&
        l.queuedAt !== null &&
        critical.queuedAt !== null &&
        l.queuedAt <= critical.queuedAt,
    );
    critical.jumpedAheadOf = queuedEarlier
      .filter((l) => l.startedAt !== null && l.startedAt > (critical.startedAt ?? 0))
      .map((l) => l.label);
  }

  return lanes;
}

export function progressOf(stations: StationState[]): {
  fired: number;
  finished: number;
  total: number;
} {
  const total = stations.length;
  const fired = stations.filter((s) => s.status !== "idle").length;
  const finished = stations.filter(
    (s) => s.status === "done" || s.status === "failed" || s.status === "cancelled",
  ).length;
  return { fired, finished, total };
}

export interface TimelineRow {
  event: TimelineEvent;
  offsetMs: number | null;
}

export function withOffsets(timeline: TimelineEvent[]): TimelineRow[] {
  const start = timeline.length > 0 ? ts(timeline[0].created_at) : null;
  return timeline.map((event) => {
    const t = ts(event.created_at);
    return {
      event,
      offsetMs: start !== null && t !== null ? Math.max(0, t - start) : null,
    };
  });
}

export function currentWaveTimeline(timeline: TimelineEvent[], waveId: string | null): TimelineEvent[] {
  if (!waveId) return timeline;
  const filtered = timeline.filter((e) => e.wave_id === waveId);
  return filtered.length > 0 ? filtered : timeline;
}
