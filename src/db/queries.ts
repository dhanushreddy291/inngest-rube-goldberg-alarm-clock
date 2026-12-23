import { randomBytes } from "node:crypto";
import { query } from "./client";
import {
  asProofQuestion,
  initialDeviceStates,
  type EventStatus,
  type LeaderboardRow,
  type PersonaId,
  type ProofQuestion,
  type RunRow,
  type SabotageFlags,
  type Scenario,
  type SessionRow,
  type SessionStatus,
  type TimelineEvent,
} from "@/lib/types";

const SESSION_COLUMNS = `id, status, scenario, sabotage_flags, persona, script_text, device_states,
  current_wave, run_id, created_at, updated_at`;

const RUN_COLUMNS = `id, session_id, scenario, sabotage_flags, status, persona, script_text,
  device_states, run_id, outcome, created_at, updated_at, finished_at`;

const TIMELINE_COLUMNS = `id, session_id, wave_id, primitive_day, step_key, label, detail, status,
  meta, created_at`;

const TERMINAL_STATUSES = new Set<SessionStatus>(["awake", "nuclear", "cancelled"]);

export async function createSession(): Promise<SessionRow> {
  const id = `ses_${randomBytes(6).toString("base64url")}`;
  const { rows } = await query<SessionRow>(
    `insert into sessions (id, status, scenario, device_states)
     values ($1, 'idle', 'boss_meeting', $2::jsonb)
     returning ${SESSION_COLUMNS}`,
    [id, JSON.stringify(initialDeviceStates())],
  );
  return rows[0];
}

