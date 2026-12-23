"use client";

import { Icon } from "./Icon";
import { SCENARIO_ORDER, SCENARIOS } from "@/lib/scenario";
import type { SabotageFlags, Scenario, SessionStatus } from "@/lib/types";

export interface CountdownInfo {
  label: string;
  ms: number;
  total: number;
}

interface ControlDeckProps {
  scenario: Scenario;
  sabotage: SabotageFlags;
  status: SessionStatus;
  liveActive: boolean;
  locked: boolean;
  snoozeDisabled: boolean;
  ready: boolean;
  tapCount: number;
  countdown: CountdownInfo | null;
  onScenario: (s: Scenario) => void;
  onSabotage: (key: keyof SabotageFlags, value: boolean) => void;
  onSnooze: () => void;
  onImUp: () => void;
}

const SABOTAGE_META: {
  key: keyof SabotageFlags;
  code: string;
  label: string;
  short: string;
  desc: string;
}[] = [
  {
    key: "flakyWifi",
    code: "WIFI",
    label: "Flaky Espresso Wi-Fi",
    short: "Flaky Wi-Fi",
    desc: "Transient errors on attempts 1–2, then succeeds on attempt 3",
  },
  {
    key: "emptyTank",
    code: "TANK",
    label: "Empty Water Tank",
    short: "Empty Tank",
    desc: "NonRetriableError → instant pivot to backup iced latte",
  },
  {
    key: "coldBoiler",
    code: "BOIL",
    label: "Cold Boiler",
    short: "Cold Boiler",
    desc: 'RetryAfterError("4s") → retries after a timed pause',
  },
];

