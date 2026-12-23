"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon, type IconName } from "./Icon";
import {
  formatDuration,
  STATUS_LABEL,
  type StationState,
  type StationStatus,
  type TaskLaneState,
} from "@/lib/runModel";
import type { DeviceStates, SessionStatus, TimelineEvent } from "@/lib/types";

interface MachineMapProps {
  stations: StationState[];
  lanes: TaskLaneState[];
  timeline: TimelineEvent[];
  status: SessionStatus;
  devices: DeviceStates;
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
}

const W = 1320;
const H = 720;

function box(x: number, y: number, w: number, h: number): CSSProperties {
  return {
    left: `${(x / W) * 100}%`,
    top: `${(y / H) * 100}%`,
    width: `${(w / W) * 100}%`,
    height: `${(h / H) * 100}%`,
  };
}

const STATION_BOXES: Record<number, [number, number, number, number]> = {
  8: [24, 84, 168, 150],
  6: [234, 62, 196, 112],
  5: [444, 62, 196, 112],
  1: [234, 210, 196, 112],
  12: [444, 210, 196, 112],
  3: [234, 370, 196, 112],
  2: [444, 426, 196, 112],
  9: [692, 56, 344, 92],
  7: [692, 164, 166, 88],
  10: [870, 164, 166, 88],
  11: [692, 548, 332, 104],
  4: [1076, 56, 220, 132],
};

const LANE_Y = [264, 316, 368, 420, 472];

const ZONES = [
  { x: 12, y: 12, w: 192, h: 696, label: "1 / YOU PRESS SNOOZE" },
  { x: 220, y: 12, w: 444, h: 696, label: "2 / THE BUTLER'S BRAIN" },
  { x: 680, y: 12, w: 368, h: 696, label: "3 / WAKE THE APARTMENT" },
  { x: 1064, y: 12, w: 244, h: 696, label: "4 / PROVE YOU'RE AWAKE" },
];

type EdgeState = "idle" | "active" | "done" | "danger" | "cancelled";

interface EdgeDef {
  id: string;
  d: string;
  state: EdgeState;
  label?: { x: number; y: number; text: string; anchor?: "start" | "middle" | "end" };
}

function flowState(source: StationStatus, target: StationStatus): EdgeState {
  if (target === "failed") return "danger";
  if (target === "cancelled") return "cancelled";
  if (target === "done") return "done";
  if (target === "running" || target === "retrying" || target === "waiting" || target === "queued") {
    return "active";
  }
  if (source === "failed") return "danger";
  if (source === "cancelled") return "cancelled";
  if (source === "running" || source === "done") return "active";
  return "idle";
}

function laneAggregate(lanes: TaskLaneState[]): StationStatus {
  if (lanes.every((l) => l.status === "idle")) return "idle";
  if (lanes.some((l) => l.status === "failed")) return "failed";
  if (lanes.every((l) => l.status === "done")) return "done";
  if (lanes.some((l) => l.status === "running" || l.status === "retrying")) return "running";
  if (lanes.some((l) => l.status === "queued" || l.status === "waiting")) return "queued";
  if (lanes.some((l) => l.status === "cancelled")) return "cancelled";
  return "running";
}

