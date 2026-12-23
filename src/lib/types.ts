export type Scenario = "sunday" | "boss_meeting";

export type SessionStatus =
  | "idle"
  | "mercy"
  | "running"
  | "waiting_proof"
  | "awake"
  | "nuclear"
  | "cancelled";

export type PersonaId = "distinguished" | "passive_aggressive" | "drill_sergeant";

export type EventStatus =
  | "queued"
  | "waiting"
  | "running"
  | "retrying"
  | "done"
  | "failed"
  | "cancelled";

export interface SabotageFlags {
  flakyWifi: boolean;
  emptyTank: boolean;
  coldBoiler: boolean;
}

export const DEFAULT_SABOTAGE: SabotageFlags = {
  flakyWifi: false,
  emptyTank: false,
  coldBoiler: false,
};

export interface DeviceValue {
  value: string;
  detail: string;
  tone?: "normal" | "good" | "warn";
}

export interface CoffeeState {
  status: "idle" | "hot" | "iced_latte";
  label: string;
  detail: string;
  attempts?: number;
}

export interface BriefingState {
  title: string;
  lines: string[];
  persona: PersonaId | null;
  createdAt: string;
}

export interface NuclearDraft {
  to: string;
  channel: string;
  message: string;
  draftedAt: string;
}

export interface DeviceStates {
  blinds: DeviceValue;
  lights: DeviceValue;
  thermostat: DeviceValue;
  commute: DeviceValue;
  calendarAlert: DeviceValue;
  coffee: CoffeeState;
  briefing: BriefingState | null;
  nuclear: NuclearDraft | null;
}

export interface ScenarioContext {
  headline: string;
  weather: string;
  firstEvent: string;
  commute: string;
}

export interface SessionRow {
  id: string;
  status: SessionStatus;
  scenario: Scenario;
  sabotage_flags: SabotageFlags;
  persona: PersonaId | null;
  script_text: string | null;
  device_states: DeviceStates;
  current_wave: string | null;
  run_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineEvent {
  id: number;
  session_id: string;
  wave_id: string | null;
  primitive_day: number;
  step_key: string | null;
  label: string;
  detail: string;
  status: EventStatus;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface LeaderboardRow {
  persona: PersonaId;
  attempts: number;
  wakeups: number;
  seededAttempts: number;
  seededWakeups: number;
}

export interface RunRow {
  id: string;
  session_id: string;
  scenario: Scenario;
  sabotage_flags: SabotageFlags;
  status: SessionStatus;
  persona: PersonaId | null;
  script_text: string | null;
  device_states: DeviceStates;
  run_id: string | null;
  outcome: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
}

export interface SessionStateResponse {
  session: SessionRow;
  timeline: TimelineEvent[];
  liveTimeline: TimelineEvent[];
  leaderboard: LeaderboardRow[];
  runs: RunRow[];
  viewedRun: RunRow | null;
  now: number;
}

/**
 * The Proof of Life math check is generated fresh inside the orchestrator's
 * durable `arm-proof` step, so every run gets its own two random numbers and
 * the answer is never hardcoded anywhere in the UI.
 */
export interface ProofQuestion {
  a: number;
  b: number;
  answer: number;
}

export function makeProofQuestion(): ProofQuestion {
  // Two-digit-ish operands keep the sum easy mental math but non-guessable.
  const a = 7 + Math.floor(Math.random() * 23);
  const b = 7 + Math.floor(Math.random() * 23);
  return { a, b, answer: a + b };
}

export function asProofQuestion(meta: unknown): ProofQuestion | null {
  const q = (meta as { question?: { a?: unknown; b?: unknown } } | null)?.question;
  if (typeof q?.a !== "number" || typeof q?.b !== "number") return null;
  return { a: q.a, b: q.b, answer: q.a + q.b };
}
export const DEBOUNCE_MS = 3000;
export const MERCY_MS = 6000;
export const PROOF_TIMEOUT_MS = 20000;

export function initialDeviceStates(): DeviceStates {
  return {
    blinds: { value: "Closed", detail: "Waiting for the butler" },
    lights: { value: "Off", detail: "Waiting for the butler" },
    thermostat: { value: "18.0°C", detail: "Night mode" },
    commute: { value: "—", detail: "Not checked yet" },
    calendarAlert: { value: "—", detail: "Not checked yet" },
    coffee: { status: "idle", label: "Idle", detail: "Waiting for the butler" },
    briefing: null,
    nuclear: null,
  };
}