export function ControlDeck({
  scenario,
  sabotage,
  status,
  liveActive,
  locked,
  snoozeDisabled,
  ready,
  tapCount,
  countdown,
  onScenario,
  onSabotage,
  onSnooze,
  onImUp,
}: ControlDeckProps) {
  const active = status === "mercy" || status === "running" || status === "waiting_proof";
  const isStart = ready && status === "idle";
  const activeSabotage = SABOTAGE_META.filter((item) => sabotage[item.key]);

  let buttonTitle = "SNOOZE";
  let buttonSub = "Press to start. Tap again during the 3s quiet window to feed the debounce buffer.";
  if (status === "waiting_proof") {
    buttonTitle = "PROOF PENDING";
    buttonSub = "Solve the math check in the dock below to wake up";
  } else if (active && countdown?.label.startsWith("Debounce")) {
    buttonTitle = "KEEP TAPPING";
    buttonSub = "Debounce buffer open — tap again or wait 3s for the protocol to fire";
  } else if (active && countdown?.label.startsWith("Mercy")) {
    buttonTitle = "MERCY WINDOW";
    buttonSub = "Butler waits 6s — cancel below if you're actually up";
  } else if (active) {
    buttonTitle = "PROTOCOL ACTIVE";
    buttonSub = "The butler is running — watch the machine below";
  } else if (status === "awake") {
    buttonTitle = "SNOOZE AGAIN";
    buttonSub = "You're awake! But the machine demands a second demonstration.";
  } else if (status === "nuclear") {
    buttonTitle = "SNOOZE AGAIN";
    buttonSub = "The Slack draft is still warm. Try again.";
  } else if (status === "cancelled") {
    buttonTitle = "SNOOZE";
    buttonSub = "You cancelled last time. The machine is ready when you are.";
  }
  if (!ready) {
    buttonTitle = "WARMING UP";
    buttonSub = "Creating your anonymous session…";
  }

  return (
    <section className="control-deck" aria-label="Machine controls">
      <div className="deck-ignition">
        <div className="deck-label">
          <span className="deck-label-index">A</span> Your alarm clock
          <span className="deck-label-hint">this is the only button that matters</span>
        </div>
        <div className="snooze-row">
          <button
            type="button"
            className={`snooze-button ${active ? "is-active" : ""} ${
              status === "waiting_proof" ? "is-waiting" : ""
            } ${isStart ? "is-start" : ""}`}
            onClick={onSnooze}
            disabled={!ready || snoozeDisabled}
            aria-label={`SNOOZE — ${buttonSub}`}
          >
            {isStart && (
              <span className="snooze-start-tag" aria-hidden="true">
                START HERE · PRESS ME
              </span>
            )}
            <span className="snooze-icon" aria-hidden="true">
              <Icon name={active ? "hourglass" : "bell"} size={28} strokeWidth={1.9} />
            </span>
            <span className="snooze-copy">
              <strong>{buttonTitle}</strong>
              <small>{buttonSub}</small>
            </span>
            <span className="snooze-key" aria-hidden="true">
              TAP
            </span>
          </button>
          <button
            type="button"
            className="imup-button"
            onClick={onImUp}
            disabled={!ready || !liveActive}
            title="Emit butler/protocol.cancelled — cancelOn stops the orchestrator"
          >
            <Icon name="power" size={15} />
            <span>I&apos;m up — cancel run</span>
          </button>
        </div>

        <div className="ignition-readout">
          <div className="tap-meter">
            <span className="tap-meter-label">Tap burst</span>
            <span className="tap-pips" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <i key={i} className={i < Math.min(tapCount, 4) ? "on" : ""} />
              ))}
              {tapCount > 4 && <b>+{tapCount - 4}</b>}
            </span>
            <span className="tap-meter-note">
              {tapCount > 0
                ? `${tapCount} tap${tapCount === 1 ? "" : "s"} → 1 protocol run`
                : "4 taps become 1 event via debounce"}
            </span>
          </div>
          {countdown && (
            <div className="deck-countdown">
              <div className="deck-countdown-head">
                <span>{countdown.label}</span>
                <span className="mono">{(Math.max(0, countdown.ms) / 1000).toFixed(1)}s</span>
              </div>
              <div className="deck-countdown-track">
                <div
                  className="deck-countdown-fill"
                  style={{
                    width: `${Math.max(0, Math.min(100, (countdown.ms / countdown.total) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <details className="deck-optional">
        <summary className="deck-optional-summary">
          <span className="deck-optional-caret" aria-hidden="true" />
          <span className="deck-optional-copy">
            <strong>Optional chaos</strong>
            <small>
              Empty Tank is on by default to demo Fail Fast. Toggle it off for hot espresso.
            </small>
          </span>
          <span className="deck-optional-chips">
            <span className="opt-chip">{SCENARIOS[scenario].label}</span>
            {activeSabotage.length > 0 ? (
              activeSabotage.map((item) => (
                <span key={item.key} className="opt-chip opt-chip-danger">
                  {item.short} on
                </span>
              ))
            ) : (
              <span className="opt-chip">no sabotage</span>
            )}
          </span>
        </summary>

        <div className="deck-config">
          <div className="deck-block">
            <div className="deck-label">
              <span className="deck-label-index">B</span> Pick your morning
              <span className="deck-label-hint">changes the priority queue</span>
            </div>
            <div className="preset-grid">
              {SCENARIO_ORDER.map((id) => {
                const s = SCENARIOS[id];
                const isActive = scenario === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`preset-card ${isActive ? "is-active" : ""}`}
                    onClick={() => onScenario(id)}
                    disabled={locked || !ready}
                    aria-pressed={isActive}
                  >
                    <strong>{s.label}</strong>
                    <small>
                      {id === "boss_meeting"
                        ? "Critical alert · priority 120"
                        : "No critical tasks · priority 0"}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="deck-block">
            <div className="deck-label">
              <span className="deck-label-index">C</span> Sabotage the espresso machine
              <span className="deck-label-hint">
                {locked ? "locked while running" : "applies to next press"}
              </span>
            </div>
            <div className="sabotage-grid">
              {SABOTAGE_META.map((item) => {
                const on = sabotage[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    className={`sabotage-switch ${on ? "is-on" : ""}`}
                    onClick={() => onSabotage(item.key, !on)}
                    disabled={locked || !ready}
                  >
                    <span className="sabotage-track" aria-hidden="true">
                      <span className="sabotage-thumb" />
                    </span>
                    <span className="sabotage-copy">
                      <strong>
                        <span className="sabotage-code">{item.code}</span>
                        {item.label}
                      </strong>
                      <small>{item.desc}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}
