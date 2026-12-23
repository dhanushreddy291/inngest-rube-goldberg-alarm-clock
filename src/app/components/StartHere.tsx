"use client";

import { Icon } from "./Icon";
import type { SessionStatus } from "@/lib/types";

interface StartHereProps {
  status: SessionStatus;
  viewingHistory: boolean;
  onOpenTour: () => void;
  onOpenChecklist: () => void;
}

type StepState = "todo" | "active" | "done" | "failed";

const STEPS = [
  {
    title: "Press the big SNOOZE",
    sub: "Mash it 4× fast to see debounce work.",
  },
  {
    title: "Watch the machine go",
    sub: "12 Inngest primitives wake the apartment below.",
  },
  {
    title: "Prove you're awake",
    sub: "Solve the math in 20s — or get the Nuclear Option.",
  },
] as const;

function stepStates(status: SessionStatus): [StepState, StepState, StepState] {
  if (status === "idle") return ["active", "todo", "todo"];
  if (status === "mercy" || status === "running") return ["done", "active", "todo"];
  if (status === "waiting_proof") return ["done", "done", "active"];
  if (status === "awake") return ["done", "done", "done"];
  if (status === "nuclear") return ["done", "done", "failed"];
  if (status === "cancelled") return ["done", "done", "todo"];
  return ["todo", "todo", "todo"];
}

function coachFor(status: SessionStatus, viewingHistory: boolean): string {
  if (viewingHistory) {
    return "You're looking at an old run. Hit “Back to live” up top — or press SNOOZE to start a fresh one.";
  }
  switch (status) {
    case "idle":
      return "Press SNOOZE below. The run takes ~25s, and every primitive logs live evidence you can click.";
    case "mercy":
    case "running":
      return "Watch the apartment and the machine light up. Click any box in the machine to see the Inngest primitive behind it.";
    case "waiting_proof":
      return "Prove you're awake: solve the math in the yellow panel at the bottom of the screen before the 20s timer runs out. The numbers are generated fresh for every run.";
    case "awake":
      return "You're awake! The sleeper walked to the computer. Click any box in the machine to inspect it — or press SNOOZE AGAIN to run it back.";
    case "nuclear":
      return "You overslept. Read the Nuclear Option Slack draft, then press SNOOZE AGAIN to retry.";
    case "cancelled":
      return "Cancelled cleanly with cancelOn. Press SNOOZE to run the whole contraption again.";
  }
}

export function StartHere({
  status,
  viewingHistory,
  onOpenTour,
  onOpenChecklist,
}: StartHereProps) {
  const states = stepStates(status);
  const coach = coachFor(status, viewingHistory);
  const isFreshStart = status === "idle" && !viewingHistory;

  return (
    <section
      className={`start-here ${isFreshStart ? "is-fresh" : ""}`}
      aria-label="What to do"
    >
      <div className="start-here-top">
        <div className="start-here-title">
          <span className="start-here-badge">START HERE</span>
          <span className="start-here-q">What do I do?</span>
        </div>
        <div className="start-here-actions">
          <button type="button" className="start-here-tour" onClick={onOpenChecklist}>
            <Icon name="check" size={13} strokeWidth={2.8} />
            Primitive checklist
          </button>
          <button type="button" className="start-here-tour" onClick={onOpenTour}>
            <Icon name="compass" size={13} />
            60-sec tour
          </button>
        </div>
      </div>

      <ol className="start-steps">
        {STEPS.map((step, i) => {
          const state = states[i];
          return (
            <li key={step.title} className={`start-step is-${state}`}>
              <span className="start-step-num" aria-hidden="true">
                {state === "done" ? (
                  <Icon name="check" size={13} strokeWidth={2.8} />
                ) : state === "failed" ? (
                  <Icon name="x" size={13} strokeWidth={2.8} />
                ) : (
                  i + 1
                )}
              </span>
              <span className="start-step-copy">
                <strong>{step.title}</strong>
                <small>{step.sub}</small>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="start-now" role="status" aria-live="polite">
        <span className="start-now-tag">NOW</span>
        <span>{coach}</span>
      </div>
    </section>
  );
}
