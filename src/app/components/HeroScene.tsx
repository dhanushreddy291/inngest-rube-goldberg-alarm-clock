"use client";

import { ApartmentScene } from "./ApartmentScene";
import { Icon } from "./Icon";
import type { DeviceStates, Scenario, SessionStatus } from "@/lib/types";

interface HeroSceneProps {
  devices: DeviceStates;
  status: SessionStatus;
  scenario: Scenario;
  proofQuestion?: { a: number; b: number } | null;
}

function outcomeFor(status: SessionStatus, scenario: Scenario): {
  title: string;
  tone: string;
  sub: string;
} {
  if (status === "mercy" || status === "running") {
    return {
      title: "Waking up…",
      tone: "active",
      sub: "The apartment is waking up around a groggy sleeper.",
    };
  }
  if (status === "waiting_proof") {
    return {
      title: "Prove you're awake",
      tone: "danger",
      sub: "The sleeper is sitting up with a phone — solve the math check in the yellow dock below.",
    };
  }
  if (status === "awake") {
    return {
      title: "Awake · at the computer",
      tone: "ok",
      sub: "Proof accepted. The sleeper got up, walked across the room and is now at the desk.",
    };
  }
  if (status === "nuclear") {
    return {
      title: "Still in bed",
      tone: "danger",
      sub: `No proof arrived in 20s, so the butler drafted a Slack apology to ${
        scenario === "boss_meeting" ? "your boss" : "the brunch group"
      }.`,
    };
  }
  if (status === "cancelled") {
    return {
      title: "Up on their own",
      tone: "muted",
      sub: "cancelOn stopped the run cleanly.",
    };
  }
  return {
    title: "Sleeper asleep",
    tone: "idle",
    sub: "Snoring peacefully. Press SNOOZE and watch what happens.",
  };
}

export function HeroScene({ devices, status, scenario, proofQuestion }: HeroSceneProps) {
  const outcome = outcomeFor(status, scenario);
  const rows: { label: string; value: string; done: boolean }[] = [
    { label: "Blinds", value: devices.blinds.value, done: devices.blinds.value !== "Closed" },
    { label: "Lights", value: devices.lights.value, done: devices.lights.value !== "Off" },
    {
      label: "Thermostat",
      value: devices.thermostat.value,
      done: devices.thermostat.value !== "18.0°C",
    },
    {
      label: "Coffee",
      value: devices.coffee.status === "idle" ? "not brewing" : devices.coffee.label,
      done: devices.coffee.status !== "idle",
    },
    {
      label: "Briefing",
      value: devices.briefing ? "5 reports → 1" : "waiting",
      done: Boolean(devices.briefing),
    },
    {
      label: "Calendar",
      value: devices.calendarAlert.value,
      done: devices.calendarAlert.value !== "—",
    },
  ];

  return (
    <aside className="hero-scene" id="output-bay" aria-label="The apartment">
      <div className="scene-card">
        <div className="scene-card-head">
          <div>
            <div className="panel-kicker">Live cutaway</div>
            <h2 className="scene-card-title">The apartment</h2>
          </div>
          <span className={`status-chip tone-${outcome.tone}`}>
            <i className="led" />
            {outcome.title}
          </span>
        </div>
        <div className="scene-shell">
          <ApartmentScene
            devices={devices}
            status={status}
            scenario={scenario}
            proofQuestion={proofQuestion}
          />
        </div>
        <p className="payload-caption">
          <Icon name="eye" size={13} />
          <span className="payload-outcome-sub">{outcome.sub}</span>
        </p>
      </div>

      <div className="readout-card">
        <div className="readout-head">
          <span className="readout-kicker">Live readout</span>
        </div>
        <div className="readout-grid">
          {rows.map((row) => (
            <div key={row.label} className={`readout-item ${row.done ? "is-done" : ""}`}>
              <span className="readout-label">
                <i className="led" />
                {row.label}
              </span>
              <span className="readout-value">{row.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mission-note">
        <span className="mission-note-tag">The whole job</span>
        <p className="mission-note-big">Leave the bed.</p>
        <p className="mission-note-sub">
          Everything else — five functions, twelve primitives, one espresso machine with anger
          issues — is just how we do it. Scroll down to watch the contraption fire.
        </p>
      </div>
    </aside>
  );
}
