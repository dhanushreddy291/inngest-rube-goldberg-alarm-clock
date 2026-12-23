"use client";

import { Icon } from "./Icon";
import { formatDuration } from "@/lib/runModel";
import { PERSONAS } from "@/lib/personas";
import { runLink } from "@/lib/runLink";
import { SCENARIOS } from "@/lib/scenario";
import type { RunRow } from "@/lib/types";

interface HistoryPanelProps {
  runs: RunRow[];
  currentWave: string | null;
  viewedWave: string | null;
  onSelect: (waveId: string | null) => void;
}

function fmtClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function statusTone(status: string): string {
  if (status === "awake") return "ok";
  if (status === "nuclear") return "danger";
  if (status === "cancelled" || status === "idle") return "muted";
  return "active";
}

function statusLabel(status: string): string {
  if (status === "waiting_proof") return "Proof pending";
  if (status === "mercy") return "Mercy window";
  if (status === "running") return "Running";
  if (status === "awake") return "Awake";
  if (status === "nuclear") return "Nuclear";
  if (status === "cancelled") return "Cancelled";
  return status;
}

export function HistoryPanel({ runs, currentWave, viewedWave, onSelect }: HistoryPanelProps) {
  return (
    <section className="panel history-panel" id="run-archive" aria-label="Run archive">
      <div className="panel-head">
        <div>
          <div className="panel-kicker">Every snooze wave kept</div>
          <h2 className="panel-title">Previous runs</h2>
        </div>
        <div className="panel-meta">
          <span>{runs.length} run{runs.length === 1 ? "" : "s"}</span>
        </div>
      </div>

      {runs.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Icon name="history" size={22} />
          </span>
          <strong>No archived runs yet.</strong>
          <p>Your first snooze wave will be saved here so you can replay and inspect it later.</p>
        </div>
      ) : (
        <ul className="run-list">
          {runs.map((run) => {
            const isCurrent = run.id === currentWave;
            const isViewed = viewedWave ? run.id === viewedWave : isCurrent;
            const start = Date.parse(run.created_at);
            const end = Date.parse(run.finished_at ?? run.updated_at);
            const dur = Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, end - start) : null;
            const persona = run.persona ? PERSONAS[run.persona] : null;
            const sabotage = [
              run.sabotage_flags?.emptyTank && "tank",
              run.sabotage_flags?.flakyWifi && "wifi",
              run.sabotage_flags?.coldBoiler && "boiler",
            ].filter(Boolean) as string[];
            return (
              <li key={run.id} className="run-item">
                <button
                  type="button"
                  className={`run-row ${isViewed ? "is-viewed" : ""}`}
                  onClick={() => onSelect(isCurrent ? null : run.id)}
                  title={isCurrent ? "Return to live run" : "Inspect this archived run"}
                >
                  <span className="run-row-top">
                    <span className={`status-chip tone-${statusTone(run.status)}`}>
                      <i className="led" />
                      {statusLabel(run.status)}
                    </span>
                    <span className="run-row-time mono">{fmtClock(run.created_at)}</span>
                    {isCurrent && (
                      <span className="run-live-tag">
                        {run.status === "mercy" || run.status === "running" || run.status === "waiting_proof"
                          ? "LIVE"
                          : "LATEST"}
                      </span>
                    )}
                    {isViewed && !isCurrent && <span className="run-viewing-tag">VIEWING</span>}
                  </span>
                  <span className="run-row-main">
                    <strong>{SCENARIOS[run.scenario]?.shortLabel ?? run.scenario}</strong>
                    <span className="run-row-sep">·</span>
                    <span>{persona ? `${persona.emoji} ${persona.name}` : "persona pending"}</span>
                    <span className="run-row-sep">·</span>
                    <span>{formatDuration(dur)}</span>
                  </span>
                  <span className="run-row-sub">
                    <span>{run.sabotage_flags ? (sabotage.length ? sabotage.join(" + ") : "no sabotage") : "—"}</span>
                    <span className="run-row-id mono">{run.id.slice(0, 8)}</span>
                  </span>
                </button>
                {run.run_id && (
                  <a
                    className="run-trace-link"
                    href={runLink(run.run_id)}
                    target="_blank"
                    rel="noreferrer"
                    title="Open this run in Inngest"
                  >
                    Trace
                    <Icon name="external" size={10} />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
