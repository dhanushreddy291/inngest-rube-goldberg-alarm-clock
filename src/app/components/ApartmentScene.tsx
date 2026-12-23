"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ScenePerson, type ScenePose } from "./ScenePerson";
import type { DeviceStates, Scenario, SessionStatus } from "@/lib/types";

interface ApartmentSceneProps {
  devices: DeviceStates;
  status: SessionStatus;
  scenario: Scenario;
  proofQuestion?: { a: number; b: number } | null;
}

const STARS = [
  { left: "12%", top: "16%", delay: "0s" },
  { left: "28%", top: "30%", delay: "0.6s" },
  { left: "44%", top: "12%", delay: "1.1s" },
  { left: "62%", top: "34%", delay: "0.3s" },
  { left: "76%", top: "18%", delay: "0.9s" },
  { left: "88%", top: "40%", delay: "1.5s" },
];

const STRING_LIGHTS = 14;
const BRIEFING_LABELS = ["Curtains", "Lights", "Thermostat", "Commute", "Calendar"];
const WALK_MS = 1550;

function inBedFor(status: SessionStatus): boolean {
  return status === "idle" || status === "mercy" || status === "nuclear";
}

function targetPoseFor(status: SessionStatus): ScenePose {
  if (status === "awake") return "desk";
  if (inBedFor(status)) return "sleep";
  return "sit";
}

/**
 * Animated smart-apartment cutaway. Every visual is driven by the same
 * Postgres-polled state as the department cards — no extra backend calls.
 */
