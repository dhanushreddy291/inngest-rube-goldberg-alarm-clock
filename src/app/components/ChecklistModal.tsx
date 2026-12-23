"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import { PRIMITIVES } from "@/lib/primitives";

interface ChecklistModalProps {
  open: boolean;
  onClose: () => void;
  onSelectDay: (day: number) => void;
}

const VERIFY: Record<number, string> = {
  1: 'Click Durable Steps → step.run("plan-context") saves calendar + weather; the evidence log shows the memoized checkpoint.',
  2: "Empty Tank is ON by default → Invoke throws NonRetriableError → Fail Fast recovers with an iced latte. Toggle Cold Boiler or Flaky Wi-Fi for RetryAfterError.",
  3: "Click Invoke → step.invoke() calls smart-espresso-maker with its own retries: 10. Open the Inngest trace to see the child run.",
  4: "When the proof dock appears, solve the math (fresh random numbers each run) within 20s → awake; let it expire → Nuclear Option Slack draft.",
  5: "After the 3s debounce, the butler starts a 6s mercy sleep. Hit “I'm up — cancel run” → cancelOn stops the run and archives it as cancelled.",
  6: "Click Concurrency Keys → concurrency key sessionId limit 1 keeps one butler run per visitor; the guardrail event lands in the stream.",
  7: "Watch the 5 department lanes: only 2 start per 2s per session; the rest stay queued, then get admitted — never dropped.",
  8: "Mash SNOOZE 4× fast → the tap meter counts 4 taps, then one butler/protocol.start fires after 3s of quiet.",
  9: "Click Fan-Out → one step.sendEvent() dispatches 5 independent department/task.requested events.",
  10: "On the Boss 08:30 morning, Boss Meeting Alert enters last at priority 120 and jumps ahead of queued routine tasks — see lane start order.",
  11: "5 department reports become 1 Morning Briefing card; the Batching station logs count: 5, maxSize: 5.",
  12: "Open the Experiment panel + Inngest trace: persona-eval-* steps, score-roast-* scores, and inngest.score.experiment() attributing woke-up / wake-time-ms.",
};

export function ChecklistModal({ open, onClose, onSelectDay }: ChecklistModalProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const sorted = PRIMITIVES;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="tour-modal checklist-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checklist-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tour-top">
          <div className="tour-icon">
            <Icon name="check" size={22} />
          </div>
          <button
            type="button"
            className="tour-close"
            onClick={onClose}
            aria-label="Close checklist"
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="tour-kicker">Primitive checklist · 12 Inngest primitives</div>
        <h2 id="checklist-title" className="tour-title">
          Verify all twelve primitives in two minutes.
        </h2>
        <p className="tour-body">
          Each row maps to an Inngest primitive and shows how to verify it. Click{" "}
          <strong>Inspect</strong> to open that station&apos;s config, source and execution log.
        </p>

        <ol className="checklist-rows">
          {sorted.map((def) => (
            <li key={def.day} className="checklist-row">
              <div className="checklist-copy">
                <strong>
                  {def.name}
                  <span className="checklist-stage">{def.stage}</span>
                </strong>
                <p>{VERIFY[def.day] ?? def.what}</p>
              </div>
              <button
                type="button"
                className="checklist-inspect"
                onClick={() => {
                  onClose();
                  onSelectDay(def.day);
                }}
              >
                Inspect
                <Icon name="arrow-right" size={12} />
              </button>
            </li>
          ))}
        </ol>

        <div className="tour-actions">
          <span className="checklist-foot">Verify in any order</span>
          <button
            type="button"
            className="tour-btn tour-btn-primary"
            onClick={() => {
              onClose();
              requestAnimationFrame(() => {
                document.getElementById("machine")?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              });
            }}
          >
            Back to the machine
          </button>
        </div>
      </div>
    </div>
  );
}