export function MachineMap({
  stations,
  lanes,
  timeline,
  status,
  devices,
  selectedDay,
  onSelectDay,
}: MachineMapProps) {
  const byDay = useMemo(() => new Map(stations.map((s) => [s.def.day, s])), [stations]);

  // Flash stations/edges briefly when new real timeline events arrive.
  const [freshDays, setFreshDays] = useState<Set<number>>(new Set());
  const [freshLanes, setFreshLanes] = useState<Set<string>>(new Set());
  const lastMaxId = useRef(0);
  const lastWave = useRef<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const wave = timeline[0]?.wave_id ?? null;
    const maxId = timeline.reduce((max, e) => Math.max(max, e.id), 0);
    if (wave !== lastWave.current) {
      lastWave.current = wave;
      lastMaxId.current = maxId;
      setFreshDays(new Set());
      setFreshLanes(new Set());
      return;
    }
    if (maxId > lastMaxId.current && lastMaxId.current > 0) {
      const fresh = timeline.filter((e) => e.id > lastMaxId.current);
      const days = new Set(fresh.map((e) => e.primitive_day));
      const laneTasks = new Set(
        fresh
          .filter((e) => e.step_key?.startsWith("task:"))
          .map((e) => e.step_key!.slice("task:".length)),
      );
      setFreshDays(days);
      setFreshLanes(laneTasks);
      timers.current.forEach(clearTimeout);
      timers.current = [
        setTimeout(() => {
          setFreshDays(new Set());
          setFreshLanes(new Set());
        }, 1400),
      ];
    }
    lastMaxId.current = maxId;
  }, [timeline]);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const stationStatus = (day: number): StationStatus => byDay.get(day)?.status ?? "idle";
  const lanesState = laneAggregate(lanes);
  const batchStatus = stationStatus(11);

  const edges: EdgeDef[] = [
    {
      id: "8-6",
      d: "M 192 159 C 212 159, 214 118, 234 118",
      state: flowState(stationStatus(8), stationStatus(6)),
    },
    { id: "6-5", d: "M 430 118 L 444 118", state: flowState(stationStatus(6), stationStatus(5)) },
    {
      id: "5-1",
      d: "M 542 174 L 542 186 Q 542 196 532 196 L 342 196 Q 332 196 332 206 L 332 210",
      state: flowState(stationStatus(5), stationStatus(1)),
      label: { x: 438, y: 191, text: "mercy elapsed", anchor: "middle" },
    },
    { id: "1-12", d: "M 430 266 L 444 266", state: flowState(stationStatus(1), stationStatus(12)) },
    {
      id: "12-3",
      d: "M 542 322 L 542 336 Q 542 346 532 346 L 342 346 Q 332 346 332 356 L 332 370",
      state: flowState(stationStatus(12), stationStatus(3)),
      label: { x: 438, y: 341, text: "roast selected", anchor: "middle" },
    },
    {
      id: "3-esp",
      d: "M 430 426 C 438 426, 436 383, 444 383",
      state: flowState(stationStatus(3), stationStatus(2)),
    },
    {
      id: "esp-2",
      d: "M 542 410 L 542 426",
      state: flowState(stationStatus(3), stationStatus(2)),
    },
    {
      id: "2-9",
      d: "M 640 482 L 654 482 Q 666 482 666 470 L 666 114 Q 666 102 678 102 L 692 102",
      state: flowState(stationStatus(2), stationStatus(9)),
    },
    {
      id: "9-4",
      d: "M 1036 102 C 1054 102, 1058 122, 1076 122",
      state: flowState(stationStatus(9), stationStatus(4)),
    },
    {
      id: "9-7",
      d: "M 775 148 L 775 164",
      state: flowState(stationStatus(9), stationStatus(7)),
    },
    {
      id: "9-10",
      d: "M 953 148 L 953 164",
      state: flowState(stationStatus(9), stationStatus(10)),
    },
    {
      id: "queue-bus",
      d: "M 775 252 L 775 260 L 682 260 L 682 499",
      state: flowState(stationStatus(7), lanesState),
    },
    {
      id: "priority-bus",
      d: "M 953 252 L 953 260 L 682 260",
      state: flowState(stationStatus(10), lanesState),
    },
    {
      id: "queue-stubs",
      d: "M 682 291 L 692 291 M 682 343 L 692 343 M 682 395 L 692 395 M 682 447 L 692 447 M 682 499 L 692 499",
      state: flowState(stationStatus(7), lanesState),
    },
    {
      id: "lanes-batch",
      d: "M 1024 291 L 1034 291 M 1024 343 L 1034 343 M 1024 395 L 1034 395 M 1024 447 L 1034 447 M 1024 499 L 1034 499 M 1034 291 L 1034 584 L 1024 584",
      state:
        batchStatus === "done"
          ? "done"
          : batchStatus === "failed"
            ? "danger"
            : batchStatus === "cancelled"
              ? "cancelled"
              : batchStatus === "waiting" && lanesState !== "idle"
                ? "active"
                : lanesState === "done"
                  ? "active"
                  : "idle",
    },
    {
      id: "batch-out",
      d: "M 1024 628 L 1050 628 Q 1060 628 1060 618 L 1060 530 Q 1060 520 1076 520",
      state:
        batchStatus === "done"
          ? "done"
          : batchStatus === "cancelled"
            ? "cancelled"
            : batchStatus === "waiting"
              ? "active"
              : "idle",
      label: { x: 1050, y: 612, text: "5→1", anchor: "middle" },
    },
    {
      id: "proof-awake",
      d: "M 1186 188 L 1186 200 L 1128 200 L 1128 218",
      state:
        status === "awake"
          ? "done"
          : status === "cancelled"
            ? "cancelled"
            : stationStatus(4) === "waiting"
              ? "active"
              : "idle",
    },
    {
      id: "proof-nuclear",
      d: "M 1186 188 L 1186 200 L 1244 200 L 1244 218",
      state:
        status === "nuclear"
          ? "danger"
          : stationStatus(4) === "waiting"
            ? "active"
            : "idle",
    },
  ];

  const outputRows = [
    { label: "Blinds", value: devices.blinds.value, done: devices.blinds.value !== "Closed" },
    { label: "Lights", value: devices.lights.value, done: devices.lights.value !== "Off" },
    {
      label: "Thermostat",
      value: devices.thermostat.value,
      done: devices.thermostat.value !== "18.0°C",
    },
    { label: "Commute", value: devices.commute.value, done: devices.commute.value !== "—" },
    {
      label: "Calendar",
      value: devices.calendarAlert.value,
      done: devices.calendarAlert.value !== "—",
    },
    { label: "Coffee", value: devices.coffee.label, done: devices.coffee.status !== "idle" },
    {
      label: "Briefing",
      value: devices.briefing ? "5 reports → 1" : "—",
      done: Boolean(devices.briefing),
    },
  ];

  const humanLabel =
    status === "awake"
      ? "AWAKE ✓"
      : status === "cancelled"
        ? "CANCELLED"
        : status === "nuclear"
          ? "STILL IN BED"
          : status === "idle"
            ? "ASLEEP"
            : "IN BED";

  return (
    <div className="machine-wrap">
      <div className="machine-desktop">
        <div className="machine-map">
          <svg
            className="machine-svg"
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <defs>
              <pattern id="mm-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(29,26,22,0.06)" strokeWidth="1" />
              </pattern>
              <marker
                id="mm-arrow-idle"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#b3a78f" />
              </marker>
              <marker
                id="mm-arrow-active"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#e24a2e" />
              </marker>
              <marker
                id="mm-arrow-done"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#2f9e63" />
              </marker>
              <marker
                id="mm-arrow-danger"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#c92a2a" />
              </marker>
            </defs>

            <rect width={W} height={H} fill="url(#mm-grid)" />

            {ZONES.map((z) => (
              <g key={z.label}>
                <rect
                  x={z.x}
                  y={z.y}
                  width={z.w}
                  height={z.h}
                  rx="14"
                  fill="rgba(255,253,246,0.6)"
                  stroke="rgba(29,26,22,0.22)"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                />
                <text x={z.x + 14} y={z.y + 24} className="zone-label">
                  {z.label}
                </text>
              </g>
            ))}

            {edges.map((edge) => (
              <g key={edge.id}>
                <path
                  id={`edge-${edge.id}`}
                  d={edge.d}
                  className={`mm-edge mm-edge-${edge.state}`}
                  markerEnd={`url(#mm-arrow-${edge.state === "active" ? "active" : edge.state === "done" ? "done" : edge.state === "danger" ? "danger" : "idle"})`}
                />
                {edge.state === "active" && (
                  <circle r="3.2" className="mm-pulse">
                    <animateMotion dur="1.15s" repeatCount="indefinite" rotate="auto">
                      <mpath href={`#edge-${edge.id}`} />
                    </animateMotion>
                  </circle>
                )}
                {edge.state === "active" && (
                  <circle r="2.2" className="mm-pulse mm-pulse-delay">
                    <animateMotion dur="1.15s" begin="0.55s" repeatCount="indefinite" rotate="auto">
                      <mpath href={`#edge-${edge.id}`} />
                    </animateMotion>
                  </circle>
                )}
                {edge.label && (
                  <text
                    x={edge.label.x}
                    y={edge.label.y}
                    textAnchor={edge.label.anchor ?? "start"}
                    className="edge-label"
                  >
                    {edge.label.text}
                  </text>
                )}
              </g>
            ))}
          </svg>

          {stations.map((station) => {
            const boxDef = STATION_BOXES[station.def.day];
            if (!boxDef) return null;
            return (
              <StationNode
                key={station.def.day}
                station={station}
                style={box(...boxDef)}
                selected={selectedDay === station.def.day}
                fresh={freshDays.has(station.def.day)}
                onSelect={() => onSelectDay(station.def.day)}
              />
            );
          })}

          {/* Static context notes fill the quiet corners of the schematic */}
          <div className="map-note map-note-job" style={box(24, 566, 168, 124)}>
            <span className="map-note-kicker">THE SIMPLE PART</span>
            <strong>Get out of bed.</strong>
            <p>One human. One bed. Zero good reasons for the rest of this diagram.</p>
          </div>
          <div className="map-note map-note-wide" style={box(234, 606, 406, 84)}>
            <span className="map-note-kicker">ORCHESTRATOR · morning-butler-orchestrator</span>
            <p>
              Every step is checkpointed by Inngest. If a worker dies mid-brew, the run resumes at
              the last completed step — not from the top.
            </p>
          </div>

          {/* Espresso invoke target chip */}
          <div className="espresso-chip" style={box(444, 356, 196, 54)}>
            <div className="espresso-chip-top">
              <Icon name="coffee" size={13} />
              <strong>smart-espresso-maker</strong>
            </div>
            <div className="espresso-chip-sub">
              retries: 10 ·{" "}
              {devices.coffee.status === "idle"
                ? "standing by"
                : `${devices.coffee.label}${devices.coffee.attempts ? ` · attempt ${devices.coffee.attempts}` : ""}`}
            </div>
          </div>

          {lanes.map((lane, idx) => {
            const y = LANE_Y[idx] ?? 264;
            const isCritical = lane.urgency === "critical";
            return (
              <button
                key={lane.task}
                type="button"
                className={`task-lane state-${lane.status} ${isCritical ? "is-critical" : ""} ${
                  freshLanes.has(lane.task) ? "is-fresh" : ""
                } ${selectedDay === (isCritical ? 10 : 7) ? "is-selected" : ""}`}
                style={box(692, y, 332, 46)}
                onClick={() => onSelectDay(isCritical ? 10 : 7)}
                title={`${lane.label} — ${lane.summary}`}
              >
                <span className="lane-order">
                  {lane.startOrder ? `#${lane.startOrder}` : "··"}
                </span>
                <span className="lane-copy">
                  <span className="lane-top">
                    <strong>{lane.label}</strong>
                    {isCritical && <span className="lane-priority">P{lane.priority}</span>}
                  </span>
                  <span className="lane-detail">{lane.summary}</span>
                </span>
                <span className={`lane-status state-${lane.status}`}>
                  <i className="led" />
                  {STATUS_LABEL[lane.status]}
                </span>
              </button>
            );
          })}

          {/* Outcome nodes */}
          <div
            className={`outcome-node outcome-awake ${status === "awake" ? "is-hit" : ""}`}
            style={box(1076, 218, 104, 72)}
          >
            <span className="outcome-kicker">OUTCOME A</span>
            <strong>AWAKE</strong>
            <span className="outcome-sub">proof accepted</span>
          </div>
          <div
            className={`outcome-node outcome-nuclear ${status === "nuclear" ? "is-hit" : ""}`}
            style={box(1192, 218, 104, 72)}
          >
            <span className="outcome-kicker">OUTCOME B</span>
            <strong>NUCLEAR</strong>
            <span className="outcome-sub">Slack drafted</span>
          </div>

          {/* Payload output card */}
          <div className="payload-node" style={box(1076, 320, 220, 356)}>
            <div className="payload-node-head">
              <span className="payload-node-kicker">THE POINT</span>
              <span className={`payload-human ${status === "awake" ? "is-awake" : ""}`}>
                {humanLabel}
              </span>
            </div>
            <div className="payload-node-sub">One human. One bed. Seven outputs.</div>
            <div className="payload-rows">
              {outputRows.map((row) => (
                <div key={row.label} className={`payload-row ${row.done ? "is-done" : ""}`}>
                  <span className="payload-row-dot" />
                  <span className="payload-row-label">{row.label}</span>
                  <span className="payload-row-value">{row.value}</span>
                </div>
              ))}
            </div>
            <div className="payload-node-foot">
              <span>no humans were harmed</span>
              <span className="payload-node-mark">✓</span>
            </div>
          </div>
        </div>
      </div>

      {/* Responsive stacked view (mobile / narrow) */}
      <div className="machine-stack">
        {stations
          .slice()
          .sort((a, b) => a.def.order - b.def.order)
          .map((station) => (
            <div key={station.def.day} className="stack-item">
              <StationNode
                station={station}
                style={undefined}
                selected={selectedDay === station.def.day}
                fresh={freshDays.has(station.def.day)}
                onSelect={() => onSelectDay(station.def.day)}
                stacked
              />
              {station.def.day === 9 && (
                <div className="stack-lanes">
                  {lanes.map((lane) => (
                    <button
                      key={lane.task}
                      type="button"
                      className={`task-lane state-${lane.status} ${
                        lane.urgency === "critical" ? "is-critical" : ""
                      }`}
                      onClick={() => onSelectDay(lane.urgency === "critical" ? 10 : 7)}
                    >
                      <span className="lane-order">
                        {lane.startOrder ? `#${lane.startOrder}` : "··"}
                      </span>
                      <span className="lane-copy">
                        <span className="lane-top">
                          <strong>{lane.label}</strong>
                          {lane.urgency === "critical" && (
                            <span className="lane-priority">P{lane.priority}</span>
                          )}
                        </span>
                        <span className="lane-detail">{lane.summary}</span>
                      </span>
                      <span className={`lane-status state-${lane.status}`}>
                        <i className="led" />
                        {STATUS_LABEL[lane.status]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        <div className="stack-payload">
          <div className="payload-node-head">
            <span className="payload-node-kicker">THE POINT</span>
            <span className={`payload-human ${status === "awake" ? "is-awake" : ""}`}>
              {humanLabel}
            </span>
          </div>
          <div className="payload-rows">
            {outputRows.map((row) => (
              <div key={row.label} className={`payload-row ${row.done ? "is-done" : ""}`}>
                <span className="payload-row-dot" />
                <span className="payload-row-label">{row.label}</span>
                <span className="payload-row-value">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StationNode({
  station,
  style,
  selected,
  fresh,
  onSelect,
  stacked,
}: {
  station: StationState;
  style: CSSProperties | undefined;
  selected: boolean;
  fresh: boolean;
  onSelect: () => void;
  stacked?: boolean;
}) {
  const { def, status, latest, label, durationMs, hadFailure } = station;
  const iconName = def.icon as IconName;
  const isRecovered = def.day === 2 && hadFailure && status === "done";
  const detail = latest?.detail ?? "Standing by.";
  return (
    <button
      type="button"
      className={`station station-${def.day} state-${status} ${selected ? "is-selected" : ""} ${
        fresh ? "is-fresh" : ""
      } ${isRecovered ? "is-recovered" : ""} ${stacked ? "is-stacked" : ""}`}
      style={{ ...style, "--accent": def.color } as CSSProperties}
      onClick={onSelect}
      aria-label={`${def.name} — ${label}. Inspect primitive.`}
    >
      <span className="station-head">
        <span className="station-status">
          <i className="led" />
          {label}
        </span>
      </span>
      <span className="station-title">
        <span className="station-icon">
          <Icon name={iconName} size={16} />
        </span>
        <span className="station-name">{def.name}</span>
      </span>
      <span className="station-tagline">{def.tagline}</span>
      <span className="station-detail">{detail}</span>
      {durationMs !== null && (
        <span className="station-duration">
          <Icon name="clock" size={10} />
          {formatDuration(durationMs)}
        </span>
      )}
      {fresh && <span className="station-flash" aria-hidden="true" />}
    </button>
  );
}
