"use client";

import { Icon } from "./Icon";
import { SESSION_STATUS_LABEL } from "@/lib/runModel";
import type { SessionStatus } from "@/lib/types";

interface HeaderProps {
  status: SessionStatus;
  sessionId: string | null;
  runId: string | null;
  runLink: string | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onNewSession: () => void;
  onOpenTour: () => void;
  onOpenHistory: () => void;
  runCount: number;
  viewingHistory: boolean;
  onBackToLive: () => void;
}

function statusTone(status: SessionStatus): string {
  if (status === "awake") return "ok";
  if (status === "nuclear") return "danger";
  if (status === "cancelled") return "muted";
  if (status === "idle") return "idle";
  if (status === "waiting_proof") return "danger";
  return "active";
}

export function Header({
  status,
  sessionId,
  runId,
  runLink,
  soundOn,
  onToggleSound,
  onNewSession,
  onOpenTour,
  onOpenHistory,
  runCount,
  viewingHistory,
  onBackToLive,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="brand-lockup">
        <div className="brand-badge" aria-hidden="true">
          <Icon name="bell" size={23} strokeWidth={2} />
        </div>
        <div className="brand-copy">
          <div className="brand-name">
            Wake-O-Matic
          </div>
          <div className="brand-sub">Morning Butler Mk. XII</div>
        </div>
      </div>

      <div className="header-actions">
        {viewingHistory && (
          <button type="button" className="hbtn hbtn-live" onClick={onBackToLive}>
            <span className="live-dot" /> Back to live
          </button>
        )}
        <span className={`status-pill tone-${statusTone(status)}`}>
          <span className="status-pill-dot" />
          {SESSION_STATUS_LABEL[status]}
        </span>
        <button type="button" className="hbtn" onClick={onOpenTour}>
          <Icon name="compass" size={15} />
          <span>How it works</span>
        </button>
        <button type="button" className="hbtn" onClick={onOpenHistory}>
          <Icon name="history" size={15} />
          <span>Runs</span>
          {runCount > 0 && <span className="hbtn-count">{runCount}</span>}
        </button>
        <button
          type="button"
          className={`hbtn hbtn-icon ${soundOn ? "is-on" : "is-off"}`}
          onClick={onToggleSound}
          aria-pressed={soundOn}
          title={soundOn ? "Mute alarm bell and butler voice" : "Unmute alarm bell and butler voice"}
        >
          <Icon name={soundOn ? "sound" : "mute"} size={15} />
          <span>{soundOn ? "Sound on" : "Muted"}</span>
        </button>
        {runId && runLink && (
          <a className="hbtn hbtn-trace" href={runLink} target="_blank" rel="noreferrer">
            <span>Inngest trace</span>
            <Icon name="external" size={13} />
          </a>
        )}
        <button
          type="button"
          className="hbtn hbtn-quiet"
          onClick={onNewSession}
          title={sessionId ? `Session ${sessionId}` : "New session"}
        >
          <Icon name="refresh" size={14} />
          <span>Reset</span>
        </button>
      </div>
    </header>
  );
}
