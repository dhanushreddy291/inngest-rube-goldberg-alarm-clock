"use client";

import { Icon } from "./Icon";
import { PERSONA_ORDER, PERSONAS, SCRIPTS } from "@/lib/personas";
import { formatDuration } from "@/lib/runModel";
import type {
  LeaderboardRow,
  PersonaId,
  Scenario,
  SessionStatus,
  TimelineEvent,
} from "@/lib/types";

interface ExperimentPanelProps {
  leaderboard: LeaderboardRow[];
  currentPersona: PersonaId | null;
  scenario: Scenario;
  status: SessionStatus;
  timeline: TimelineEvent[];
}

export function ExperimentPanel({
  leaderboard,
  currentPersona,
  scenario,
  status,
  timeline,
}: ExperimentPanelProps) {
  const evalEvent = [...timeline].reverse().find((e) => e.primitive_day === 12 && e.step_key === "eval");
  const proofEvent = [...timeline].reverse().find((e) => e.primitive_day === 4 && e.step_key === "proof");
  const evalMeta = (evalEvent?.meta ?? {}) as Record<string, unknown>;
  const proofMeta = (proofEvent?.meta ?? {}) as Record<string, unknown>;
  const score = typeof evalMeta.score === "number" ? evalMeta.score : null;
  const variantScores = (evalMeta.variantScores ?? null) as Record<string, number> | null;
  const wakeTimeMs = typeof proofMeta.wakeTimeMs === "number" ? proofMeta.wakeTimeMs : null;
  const seededTotal = leaderboard.reduce((sum, row) => sum + (row.seededAttempts ?? 0), 0);

  return (
    <section className="panel experiment-panel" aria-label="Agent evals experiment">
      <div className="panel-head">
        <div>
          <div className="panel-kicker">Agent Evals · group.experiment(&quot;butler-persona&quot;)</div>
          <h2 className="panel-title">Which butler wakes you best?</h2>
        </div>
        <div className="panel-meta">
          <span>wake-up rate · demo baseline + live runs</span>
        </div>
      </div>

      <div className="experiment-bars">
        {PERSONA_ORDER.map((pid) => {
          const def = PERSONAS[pid];
          const row = leaderboard.find((r) => r.persona === pid);
          const attempts = row?.attempts ?? 0;
          const wakeups = row?.wakeups ?? 0;
          const seededAttempts = row?.seededAttempts ?? 0;
          const seededWakeups = row?.seededWakeups ?? 0;
          const liveAttempts = Math.max(0, attempts - seededAttempts);
          const liveWakeups = Math.max(0, wakeups - seededWakeups);
          const rate = attempts > 0 ? wakeups / attempts : 0;
          const active = currentPersona === pid;
          return (
            <div key={pid} className={`exp-row ${active ? "is-active" : ""}`}>
              <div className="exp-persona">
                <span className="exp-emoji">{def.emoji}</span>
                <div>
                  <strong>
                    {def.name}
                    {active && <span className="exp-this-run">this run</span>}
                  </strong>
                  <small>{def.tagline}</small>
                </div>
              </div>
              <div className="exp-bar-track">
                <div
                  className="exp-bar-fill"
                  style={{ width: `${Math.round(rate * 100)}%`, background: def.color }}
                />
              </div>
              <div className="exp-rate">
                <strong>{Math.round(rate * 100)}%</strong>
                <small>
                  {wakeups}/{attempts} woke
                </small>
              </div>
              <div className="exp-row-split">
                {liveAttempts > 0 ? (
                  <>
                    <span className="exp-live-pill">live {liveWakeups}/{liveAttempts}</span>
                    <span>demo baseline {seededWakeups}/{seededAttempts}</span>
                  </>
                ) : (
                  <span>demo baseline {seededWakeups}/{seededAttempts} · no live runs yet</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {evalEvent ? (
        <div className="exp-run-card">
          <div className="exp-run-head">
            <Icon name="flask" size={14} />
            <strong>This run</strong>
            {currentPersona && <span className="tag tag-muted">{PERSONAS[currentPersona].name} variant selected</span>}
          </div>
          <div className="exp-run-stats">
            <div>
              <span>Roast score</span>
              <strong>{score !== null ? `${score}/100` : "pending"}</strong>
            </div>
            <div>
              <span>Outcome</span>
              <strong>
                {status === "awake"
                  ? "woke up ✓"
                  : status === "nuclear"
                    ? "still asleep"
                    : status === "cancelled"
                      ? "cancelled"
                      : "pending"}
              </strong>
            </div>
            <div>
              <span>Wake time</span>
              <strong>{wakeTimeMs !== null ? formatDuration(wakeTimeMs) : "—"}</strong>
            </div>
          </div>
          {variantScores && (
            <div className="exp-variants">
              {PERSONA_ORDER.map((pid) => (
                <span
                  key={pid}
                  className={`exp-variant ${pid === currentPersona ? "is-selected" : ""}`}
                >
                  {PERSONAS[pid].emoji} {PERSONAS[pid].name}: <b>{variantScores[pid]}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="exp-empty">
          Run the machine to watch <code>group.experiment()</code> assign a persona,{" "}
          <code>step.score()</code> grade the roast and{" "}
          <code>inngest.score.experiment()</code> attribute the wake-up outcome.
        </p>
      )}

      <details className="exp-scripts">
        <summary>Compare the 3 variant scripts</summary>
        <div className="exp-script-list">
          {PERSONA_ORDER.map((pid) => {
            const def = PERSONAS[pid];
            return (
              <div
                key={pid}
                className={`exp-script ${pid === currentPersona ? "is-selected" : ""}`}
              >
                <div className="exp-script-head">
                  <span>{def.emoji}</span>
                  <strong>{def.name}</strong>
                  {pid === currentPersona && <span className="exp-live-pill">selected this run</span>}
                </div>
                <p>“{SCRIPTS[pid][scenario]}”</p>
              </div>
            );
          })}
        </div>
      </details>

      <p className="exp-footnote">
        <Icon name="flask" size={12} />
        <span>
          {seededTotal > 0
            ? `Leaderboard = ${seededTotal} seeded demo runs + live visitor runs. `
            : "Leaderboard = live visitor runs. "}
          Scores use <code>step.score()</code>; outcomes use{" "}
          <code>inngest.score.experiment()</code>. Inngest Cloud shows the full
          Experiments/Scores view; the local dev server doesn&apos;t render it yet.
        </span>
      </p>
    </section>
  );
}
