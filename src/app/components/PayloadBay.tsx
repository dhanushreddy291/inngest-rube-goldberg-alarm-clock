"use client";

import type { CSSProperties } from "react";
import { Icon } from "./Icon";
import { PERSONAS } from "@/lib/personas";
import { speak } from "@/lib/speech";
import type { DeviceStates, PersonaId, Scenario, SessionStatus } from "@/lib/types";

interface PayloadBayProps {
  devices: DeviceStates;
  status: SessionStatus;
  persona: PersonaId | null;
  script: string | null;
  scenario: Scenario;
  soundOn: boolean;
}

export function PayloadBay({
  devices,
  status,
  persona,
  script,
  scenario,
  soundOn,
}: PayloadBayProps) {
  const def = persona ? PERSONAS[persona] : null;
  const { coffee, briefing, nuclear } = devices;

  return (
    <section className="panel payload-panel" aria-label="What the machine produced">
      <div className="panel-head">
        <div>
          <div className="panel-kicker">The payoff</div>
          <h2 className="panel-title">What the machine actually did</h2>
        </div>
        <div className="panel-meta">
          <span>persona roast</span>
          <span>coffee</span>
          <span>5 → 1 briefing</span>
        </div>
      </div>

      <div className="payload-info-col">
        <div
          className="roast-card"
          style={def ? ({ "--accent": def.color } as CSSProperties) : undefined}
        >
          <div className="roast-avatar">{def ? def.emoji : "🤵"}</div>
          <div className="roast-body">
            <div className="roast-name-row">
              <strong>{def ? `${def.name} Butler` : "The Butler"}</strong>
              {def && (
                <span className="tag" style={{ borderColor: def.color }}>
                  selected variant
                </span>
              )}
              {def && <span className="tag tag-muted">{def.tagline}</span>}
            </div>
            <p className="roast-quote">
              {script
                ? `“${script}”`
                : status === "idle"
                  ? "Mash SNOOZE and the butler will pick a personality."
                  : status === "cancelled"
                    ? "You got up on your own — no roast required."
                    : "The persona experiment is picking a roast…"}
            </p>
            {script && (
              <div className="roast-actions">
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => speak(script, persona)}
                  disabled={!soundOn}
                  title={soundOn ? "Replay the roast aloud" : "Sound is muted"}
                >
                  <Icon name="sound" size={13} />
                  {soundOn ? "Replay voice" : "Muted"}
                </button>

              </div>
            )}
          </div>
        </div>

        <div className="output-cards">
          <div className={`output-card coffee-${coffee.status}`}>
            <div className="output-card-head">
              <span className="output-card-icon">
                <Icon name="coffee" size={16} />
              </span>
              <span className="output-card-label">Kitchen · invoke result</span>
              <span className={`status-chip tone-${coffee.status === "idle" ? "idle" : "ok"}`}>
                {coffee.status === "hot"
                  ? "Hot espresso"
                  : coffee.status === "iced_latte"
                    ? "Iced latte"
                    : "Idle"}
              </span>
            </div>
            <strong className="output-card-title">{coffee.label}</strong>
            <p className="output-card-detail">{coffee.detail}</p>
            {coffee.attempts && (
              <span className="output-card-meta mono">attempts: {coffee.attempts} / 11</span>
            )}
          </div>

          <div className={`output-card ${briefing ? "briefing-ready" : ""}`}>
            <div className="output-card-head">
              <span className="output-card-icon">
                <Icon name="batch" size={16} />
              </span>
              <span className="output-card-label">Unified briefing</span>
              {briefing && <span className="status-chip tone-ok">Ready</span>}
            </div>
            {briefing ? (
              <>
                <strong className="output-card-title">{briefing.title}</strong>
                <ul className="briefing-lines">
                  {briefing.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <span className="output-card-meta">
                  5 reports → 1 card ·{" "}
                  {scenario === "boss_meeting" ? "Boss preset" : "Sunday preset"}
                </span>
              </>
            ) : (
              <>
                <strong className="output-card-title">Waiting for 5 department reports…</strong>
                <p className="output-card-detail">
                  Closes at 5 reports or 5 seconds.
                </p>
              </>
            )}
          </div>
        </div>

        {nuclear && (
          <div className="nuclear-card">
            <div className="nuclear-head">
              <span className="nuclear-icon">
                <Icon name="alert" size={16} />
              </span>
              <div>
                <strong>Nuclear Option · Slack draft</strong>
                <small>
                  to {nuclear.to} · {nuclear.channel} · never actually sent
                </small>
              </div>
            </div>
            <p>{nuclear.message}</p>
          </div>
        )}
      </div>
    </section>
  );
}
