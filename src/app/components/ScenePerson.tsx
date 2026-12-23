"use client";

import type { SessionStatus } from "@/lib/types";

export type ScenePose = "sleep" | "sit" | "walk" | "desk";

interface ScenePersonProps {
  pose: ScenePose;
  status: SessionStatus;
  coffeeReady: boolean;
}

/**
 * The sleeper, drawn in the scene's 100×40 user-unit coordinate system.
 * Poses are swapped by React from real session status:
 *   sleep → sitting up in bed → walking to the desk → working at the computer.
 */
export function ScenePerson({ pose, status, coffeeReady }: ScenePersonProps) {
  return (
    <svg
      className="scene-person-layer"
      viewBox="0 0 100 40"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="phoneGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mugSteamGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Desk chair (always there, waiting) */}
      <g className="scene-chair">
        <path
          d="M 89.05 33.35 L 86.9 35.15 M 89.05 33.35 L 91.35 35.15"
          stroke="#3b2e4d"
          strokeWidth="0.5"
          strokeLinecap="round"
        />
        <rect x="88.65" y="32.05" width="0.75" height="1.45" fill="#3b2e4d" />
        <rect x="89.5" y="25.55" width="1.02" height="6.15" rx="0.5" fill="#6d5888" />
        <rect x="84.55" y="31.3" width="6.0" height="0.88" rx="0.42" fill="#5b4873" />
        <rect x="84.9" y="31.32" width="5.35" height="0.3" rx="0.15" fill="#8a72aa" opacity="0.7" />
      </g>

      {/* Keyboard + mug on the desk */}
      <g className="scene-desk-props">
        <rect
          x="79.15"
          y="29.02"
          width="5.05"
          height="0.74"
          rx="0.24"
          fill="#1b2540"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="0.07"
        />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} stroke="rgba(255,255,255,0.24)" strokeWidth="0.09" strokeLinecap="round">
            <line x1={79.55 + i * 0.92} y1="29.22" x2={80.18 + i * 0.92} y2="29.22" />
            <line x1={79.55 + i * 0.92} y1="29.46" x2={80.18 + i * 0.92} y2="29.46" />
          </g>
        ))}
        {coffeeReady && (
          <g className={`scene-mug ${pose === "desk" ? "is-hot" : ""}`}>
            <circle cx="76.3" cy="27.6" r="2.4" fill="url(#mugSteamGlow)" />
            <path
              className="mug-steam s1"
              d="M 76.05 28.2 q -0.42 -0.6 0 -1.15 q 0.38 -0.52 0 -1.05"
              fill="none"
              stroke="rgba(255,255,255,0.5)"
              strokeWidth="0.14"
              strokeLinecap="round"
            />
            <path
              className="mug-steam s2"
              d="M 76.6 28.2 q -0.38 -0.55 0 -1.05 q 0.34 -0.48 0 -0.95"
              fill="none"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="0.13"
              strokeLinecap="round"
            />
            <rect x="75.7" y="28.62" width="1.18" height="1.18" rx="0.2" fill="#f3ead6" />
            <path
              d="M 76.88 28.9 q 0.58 0 0.58 0.5 q 0 0.46 -0.58 0.42"
              fill="none"
              stroke="#f3ead6"
              strokeWidth="0.17"
            />
            <ellipse cx="76.29" cy="28.68" rx="0.5" ry="0.15" fill="#6b3f22" />
          </g>
        )}
      </g>

      {/* ── Pose: asleep in bed ─────────────────────────────────────────── */}
      <g className={`person-pose person-sleep ${pose === "sleep" ? "is-visible" : ""}`}>
        <g className="sleep-breathe">
          <circle cx="6.55" cy="31.15" r="1.35" fill="#f6c9a4" />
          <path
            d="M 5.22 31.05 C 5.1 29.68 6.08 29.3 7.0 29.62 C 7.76 29.88 7.98 30.5 7.84 31.18 C 7.5 30.38 6.6 30.05 5.94 30.36 C 5.6 30.52 5.36 30.8 5.22 31.05 Z"
            fill="#2a2139"
          />
          <circle cx="7.76" cy="31.46" r="0.3" fill="#e8b28a" />
          <path
            d="M 5.82 31.02 q 0.3 0.28 0.6 0"
            fill="none"
            stroke="#2a2139"
            strokeWidth="0.16"
            strokeLinecap="round"
          />
          <path
            d="M 6.72 30.98 q 0.3 0.28 0.6 0"
            fill="none"
            stroke="#2a2139"
            strokeWidth="0.16"
            strokeLinecap="round"
          />
          <path
            d="M 6.22 31.72 q 0.22 0.17 0.44 0"
            fill="none"
            stroke="#2a2139"
            strokeWidth="0.15"
            strokeLinecap="round"
          />
          <circle cx="8.55" cy="32.12" r="0.38" fill="#f6c9a4" />
        </g>
      </g>

      {/* ── Pose: sitting on the edge of the bed ────────────────────────── */}
      <g className={`person-pose person-sit ${pose === "sit" ? "is-visible" : ""}`}>
        <g className="sit-breathe">
          {/* Legs dangling over the bed edge */}
          <path
            d="M 26.0 31.2 L 27.9 31.45 L 27.95 34.55"
            fill="none"
            stroke="#33406b"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 26.45 31.0 L 28.45 31.2 L 28.5 34.5"
            fill="none"
            stroke="#3f4d7d"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 27.9 34.62 q 0.62 -0.24 1.28 0.14 q 0.24 0.34 -0.1 0.52 l -1.12 0.04 Z"
            fill="#f59e0b"
          />
          <path
            d="M 28.45 34.56 q 0.64 -0.24 1.3 0.14 q 0.24 0.34 -0.1 0.52 l -1.14 0.04 Z"
            fill="#ffb703"
          />

          {/* Back arm bracing on the mattress */}
          <path
            d="M 26.4 26.95 L 25.5 28.9 L 25.85 30.85"
            fill="none"
            stroke="#d96f52"
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="25.85" cy="30.92" r="0.36" fill="#f6c9a4" />

          {/* Torso */}
          <path
            d="M 26.65 26.65 L 26.4 30.95"
            stroke="#f08a6a"
            strokeWidth="2.55"
            strokeLinecap="round"
          />
          <path
            d="M 25.85 28.1 L 27.25 28.2 M 25.78 29.55 L 27.12 29.65"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="0.16"
            strokeLinecap="round"
          />

          {/* Front arm holding the phone */}
          <path
            d="M 26.9 26.85 L 28.05 28.55 L 28.38 29.55"
            fill="none"
            stroke="#e07a5c"
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="28.4" cy="29.6" r="0.36" fill="#f6c9a4" />

          {/* Phone — only glows during Proof of Life */}
          <g className={`sit-phone ${status === "waiting_proof" ? "is-on" : ""}`}>
            <circle cx="28.55" cy="29.2" r="2.3" fill="url(#phoneGlow)" />
            <rect
              x="27.95"
              y="28.3"
              width="1.02"
              height="1.7"
              rx="0.22"
              fill="#0b1220"
              stroke="#7dd3fc"
              strokeWidth="0.12"
              transform="rotate(12 28.45 29.15)"
            />
            <rect
              x="28.12"
              y="28.5"
              width="0.68"
              height="1.12"
              rx="0.1"
              fill="#7dd3fc"
              opacity="0.7"
              transform="rotate(12 28.45 29.15)"
            />
          </g>

          {/* Head */}
          <g className="sit-head">
            <path d="M 26.7 26.15 L 26.55 26.85" stroke="#e8b28a" strokeWidth="0.8" />
            <circle cx="27.25" cy="24.85" r="1.38" fill="#f6c9a4" />
            <path
              d="M 25.88 25.22 C 25.72 23.82 26.62 23.15 27.52 23.25 C 28.4 23.35 28.85 24.1 28.65 25.15 C 28.35 24.45 27.7 24.15 27.05 24.35 C 26.55 24.5 26.2 24.85 25.88 25.22 Z"
              fill="#2a2139"
            />
            <circle cx="26.3" cy="25.32" r="0.28" fill="#e8b28a" />
            <circle cx="27.88" cy="24.78" r="0.17" fill="#2a2139" />
            <path
              d="M 27.68 24.46 q 0.22 -0.12 0.42 -0.02"
              fill="none"
              stroke="#2a2139"
              strokeWidth="0.13"
              strokeLinecap="round"
            />
            <path
              className="sit-mouth"
              d="M 27.62 25.55 q 0.22 0.17 0.42 -0.02"
              fill="none"
              stroke="#2a2139"
              strokeWidth="0.14"
              strokeLinecap="round"
            />
          </g>
        </g>
      </g>

      {/* ── Pose: walking from bed to desk ──────────────────────────────── */}
      <g className={`person-pose person-walk ${pose === "walk" ? "is-visible" : ""}`}>
        <g className="walk-bob">
          <g className="walk-leg walk-leg-a">
            <path
              d="M -0.35 31.2 L -0.55 35.0"
              stroke="#33406b"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M -0.55 35.06 q 0.58 -0.22 1.2 0.12 q 0.22 0.32 -0.1 0.5 l -1.04 0.03 Z"
              fill="#f59e0b"
            />
          </g>
          <g className="walk-leg walk-leg-b">
            <path
              d="M 0.35 31.2 L 0.65 35.0"
              stroke="#3f4d7d"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M 0.65 35.06 q 0.58 -0.22 1.2 0.12 q 0.22 0.32 -0.1 0.5 l -1.04 0.03 Z"
              fill="#ffb703"
            />
          </g>
          <path
            className="walk-arm walk-arm-a"
            d="M -0.45 27.1 L -1.05 29.65"
            fill="none"
            stroke="#d96f52"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
          <path
            d="M 0 26.85 L 0 31.15"
            stroke="#f08a6a"
            strokeWidth="2.55"
            strokeLinecap="round"
          />
          <path
            d="M -0.85 28.25 L 0.85 28.25 M -0.85 29.65 L 0.85 29.65"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="0.16"
            strokeLinecap="round"
          />
          <path
            className="walk-arm walk-arm-b"
            d="M 0.45 27.1 L 1.05 29.65"
            fill="none"
            stroke="#e07a5c"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
          <circle cx="0.15" cy="24.95" r="1.38" fill="#f6c9a4" />
          <path
            d="M -1.2 25.25 C -1.32 23.85 -0.42 23.2 0.48 23.3 C 1.35 23.4 1.78 24.15 1.58 25.15 C 1.28 24.45 0.62 24.15 -0.03 24.35 C -0.53 24.5 -0.88 24.85 -1.2 25.25 Z"
            fill="#2a2139"
          />
          <circle cx="0.65" cy="24.9" r="0.17" fill="#2a2139" />
          <path
            d="M 0.36 25.56 q 0.22 0.17 0.42 -0.02"
            fill="none"
            stroke="#2a2139"
            strokeWidth="0.14"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* ── Pose: working at the computer ───────────────────────────────── */}
      <g className={`person-pose person-desk ${pose === "desk" ? "is-visible" : ""}`}>
        {/* Legs under the desk */}
        <path
          d="M 88.05 31.3 L 85.5 31.45 L 85.35 34.62"
          fill="none"
          stroke="#33406b"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 88.3 31.15 L 86.0 31.2 L 85.9 34.52"
          fill="none"
          stroke="#3f4d7d"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 85.35 34.66 q -0.76 -0.16 -1.36 0.24 q -0.24 0.3 0.1 0.5 l 1.2 0.03 Z"
          fill="#f59e0b"
        />
        <path
          d="M 85.9 34.56 q -0.76 -0.16 -1.36 0.24 q -0.24 0.3 0.1 0.5 l 1.2 0.03 Z"
          fill="#ffb703"
        />

        {/* Torso leaning toward the screen */}
        <path
          d="M 88.3 30.95 L 87.2 26.55"
          stroke="#f08a6a"
          strokeWidth="2.55"
          strokeLinecap="round"
        />
        <path
          d="M 87.15 27.8 L 88.45 28.1 M 87.4 29.2 L 88.7 29.5"
          stroke="rgba(255,255,255,0.32)"
          strokeWidth="0.16"
          strokeLinecap="round"
        />

        {/* Typing arms */}
        <g className="desk-arm arm-b">
          <path
            d="M 87.35 27.0 L 86.05 28.5 L 84.1 29.15"
            fill="none"
            stroke="#d96f52"
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="84.02" cy="29.16" r="0.34" fill="#f6c9a4" />
        </g>
        <g className="desk-arm arm-a">
          <path
            d="M 87.1 26.95 L 85.6 28.65 L 83.55 29.0"
            fill="none"
            stroke="#e07a5c"
            strokeWidth="0.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="83.47" cy="29.0" r="0.34" fill="#f6c9a4" />
        </g>

        {/* Head */}
        <g className="desk-head">
          <path d="M 87.1 26.35 L 86.9 27.05" stroke="#e8b28a" strokeWidth="0.8" />
          <circle cx="86.35" cy="24.75" r="1.38" fill="#f6c9a4" />
          <path
            d="M 85.02 25.15 C 84.88 23.75 85.74 23.1 86.64 23.2 C 87.5 23.3 87.95 24.05 87.75 25.1 C 87.45 24.4 86.8 24.1 86.15 24.3 C 85.65 24.45 85.33 24.8 85.02 25.15 Z"
            fill="#2a2139"
          />
          <circle cx="87.76" cy="25.05" r="0.28" fill="#e8b28a" />
          <circle cx="85.84" cy="24.8" r="0.17" fill="#2a2139" />
          <path
            d="M 85.64 24.45 q 0.2 -0.12 0.42 -0.02"
            fill="none"
            stroke="#2a2139"
            strokeWidth="0.13"
            strokeLinecap="round"
          />
          <path
            d="M 85.58 25.55 q 0.25 0.22 0.52 -0.02"
            fill="none"
            stroke="#2a2139"
            strokeWidth="0.14"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
