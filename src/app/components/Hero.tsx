"use client";

import { Icon } from "./Icon";
import type { SessionStatus } from "@/lib/types";

interface HeroProps {
  status: SessionStatus;
  scenarioLabel: string;
  priorityNote: string;
  viewingHistory: boolean;
}

function stampFor(status: SessionStatus, viewingHistory: boolean): { label: string; tone: string } {
  if (viewingHistory) return { label: "OLD RUN", tone: "muted" };
  if (status === "awake") return { label: "AWAKE!", tone: "ok" };
  if (status === "nuclear") return { label: "STILL ASLEEP", tone: "danger" };
  if (status === "cancelled") return { label: "CANCELLED", tone: "muted" };
  if (status === "idle") return { label: "SLEEPER ASLEEP", tone: "idle" };
  return { label: "WAKING UP…", tone: "active" };
}

export function Hero({ status, scenarioLabel, priorityNote, viewingHistory }: HeroProps) {
  const stamp = stampFor(status, viewingHistory);
  return (
    <section className="hero">
      <div className="eyebrow">
        <span className="eyebrow-badge">12 Days of [Weird] Workflows</span>
        <span className="eyebrow-text">a Rube Goldberg alarm clock</span>
      </div>

      <h1 className="hero-title">
        Wake one human.
        <br />
        <span className="hero-title-accent">Use twelve primitives.</span>
      </h1>

      <p className="hero-sub">
        You&apos;re the sleeper. Hit the big red <strong>SNOOZE</strong> button and{" "}
        <strong>5 Inngest functions</strong> will open the blinds, brew espresso, fan out five
        chores and demand you solve a <strong>surprise math problem</strong> in 20 seconds to
        prove you&apos;re actually up. <em>All 12 primitives. Naturally.</em>
      </p>

      <div className="hero-facts" aria-label="Machine facts">
        <div className="hero-fact">
          <span className="hero-fact-num">1</span>
          <span className="hero-fact-label">bed</span>
        </div>
        <div className="hero-fact">
          <span className="hero-fact-num">5</span>
          <span className="hero-fact-label">functions</span>
        </div>
        <div className="hero-fact">
          <span className="hero-fact-num">12</span>
          <span className="hero-fact-label">primitives</span>
        </div>
        <div className="hero-fact">
          <span className="hero-fact-num">0</span>
          <span className="hero-fact-label">good reasons</span>
        </div>
        <span className={`hero-stamp tone-${stamp.tone}`}>{stamp.label}</span>
      </div>

      <div className="hero-ticket">
        <span className="hero-ticket-tag">
          <Icon name="spark" size={12} /> Tonight&apos;s wake-up
        </span>
        <span>
          <strong>{scenarioLabel}</strong>
        </span>
        <span className="hero-ticket-sep">·</span>
        <span>
          priority <strong>{priorityNote}</strong>
        </span>
      </div>
    </section>
  );
}
