"use client";

import { Icon } from "./Icon";
import { formatDuration, withOffsets, STATUS_LABEL } from "@/lib/runModel";
import { primitiveForDay } from "@/lib/primitives";
import type { EventStatus, SessionStatus, TimelineEvent } from "@/lib/types";

interface EventStreamProps {
  timeline: TimelineEvent[];
  sessionStatus: SessionStatus;
  onSelectDay: (day: number) => void;
}

const IN_FLIGHT: ReadonlySet<EventStatus> = new Set([
  "queued",
  "waiting",
  "running",
  "retrying",
]);

function fmtOffset(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `+${ms}ms`;
  return `+${(ms / 1000).toFixed(2)}s`;
}

export function EventStream({ timeline, sessionStatus, onSelectDay }: EventStreamProps) {
  const rows = withOffsets(timeline).reverse();
  const total =
    timeline.length > 1
      ? Date.parse(timeline[timeline.length - 1].created_at) -
        Date.parse(timeline[0].created_at)
      : null;

  return (
    <section className="panel event-panel" aria-label="Live event stream">
      <div className="panel-head">
        <div>
          <div className="panel-kicker">Live event stream</div>
          <h2 className="panel-title">What just happened</h2>
        </div>
        <div className="panel-meta">
          <span>{timeline.length} events</span>
          {total !== null && <span>{formatDuration(total)} total</span>}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="inbox" size={22} />
          </span>
          <strong>No events yet.</strong>
          <p>
            Press SNOOZE above and every Inngest step will show up here.
          </p>
        </div>
      ) : (
        <ol className="event-list">
          {rows.map(({ event, offsetMs }, idx) => {
            const status: EventStatus =
              sessionStatus === "cancelled" && IN_FLIGHT.has(event.status)
                ? "cancelled"
                : event.status;
            return (
              <li key={event.id} className={idx === 0 ? "is-newest" : undefined}>
                <button
                  type="button"
                  className={`event-row state-${status}`}
                  onClick={() => onSelectDay(event.primitive_day)}
                  title="Inspect this primitive"
                >
                  <span className="event-offset mono">{fmtOffset(offsetMs)}</span>
                  <span
                    className="event-dot"
                    aria-hidden="true"
                    style={{ background: primitiveForDay(event.primitive_day)?.color }}
                  />
                  <span className="event-main">
                    <span className="event-top">
                      <strong>{event.label}</strong>
                      <span className={`event-status state-${status}`}>
                        <i className="led" />
                        {STATUS_LABEL[status]}
                      </span>
                    </span>
                    <span className="event-detail">{event.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
