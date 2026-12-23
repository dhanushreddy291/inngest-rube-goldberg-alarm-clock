"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Icon, type IconName } from "./Icon";
import { formatDuration, type StationState } from "@/lib/runModel";
import type { EventStatus, SessionStatus, TimelineEvent } from "@/lib/types";

interface StationInspectorProps {
  station: StationState | null;
  sessionStatus: SessionStatus;
  traceHref: string | null;
  onClose: () => void;
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function metaChips(meta: Record<string, unknown>): string[] {
  const preferred = [
    "tapCount",
    "debounceMs",
    "durationMs",
    "limit",
    "period",
    "key",
    "attempts",
    "attempt",
    "error",
    "delayMs",
    "kind",
    "priority",
    "urgency",
    "jumpedQueue",
    "score",
    "toneScore",
    "relevanceScore",
    "selectedVariant",
    "count",
    "maxSize",
    "timeoutMs",
    "wakeTimeMs",
    "correct",
    "timedOut",
    "retries",
    "recovered",
    "pivot",
    "admitted",
  ];
  const out: string[] = [];
  for (const k of preferred) {
    const v = meta[k];
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && k === "key" && v.length > 18) continue;
    if (typeof v === "object") continue;
    const label = k.replace(/([A-Z])/g, " $1").toLowerCase();
    out.push(`${label}: ${String(v)}`);
    if (out.length >= 6) break;
  }
  return out;
}

function statusTone(status: EventStatus | "idle"): string {
  if (status === "done") return "ok";
  if (status === "failed" || status === "retrying") return "danger";
  if (status === "cancelled") return "muted";
  if (status === "running" || status === "waiting" || status === "queued") return "active";
  return "idle";
}

