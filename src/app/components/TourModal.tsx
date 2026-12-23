"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

interface TourModalProps {
  open: boolean;
  onClose: () => void;
}

interface TourStep {
  kicker: string;
  title: string;
  body: string;
  bullets: string[];
  icon: IconName;
}

const STEPS: TourStep[] = [
  {
    kicker: "01 / THE ABSURDLY SIMPLE JOB",
    title: "Get one human out of bed.",
    body: "That is the whole product. Just a person, a bed, and a 07:00 alarm.",
    bullets: [
      "The work order fits in five words: leave the bed.",
      "The implementation is five durable Inngest functions."
    ],
    icon: "bell",
  },
  {
    kicker: "02 / THE MACHINE",
    title: "Twelve stations. One chain reaction.",
    body: "The schematic below is a live dependency map of the workflow. Every node is an Inngest primitive wired to a function.",
    bullets: [
      "Wires pulse when events flow between functions.",
      "Nodes change state as the run progresses.",
      "Click any station to read what it does, why it exists, its config and its evidence log.",
    ],
    icon: "split",
  },
  {
    kicker: "03 / YOUR MOVE",
    title: "Mash the big red SNOOZE.",
    body: "Hit the big red SNOOZE button repeatedly. Open “Optional chaos” first if you want to change the morning or sabotage the espresso machine. Sound turns on with your first tap.",
    bullets: [
      "Debounce collapses your tap storm into one protocol start.",
      "Sleep & Cancel opens a 6-second mercy window — hit “I'm up” to cancel.",
      "Concurrency Keys guarantee one butler run per session.",
      "Empty Tank is ON by default to prove Fail Fast — toggle it off in Optional chaos for hot espresso.",
    ],
    icon: "play",
  },
  {
    kicker: "04 / WATCH IT RUN",
    title: "Follow the chain reaction.",
    body: "The butler checkpoints context, runs a persona experiment, invokes a flaky espresso microservice, fans out five department tasks, throttles them to 2 per 2s and lets priority 120 jump the queue.",
    bullets: [
      "Durable steps, Agent Evals, Invoke + Fail Fast: watch retries or the iced-latte pivot.",
      "Fan-Out → Throttling → Priority → Batching: 5 reports become 1 briefing.",
      "Wait for Event pauses the orchestrator for your proof of life.",
    ],
    icon: "gauge",
  },
  {
    kicker: "05 / PROVE YOU'RE AWAKE",
    title: "Solve the surprise math problem within 20 seconds.",
    body: "A dock appears with a countdown and two freshly generated numbers. Submitting the right answer emits butler/proof.submitted; letting it expire drafts the Nuclear Option Slack apology.",
    bullets: [
      "The workflow is paused on step.waitForEvent() while you think.",
      "The batching branch keeps running in parallel and builds the Morning Briefing.",
      "Your answer and wake time are attributed to the chosen persona variant.",
    ],
    icon: "inbox",
  },
  {
    kicker: "06 / INSPECT EVERYTHING",
    title: "Every step leaves evidence.",
    body: "Explore the event stream, click stations, replay archived runs and compare persona wake-up rates.",
    bullets: [
      "Event stream: every timeline event with status and offset.",
      "Run archive: previous waves are preserved — click one to inspect it.",
      "Persona experiment: live wake-up rates and this run's eval scores.",
      "Short version: open the primitive checklist from Start Here.",
    ],
    icon: "eye",
  },
];

export function TourModal({ open, onClose }: TourModalProps) {
  const [step, setStep] = useState(0);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setStep(0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="tour-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tour-top">
          <div className="tour-icon">
            <Icon name={current.icon} size={22} />
          </div>
          <button type="button" className="tour-close" onClick={onClose} aria-label="Close tour">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="tour-kicker">{current.kicker}</div>
        <h2 id="tour-title" className="tour-title">
          {current.title}
        </h2>
        <p className="tour-body">{current.body}</p>
        <ul className="tour-bullets">
          {current.bullets.map((b) => (
            <li key={b}>
              <span className="tour-bullet-dot" />
              {b}
            </li>
          ))}
        </ul>

        <div className="tour-progress" aria-hidden="true">
          {STEPS.map((s, i) => (
            <button
              key={s.kicker}
              type="button"
              className={`tour-pip ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}
              onClick={() => setStep(i)}
              tabIndex={-1}
            />
          ))}
        </div>

        <div className="tour-actions">
          <button type="button" className="tour-btn" onClick={onClose}>
            Skip
          </button>
          <div className="tour-actions-right">
            {step > 0 && (
              <button type="button" className="tour-btn" onClick={() => setStep((s) => s - 1)}>
                Back
              </button>
            )}
            {isLast ? (
              <button type="button" className="tour-btn tour-btn-primary" onClick={onClose}>
                Start exploring
                <Icon name="arrow-right" size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="tour-btn tour-btn-primary"
                onClick={() => setStep((s) => s + 1)}
              >
                Next
                <Icon name="arrow-right" size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
