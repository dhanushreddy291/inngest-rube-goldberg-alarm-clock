"use client";

import { Icon } from "./Icon";
import { STATUS_LABEL, type StationState } from "@/lib/runModel";

interface CoverageStripProps {
  stations: StationState[];
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
}

/**
 * Primitive coverage checklist. The machine map runs in execution order, so
 * this strip lets you verify every primitive is covered at a glance.
 */
export function CoverageStrip({ stations, selectedDay, onSelectDay }: CoverageStripProps) {
  const sorted = [...stations].sort((a, b) => a.def.day - b.def.day);

  return (
    <div className="coverage-strip" aria-label="Primitive coverage checklist">
      <div className="coverage-head">
        <div>
          <span className="coverage-kicker">Primitive coverage · all 12</span>
          <strong className="coverage-title">Every station lights up as it fires</strong>
        </div>
        <span className="coverage-legend">
          <i className="led state-idle" /> standby
          <i className="led state-running" /> live
          <i className="led state-done" /> done
          <i className="led state-failed" /> failed
        </span>
      </div>

      <div className="coverage-grid">
        {sorted.map((station) => {
          const { def, status, label } = station;
          const isActive = selectedDay === def.day;
          const tone =
            status === "done"
              ? "done"
              : status === "failed" || status === "retrying"
                ? "failed"
                : status === "cancelled"
                  ? "cancelled"
                  : status === "idle"
                    ? "idle"
                    : "active";
          return (
            <button
              key={def.day}
              type="button"
              className={`coverage-chip tone-${tone} ${isActive ? "is-selected" : ""}`}
              onClick={() => onSelectDay(def.day)}
              aria-label={`${def.name} — ${label}. Inspect primitive.`}
              title={`${def.name} — ${STATUS_LABEL[status]}`}
            >
              <span className="coverage-name">{def.name}</span>
              <span className="coverage-mark" aria-hidden="true">
                {status === "done" ? (
                  <Icon name="check" size={11} strokeWidth={3} />
                ) : status === "failed" || status === "retrying" ? (
                  <Icon name="x" size={11} strokeWidth={3} />
                ) : (
                  <i className="led" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