export async function getSession(id: string): Promise<SessionRow | null> {
  const { rows } = await query<SessionRow>(
    `select ${SESSION_COLUMNS} from sessions where id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export interface SessionPatch {
  status?: SessionStatus;
  scenario?: Scenario;
  sabotage_flags?: SabotageFlags;
  persona?: PersonaId | null;
  script_text?: string | null;
  device_states?: unknown;
  current_wave?: string | null;
  run_id?: string | null;
}

const PATCH_COLUMNS: Record<keyof SessionPatch, { col: string; json?: boolean }> = {
  status: { col: "status" },
  scenario: { col: "scenario" },
  sabotage_flags: { col: "sabotage_flags", json: true },
  persona: { col: "persona" },
  script_text: { col: "script_text" },
  device_states: { col: "device_states", json: true },
  current_wave: { col: "current_wave" },
  run_id: { col: "run_id" },
};

function buildPatch(
  patch: SessionPatch,
  params: unknown[],
  opts: { forRun?: boolean } = {},
): string[] {
  const sets: string[] = [];
  for (const [key, value] of Object.entries(patch) as [keyof SessionPatch, unknown][]) {
    if (value === undefined) continue;
    if (opts.forRun && key === "current_wave") continue;
    const meta = PATCH_COLUMNS[key];
    params.push(meta.json ? JSON.stringify(value) : value);
    sets.push(`${meta.col} = $${params.length}${meta.json ? "::jsonb" : ""}`);
  }
  return sets;
}

/** Keep the run-history snapshot in lockstep with the live session row. */
async function syncRun(waveId: string, patch: SessionPatch): Promise<void> {
  const params: unknown[] = [waveId];
  const sets = buildPatch(patch, params, { forRun: true });
  if (patch.status !== undefined) {
    params.push(patch.status);
    sets.push(`outcome = $${params.length}`);
    if (TERMINAL_STATUSES.has(patch.status)) {
      sets.push("finished_at = coalesce(finished_at, now())");
    }
  }
  if (sets.length === 0) return;
  sets.push("updated_at = now()");
  await query(`update runs set ${sets.join(", ")} where id = $1`, params);
}

export async function updateSession(
  id: string,
  patch: SessionPatch,
  waveId?: string | null,
): Promise<void> {
  const params: unknown[] = [id];
  const sets = buildPatch(patch, params);
  if (sets.length > 0) {
    sets.push("updated_at = now()");
    await query(`update sessions set ${sets.join(", ")} where id = $1`, params);
  }
  if (waveId) await syncRun(waveId, patch);
}

/**
 * Update a session only if it still belongs to the given wave. Prevents a
 * superseded/cancelled run from overwriting the next wave's state.
 */
export async function updateSessionIfWave(
  id: string,
  waveId: string,
  patch: SessionPatch,
): Promise<boolean> {
  const params: unknown[] = [id];
  const sets = buildPatch(patch, params);
  if (sets.length === 0) return false;
  sets.push("updated_at = now()");
  params.push(waveId);
  const { rows } = await query<{ id: string }>(
    `update sessions set ${sets.join(", ")}
     where id = $1 and current_wave = $${params.length}
     returning id`,
    params,
  );
  if (rows.length > 0) await syncRun(waveId, patch);
  return rows.length > 0;
}

/** Start a fresh run wave: preserve old timeline history, reset live session + create a run record. */
export async function resetWave(
  id: string,
  waveId: string,
  scenario: Scenario,
  sabotage: SabotageFlags,
): Promise<void> {
  const devices = JSON.stringify(initialDeviceStates());
  await query(
    `insert into runs (id, session_id, scenario, sabotage_flags, status, device_states)
     values ($2, $1, $3, $4::jsonb, 'mercy', $5::jsonb)
     on conflict (id) do update set
       scenario = excluded.scenario,
       sabotage_flags = excluded.sabotage_flags,
       status = excluded.status,
       persona = null,
       script_text = null,
       device_states = excluded.device_states,
       run_id = null,
       outcome = null,
       updated_at = now(),
       finished_at = null`,
    [id, waveId, scenario, JSON.stringify(sabotage), devices],
  );
  await query(
    `update sessions
     set current_wave = $2, status = 'mercy', scenario = $3, sabotage_flags = $4::jsonb,
         persona = null, script_text = null, run_id = null, device_states = $5::jsonb, updated_at = now()
     where id = $1`,
    [id, waveId, scenario, JSON.stringify(sabotage), devices],
  );
}

/** Mark a historical wave as cancelled/superseded without touching the live session. */
export async function markRunCancelled(
  sessionId: string,
  waveId: string,
  outcome = "cancelled",
): Promise<void> {
  await query(
    `update runs
     set status = 'cancelled', outcome = $3, finished_at = coalesce(finished_at, now()), updated_at = now()
     where session_id = $1 and id = $2 and finished_at is null`,
    [sessionId, waveId, outcome],
  );
}

export interface LogEventOptions {
  waveId?: string | null;
  stepKey?: string | null;
  meta?: Record<string, unknown>;
}

export async function logEvent(
  sessionId: string,
  day: number,
  label: string,
  status: EventStatus,
  detail: string,
  opts: LogEventOptions = {},
): Promise<TimelineEvent> {
  const { rows } = await query<TimelineEvent>(
    `insert into timeline_events (session_id, wave_id, primitive_day, step_key, label, detail, status, meta)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
     returning ${TIMELINE_COLUMNS}`,
    [
      sessionId,
      opts.waveId ?? null,
      day,
      opts.stepKey ?? null,
      label,
      detail,
      status,
      JSON.stringify(opts.meta ?? {}),
    ],
  );
  return rows[0];
}

export async function getTimeline(
  sessionId: string,
  waveId?: string | null,
): Promise<TimelineEvent[]> {
  if (waveId === null) return [];
  if (waveId === undefined) {
    const { rows } = await query<TimelineEvent>(
      `select ${TIMELINE_COLUMNS}
       from timeline_events where session_id = $1 order by id asc limit 400`,
      [sessionId],
    );
    return rows;
  }
  const { rows } = await query<TimelineEvent>(
    `select ${TIMELINE_COLUMNS}
     from timeline_events where session_id = $1 and wave_id = $2 order by id asc limit 400`,
    [sessionId, waveId],
  );
  return rows;
}

/**
 * The Proof of Life question is generated by the orchestrator's arm-proof step
 * and persisted in the proof timeline event's meta — so the API validates the
 * answer against exactly the numbers that run was armed with, never a constant.
 */
export async function getProofQuestion(
  sessionId: string,
  waveId: string,
): Promise<ProofQuestion | null> {
  const { rows } = await query<{ meta: Record<string, unknown> }>(
    `select meta from timeline_events
     where session_id = $1 and wave_id = $2 and step_key = 'proof'
     order by id asc limit 1`,
    [sessionId, waveId],
  );
  return asProofQuestion(rows[0]?.meta);
}

/** Atomically set one key inside sessions.device_states (safe under concurrent workers). */
export async function setDeviceState(
  sessionId: string,
  key: string,
  value: unknown,
  waveId?: string,
): Promise<void> {
  if (waveId) {
    await query(
      `update sessions
       set device_states = jsonb_set(device_states, $2::text[], $3::jsonb, true), updated_at = now()
       where id = $1 and current_wave = $4`,
      [sessionId, [key], JSON.stringify(value), waveId],
    );
    await query(
      `update runs
       set device_states = jsonb_set(device_states, $2::text[], $3::jsonb, true), updated_at = now()
       where id = $1`,
      [waveId, [key], JSON.stringify(value)],
    );
    return;
  }
  await query(
    `update sessions
     set device_states = jsonb_set(device_states, $2::text[], $3::jsonb, true), updated_at = now()
     where id = $1`,
    [sessionId, [key], JSON.stringify(value)],
  );
}

export async function getRuns(sessionId: string): Promise<RunRow[]> {
  const { rows } = await query<RunRow>(
    `select ${RUN_COLUMNS} from runs
     where session_id = $1 order by created_at desc limit 24`,
    [sessionId],
  );
  return rows;
}

export async function getRun(sessionId: string, waveId: string): Promise<RunRow | null> {
  const { rows } = await query<RunRow>(
    `select ${RUN_COLUMNS} from runs where session_id = $1 and id = $2`,
    [sessionId, waveId],
  );
  return rows[0] ?? null;
}

export async function insertEvalRun(input: {
  sessionId: string;
  persona: PersonaId;
  script: string;
  toneScore: number;
}): Promise<string> {
  const { rows } = await query<{ id: string }>(
    `insert into eval_runs (session_id, persona, script_text, tone_score, woke_up)
     values ($1, $2, $3, $4, false) returning id::text as id`,
    [input.sessionId, input.persona, input.script, input.toneScore],
  );
  return rows[0].id;
}

export async function finishEvalRun(
  id: string,
  wokeUp: boolean,
  wakeTimeMs: number | null,
): Promise<void> {
  await query(
    `update eval_runs set woke_up = $2, wake_time_ms = $3, resolved = true where id = $1`,
    [id, wokeUp, wakeTimeMs],
  );
}

/** Has this wave already passed its debounce window and emitted protocol.start? */
export async function hasDebounceFired(sessionId: string, waveId: string): Promise<boolean> {
  const { rows } = await query(
    `select 1 from timeline_events
     where session_id = $1 and wave_id = $2 and primitive_day = 8
       and step_key = 'snooze' and status = 'done'
     limit 1`,
    [sessionId, waveId],
  );
  return rows.length > 0;
}

export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const { rows } = await query<LeaderboardRow>(
    `select persona, count(*)::int as attempts,
            coalesce(sum(case when woke_up then 1 else 0 end), 0)::int as wakeups,
            count(*) filter (where seeded)::int as "seededAttempts",
            coalesce(sum(case when seeded and woke_up then 1 else 0 end), 0)::int as "seededWakeups"
     from eval_runs
     where resolved
     group by persona`,
  );
  return rows;
}
