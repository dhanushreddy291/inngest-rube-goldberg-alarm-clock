"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import { PROOF_TIMEOUT_MS, type NuclearDraft } from "@/lib/types";

interface ProofDockProps {
  question: { a: number; b: number } | null;
  remainingMs: number;
  input: string;
  onInput: (value: string) => void;
  onSubmit: () => void;
  error: boolean;
  submitting: boolean;
  accepted: boolean;
}

export function ProofDock({
  question,
  remainingMs,
  input,
  onInput,
  onSubmit,
  error,
  submitting,
  accepted,
}: ProofDockProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const seconds = Math.max(0, remainingMs / 1000);
  const expired = remainingMs <= 0;
  const pct = Math.max(0, Math.min(100, (remainingMs / PROOF_TIMEOUT_MS) * 100));
  const urgent = seconds <= 5;

  useEffect(() => {
    if (!accepted) inputRef.current?.focus();
  }, [accepted]);

  return (
    <div className="proof-dock-wrap" role="dialog" aria-label="Proof of life challenge">
      <div className={`proof-dock ${urgent ? "is-urgent" : ""} ${accepted ? "is-accepted" : ""}`}>
        <div className="proof-dock-head">
          <div className="proof-dock-title">
            <span className="proof-dock-kicker">
              <Icon name="hourglass" size={13} /> Wait for Event · Proof of life
            </span>
            <strong>Are you actually awake?</strong>
          </div>
          <div className="proof-dock-timer mono">
            {accepted ? "✓" : expired ? "0.0s" : `${seconds.toFixed(1)}s`}
          </div>
        </div>

        <div className="proof-track">
          <div
            className={`proof-fill ${urgent ? "is-urgent" : ""}`}
            style={{ width: `${accepted ? 100 : pct}%` }}
          />
        </div>

        {accepted ? (
          <div className="proof-accepted">
            <span className="proof-accepted-icon">
              <Icon name="check" size={18} />
            </span>
            <div>
              <strong>Proof accepted!</strong>
              <span>Logging your wake-up outcome…</span>
            </div>
          </div>
        ) : (
          <form
            className={`proof-form ${error ? "shake" : ""}`}
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <label className="proof-question" htmlFor="proof-answer">
              {question ? (
                <>
                  {question.a} <span>+</span> {question.b} <span>=</span> ?
                </>
              ) : (
                <>
                  … <span>+</span> … <span>=</span> ?
                </>
              )}
            </label>
            <div className="proof-input-row">
              <input
                id="proof-answer"
                ref={inputRef}
                className={`proof-input ${error ? "is-error" : ""}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="?"
                value={input}
                onChange={(e) => onInput(e.target.value)}
                aria-label="Answer to the math check"
                disabled={submitting || expired}
              />
              <button
                type="submit"
                className="proof-submit"
                disabled={submitting || expired || input.trim() === ""}
              >
                {submitting ? "Sending…" : "I'm awake"}
                <Icon name="arrow-right" size={15} />
              </button>
            </div>
            <div className={`proof-feedback ${error ? "is-visible" : ""}`}>
              Not quite — groggy? Try again.
            </div>
          </form>
        )}

        <div className="proof-dock-foot">
          <span>
            Blocked on <code>step.waitForEvent()</code> — the rest of the machine keeps running.
          </span>
          {expired && !accepted && <strong>Time&apos;s up — drafting the Nuclear Option…</strong>}
        </div>
      </div>
    </div>
  );
}

interface NuclearBannerProps {
  draft: NuclearDraft;
  onDismiss: () => void;
}

export function NuclearBanner({ draft, onDismiss }: NuclearBannerProps) {
  return (
    <div className="nuclear-banner" role="status" aria-live="polite">
      <div className="nuclear-banner-head">
        <span className="nuclear-banner-icon">
          <Icon name="alert" size={16} />
        </span>
        <div>
          <strong>Nuclear Option drafted</strong>
          <small>Slack · {draft.channel} · to {draft.to}</small>
        </div>
        <button type="button" className="nuclear-dismiss" onClick={onDismiss} aria-label="Dismiss">
          <Icon name="x" size={16} />
        </button>
      </div>
      <p>{draft.message}</p>
      <div className="nuclear-banner-foot">
        <span>Only drafted — never actually sent. The butler is dramatic, not reckless.</span>
      </div>
    </div>
  );
}