export function StationInspector({
  station,
  sessionStatus,
  traceHref,
  onClose,
}: StationInspectorProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const stationDay = station?.def.day ?? null;

  useEffect(() => {
    if (stationDay === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stationDay]);

  if (!station) return null;
  const { def, status, latest, allEvents, durationMs, hadFailure, label } = station;
  const iconName = def.icon as IconName;
  const evidence = [...allEvents].sort((a, b) => b.id - a.id);
  const meta = (latest?.meta ?? {}) as Record<string, unknown>;
  const chips = metaChips(meta);
  const repoBase = (
    process.env.NEXT_PUBLIC_GITHUB_REPO_URL ||
    "https://github.com/dhanushreddy291/inngest-alarm-clock"
  ).replace(/\/+$/, "");
  const sourceFile = def.codeRef.split("·")[0].trim();
  const sourceHref = repoBase ? `${repoBase}/blob/main/${sourceFile}` : null;

  return (
    <>
      <div className="inspector-scrim" onClick={onClose} aria-hidden="true" />
      <aside
        className="inspector"
        role="dialog"
        aria-modal="false"
        aria-label={`${def.name} inspector`}
      >
        <div className="inspector-top" style={{ "--accent": def.color } as CSSProperties}>
          <div className="inspector-id">
            <span className={`status-chip tone-${statusTone(status)}`}>
              <i className="led" />
              {label}
            </span>
          </div>
          <button type="button" className="inspector-close" onClick={onClose} aria-label="Close inspector">
            <Icon name="x" size={18} />
          </button>
          <div className="inspector-title-row">
            <span className="inspector-icon">
              <Icon name={iconName} size={24} />
            </span>
            <div>
              <h2>{def.name}</h2>
              <p>{def.tagline}</p>
            </div>
          </div>
          <div className="inspector-stats">
            <div>
              <span>Stage</span>
              <strong>{def.stage}</strong>
            </div>
            <div>
              <span>Duration</span>
              <strong>{formatDuration(durationMs)}</strong>
            </div>
            <div>
              <span>Evidence</span>
              <strong>{allEvents.length} event{allEvents.length === 1 ? "" : "s"}</strong>
            </div>
            <div>
              <span>Inngest fn</span>
              <strong className="mono">{def.fn}</strong>
            </div>
          </div>
        </div>

        <div className="inspector-body">
          {latest ? (
            <div className={`inspector-live tone-${statusTone(status)}`}>
              <div className="inspector-live-head">
                <span className="inspector-live-label">Live evidence</span>
                <span className="mono">{fmtTime(latest.created_at)}</span>
              </div>
              <p>{latest.detail}</p>
              {chips.length > 0 && (
                <div className="meta-chips">
                  {chips.map((c) => (
                    <span key={c} className="meta-chip">
                      {c}
                    </span>
                  ))}
                </div>
              )}
              {hadFailure && status === "done" && def.day === 2 && (
                <div className="inspector-note">
                  <Icon name="check" size={13} /> Failure was caught and recovered — the protocol kept
                  moving.
                </div>
              )}
            </div>
          ) : (
            <div className="inspector-live tone-idle">
              <div className="inspector-live-head">
                <span className="inspector-live-label">Standing by</span>
                <span className="mono">idle</span>
              </div>
              <p>
                This station has not fired yet. Mash SNOOZE and watch its Inngest execution
                land here.
              </p>
            </div>
          )}

          <section className="inspector-section">
            <h3>What this primitive does</h3>
            <p>{def.what}</p>
          </section>

          <section className="inspector-section">
            <h3>Why it&apos;s in this absurd machine</h3>
            <p>{def.why}</p>
          </section>

          <section className="inspector-section">
            <h3>Wiring</h3>
            <pre className="code-block">
              <code>{def.config}</code>
            </pre>
            <div className="wiring-flow">
              <span className="wiring-event">{def.eventIn}</span>
              <Icon name="arrow-right" size={13} />
              <span className="wiring-event">{def.eventOut}</span>
            </div>
            <div className="wiring-file">
              <Icon name="database" size={12} />
              <span className="mono">{def.codeRef}</span>
            </div>
            {sourceHref && (
              <a
                className="inspector-source"
                href={sourceHref}
                target="_blank"
                rel="noreferrer"
              >
                <span>View source on GitHub</span>
                <Icon name="external" size={13} />
              </a>
            )}
          </section>

          <section className="inspector-section">
            <h3>Execution log · {allEvents.length}</h3>
            {evidence.length === 0 ? (
              <p className="inspector-empty">No events recorded for this station yet.</p>
            ) : (
              <ol className="evidence-list">
                {evidence.map((ev) => (
                  <EvidenceRow key={ev.id} event={ev} sessionStatus={sessionStatus} />
                ))}
              </ol>
            )}
          </section>

          {traceHref && (
            <a className="inspector-trace" href={traceHref} target="_blank" rel="noreferrer">
              <span>Open this run in Inngest</span>
              <Icon name="external" size={14} />
            </a>
          )}
          <div className="inspector-footnote">
            Session status: <strong>{sessionStatus}</strong>
          </div>
        </div>
      </aside>
    </>
  );
}

function EvidenceRow({
  event,
  sessionStatus,
}: {
  event: TimelineEvent;
  sessionStatus: SessionStatus;
}) {
  const chips = metaChips(event.meta ?? {});
  const status: EventStatus =
    sessionStatus === "cancelled" &&
    (event.status === "queued" ||
      event.status === "waiting" ||
      event.status === "running" ||
      event.status === "retrying")
      ? "cancelled"
      : event.status;
  return (
    <li className={`evidence-row state-${status}`}>
      <div className="evidence-head">
        <span className={`evidence-dot state-${status}`} />
        <strong>{event.label}</strong>
        <span className="evidence-time mono">{fmtTime(event.created_at)}</span>
      </div>
      <p>{event.detail}</p>
      {chips.length > 0 && (
        <div className="meta-chips">
          {chips.map((c) => (
            <span key={c} className="meta-chip">
              {c}
            </span>
          ))}
        </div>
      )}
    </li>
  );
}
