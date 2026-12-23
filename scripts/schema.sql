create table if not exists sessions (
  id text primary key,
  status text not null default 'idle',
  scenario text not null default 'sunday',
  sabotage_flags jsonb not null default '{"flakyWifi":false,"emptyTank":false,"coldBoiler":false}'::jsonb,
  persona text,
  script_text text,
  device_states jsonb not null default '{}'::jsonb,
  current_wave text,
  run_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists timeline_events (
  id bigserial primary key,
  session_id text not null references sessions(id) on delete cascade,
  wave_id text,
  primitive_day int not null check (primitive_day between 1 and 12),
  step_key text,
  label text not null,
  detail text not null,
  status text not null default 'done',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Idempotent upgrades for databases created by earlier versions.
alter table timeline_events add column if not exists wave_id text;
alter table timeline_events add column if not exists step_key text;
alter table timeline_events add column if not exists meta jsonb not null default '{}'::jsonb;

create index if not exists idx_timeline_session on timeline_events (session_id, id);
create index if not exists idx_timeline_wave on timeline_events (session_id, wave_id, id);

create table if not exists eval_runs (
  id bigserial primary key,
  session_id text,
  persona text not null,
  script_text text,
  tone_score int,
  woke_up boolean not null default false,
  wake_time_ms int,
  seeded boolean not null default false,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table eval_runs add column if not exists resolved boolean not null default false;
update eval_runs set resolved = true where seeded = true and resolved = false;

create index if not exists idx_eval_runs_persona on eval_runs (persona);

-- Every snooze wave gets a durable run record so past executions stay inspectable.
create table if not exists runs (
  id text primary key,
  session_id text not null references sessions(id) on delete cascade,
  scenario text not null,
  sabotage_flags jsonb not null default '{}'::jsonb,
  status text not null default 'mercy',
  persona text,
  script_text text,
  device_states jsonb not null default '{}'::jsonb,
  run_id text,
  outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_runs_session on runs (session_id, created_at desc);