export function ApartmentScene({ devices, status, scenario, proofQuestion }: ApartmentSceneProps) {
  const blindsOpen = devices.blinds.value !== "Closed";
  const lightsOn = devices.lights.value !== "Off";
  const warm = devices.thermostat.value !== "18.0°C";
  const coffee = devices.coffee.status;
  const coffeeReady = coffee !== "idle";
  const calendarDone = devices.calendarAlert.value !== "—";
  const calendarCritical = calendarDone && devices.calendarAlert.tone === "warn";
  const calendarClear = calendarDone && !calendarCritical;
  const briefing = devices.briefing;

  // The sleeper stays in bed until the alarm has done its job. When proof is
  // accepted they get up, walk across the room and sit down at the computer.
  const inBed = inBedFor(status);
  const ringing = status === "mercy" || status === "running";

  const [pose, setPose] = useState<ScenePose>(() => targetPoseFor(status));
  const prevStatusRef = useRef<SessionStatus>(status);

  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;

    if (status === "awake") {
      const wasUp = prev === "running" || prev === "waiting_proof" || prev === "cancelled";
      if (wasUp) {
        setPose("walk");
        const t = setTimeout(() => setPose("desk"), WALK_MS);
        return () => clearTimeout(t);
      }
      setPose("desk");
      return;
    }

    setPose(targetPoseFor(status));
  }, [status]);

  const sceneClass = [
    "scene",
    `status-${status}`,
    lightsOn ? "lights-on" : "",
    blindsOpen ? "blinds-open" : "",
    status === "awake" ? "sky-day" : "",
    status === "nuclear" ? "scene-alert" : "",
    pose === "sleep" ? "person-in-bed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const proofText = proofQuestion ? `${proofQuestion.a} + ${proofQuestion.b} = ?` : "math check = ?";
  let bubble: { className: string; text: string } | null = null;
  if (pose === "sit" && status === "waiting_proof") {
    bubble = { className: "bubble-sit", text: proofText };
  } else if (pose === "sit" && status === "running") {
    bubble = { className: "bubble-sit", text: "ugh… coffee?" };
  } else if (pose === "sit" && status === "cancelled") {
    bubble = { className: "bubble-sit", text: "I'm up!" };
  } else if (pose === "desk") {
    bubble = { className: "bubble-desk", text: "☕ finally awake" };
  }

  // ── Ops Desk monitor content ────────────────────────────────────────────
  let screen: ReactNode;
  if (status === "nuclear") {
    screen = (
      <>
        <div className="mon-line mon-title danger">SLACK DRAFT</div>
        <div className="mon-line">
          to: {devices.nuclear?.to ?? (scenario === "boss_meeting" ? "Boss" : "Brunch Group")}
        </div>
        <div className="mon-line dim">not sent (yet)</div>
      </>
    );
  } else if (status === "waiting_proof") {
    screen = (
      <>
        <div className="mon-line mon-title danger">PROOF OF LIFE</div>
        <div className="mon-line">{proofText}</div>
        <div className="mon-line dim">answer in 20s</div>
      </>
    );
  } else if (briefing) {
    screen = (
      <>
        <div className="mon-line mon-title good">BRIEFING · 5 → 1</div>
        {BRIEFING_LABELS.map((label) => (
          <div className="mon-line" key={label}>
            ✓ {label}
          </div>
        ))}
      </>
    );
  } else if (calendarCritical) {
    screen = (
      <>
        <div className="mon-line mon-title danger">⚠ 08:30 BOSS</div>
        <div className="mon-line">Presentation</div>
        <div className="mon-line dim">slides: not opened</div>
      </>
    );
  } else if (status === "mercy" || status === "running") {
    screen = (
      <>
        <div className="mon-line mon-title">BUTLER OS</div>
        <div className="mon-line">
          protocol running<span className="mon-dots">…</span>
        </div>
        <div className="mon-line dim">12 primitives armed</div>
      </>
    );
  } else if (calendarClear) {
    screen = (
      <>
        <div className="mon-line mon-title good">FREE ALL DAY</div>
        <div className="mon-line dim">no meetings today</div>
      </>
    );
  } else {
    screen = (
      <>
        <div className="mon-line mon-title">07:00</div>
        <div className="mon-line dim">alarm armed</div>
        <div className="mon-line dim">butler standing by</div>
      </>
    );
  }

  return (
    <div
      className={sceneClass}
      role="img"
      aria-label="Animated smart apartment: a sleeper wakes up, walks to the ops desk and sits down at the computer"
    >
      {/* Room shell */}
      <div className="scene-ceiling" />
      <div className="scene-floor" />
      <div className="scene-string-lights">
        {Array.from({ length: STRING_LIGHTS }).map((_, i) => (
          <span
            key={i}
            style={{
              left: `${4 + i * (92 / (STRING_LIGHTS - 1))}%`,
              animationDelay: `${(i % 5) * 0.3}s`,
            }}
          />
        ))}
      </div>
      <div className="scene-sunbeam" />

      {/* Pendant lamps */}
      {[2.6, 50, 81].map((left) => (
        <div className="lamp" key={left} style={{ left: `${left}%` }}>
          <span className="lamp-cord" />
          <span className="lamp-shade" />
          <span className="lamp-bulb" />
          <span className="lamp-cone" />
        </div>
      ))}

      {/* ── BEDROOM ─────────────────────────────────────────────────────── */}
      <div className="zone-label" style={{ left: "3.5%" }}>
        Bedroom
      </div>

      <div className="window">
        <div className="sky">
          {STARS.map((s, i) => (
            <span
              key={i}
              className="star"
              style={{ left: s.left, top: s.top, animationDelay: s.delay }}
            />
          ))}
          <span className="moon" />
          <span className="sun" />
        </div>
        <div className="window-mullion" />
        <div className="blinds" />
        <div className="window-sill" />
      </div>

      <div className={`thermostat ${warm ? "warm" : ""}`}>
        <span className="thermostat-value">{devices.thermostat.value}</span>
        <span className="thermostat-label">{warm ? "heating" : "night"}</span>
        <div className="heat-waves">
          <i />
          <i />
          <i />
        </div>
      </div>

      <div className="bed">
        <div className="bed-headboard" />
        <div className="bed-frame" />
        <div className="bed-pillow" />
        <div className={`bed-mound ${inBed ? "sleeping" : "up"}`} />
        <div className="zzz">
          <span>z</span>
          <span>z</span>
          <span>z</span>
        </div>
      </div>

      <div className="nightstand">
        <div className="nightstand-drawer" />
        <div className={`room-alarm ${ringing ? "ringing" : ""} alarm-${status}`}>
          <span className="room-alarm-time">07:00</span>
          {ringing && (
            <>
              <i className="ring r1" />
              <i className="ring r2" />
            </>
          )}
        </div>
      </div>

      {/* ── KITCHEN ─────────────────────────────────────────────────────── */}
      <div className="zone-label" style={{ left: "39%" }}>
        Kitchen
      </div>

      <div className="kitchen-cabinets">
        <span />
        <span />
        <span />
      </div>
      <div className="kitchen-backsplash" />
      <div className="kitchen-base">
        <span />
        <span />
      </div>
      <div className="kitchen-counter" />

      <div className={`espresso coffee-${coffee}`}>
        <div className="steam">
          <i />
          <i />
          <i />
        </div>
        <div className="esp-body">
          <div className="esp-top" />
          <div className="esp-panel">
            <span className="esp-led" />
            <span className="esp-gauge" />
          </div>
          <div className="esp-group" />
          <div className="esp-drip" />
          <div className="esp-cup" />
        </div>
      </div>

      <div className={`latte ${coffee === "iced_latte" ? "show" : ""}`}>
        <span className="latte-straw" />
        <span className="latte-lid" />
        <span className="latte-body" />
        <span className="latte-label">iced latte</span>
      </div>

      {/* ── OPS DESK ────────────────────────────────────────────────────── */}
      <div className="zone-label" style={{ left: "66%" }}>
        Ops Desk
      </div>

      <div className={`calendar-board ${calendarCritical ? "critical" : ""} ${calendarClear ? "clear" : ""}`}>
        <div className="cal-head">{scenario === "boss_meeting" ? "MON" : "SUN"}</div>
        <div className="cal-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className={calendarCritical && i === 7 ? "hot" : ""} />
          ))}
        </div>
        <div className="cal-note">
          {calendarCritical ? "08:30 BOSS" : calendarClear ? "FREE" : "—"}
        </div>
      </div>

      <div className="desk-leg left" />
      <div className="desk-leg right" />
      <div className="desk-top" />

      <div className="monitor-wrap">
        <div className="monitor">
          <div className="monitor-screen">{screen}</div>
          <div className="monitor-glare" />
        </div>
        <div className="monitor-neck" />
        <div className="monitor-base" />
      </div>

      <div className="plant">
        <span className="leaf l1" />
        <span className="leaf l2" />
        <span className="leaf l3" />
        <span className="pot" />
      </div>

      {/* The animated sleeper + desk chair, keyboard and mug */}
      <ScenePerson pose={pose} status={status} coffeeReady={coffeeReady} />

      {bubble && (
        <div className={`scene-bubble ${bubble.className}`} aria-hidden="true">
          {bubble.text}
        </div>
      )}

      {/* Lighting + status overlays */}
      <div className="scene-glow" />
      <div className="scene-alert-overlay" />

      <div className="scene-live">
        <span className="scene-live-dot" />
        Live · Smart Apartment
      </div>
    </div>
  );
}
