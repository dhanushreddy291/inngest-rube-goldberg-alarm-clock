# 🚨 WAKE-O-MATIC · Morning Butler Mk. XII

**Live demo:** <https://wake-o-matic.vercel.app> · **Source:** <https://github.com/dhanushreddy291/inngest-alarm-clock>

**One simple thing: get you out of bed. The gloriously overengineered, Rube Goldberg way — all 12 Days of [Weird] Workflows in one morning.**

> **Hackathon checklist:** ✅ **All 12 primitives** (table below) · ✅ **One simple thing**: *Leave the bed.* · ✅ **Live demo + public repo** · ✅ **Weird & kind**: espresso sabotage, persona A/B/C roast, Nuclear Option Slack draft that is never sent.

Wake-O-Matic is a silly, warm, printed-poster Rube Goldberg alarm clock for an absurd distributed machine. A visitor gets an instant anonymous session, mashes the big red **SNOOZE**, and watches a live schematic of the whole workflow light up from real Inngest execution: a debounced snooze burst becomes one protocol start, a concurrency-guarded butler sleeps through a cancellable mercy window, checkpoints context, runs a real Inngest Agent Evals persona experiment, invokes a flaky espresso microservice with its own 10-retry policy, fans out five smart-home department tasks through a throttled priority queue, batches five reports into one briefing, and finally waits for a human to solve a freshly generated two-number math problem in 20 seconds — or drafts an embarrassing Slack apology to the boss.

The task fits in five words: **Leave the bed.** The machine has **5 Inngest functions, 12 primitives, 6 custom event types (plus an invoke schema), a live event stream, per-station evidence logs, an archived run history and a real animated apartment** — including a sleeper who wakes up, sits on the bed edge to answer the proof-of-life check, then walks across the room and sits down at the computer. All UI state is derived from Postgres rows written by Inngest runs.

Three layers make verification fast: a **primitive coverage strip** above the machine map (every station lights up as it fires, click any chip to inspect), a **before → after scorecard** that turns the timeline into concrete outcomes (4 taps → 1 run, 5 reports → 1 briefing, etc.), and a **primitive checklist modal** launched from *Start Here* that says exactly what to press and what evidence to expect for every primitive.

![Wake-O-Matic screenshot](docs/screenshot.png)

## The 60-second walkthrough

1. **Know what to do immediately.** The hero says **"Wake one human. Use twelve primitives."**, explains **"You're the sleeper"**, and puts the apartment scene beside a big yellow note that states the whole job: **Leave the bed.** A **START HERE · What do I do?** strip breaks the experience into three steps — *Press the big SNOOZE → Watch the machine go → Prove you're awake* — and a live **NOW** line tells you the next action for the current run state. The big red SNOOZE button carries a **START HERE · PRESS ME** tag, and the optional preset/sabotage controls are collapsed under *Optional chaos* so the first screen has one obvious move.
2. **Take the tour (optional).** **How it works** in the header (or the **60-sec tour** button in the Start Here strip) walks through the six beats of the project and explains what to look for. The **Primitive checklist** button beside it opens a compact all-primitives verification table with an **Inspect** jump for every station.
3. **Mash SNOOZE 4× fast.** The big ignition button accepts a burst during the 3-second debounce phase. *Empty Tank is ON by default in Optional chaos so every run proves Fail Fast with a NonRetriableError → iced latte pivot; toggle it off for hot espresso.*
   - **Day 8 · Debounce** collapses four taps into **one** `butler/protocol.start`.
   - **Day 6 · Concurrency Keys** locks the orchestrator to one run per session.
   - **Day 5 · Sleep & Cancel** starts a 6-second mercy window (stand-in for 5 real minutes). **I'm up — cancel run** emits `butler/protocol.cancelled` and stops the run via `cancelOn`; starting a new wave also cancels and archives any superseded run.
4. **Watch the schematic come alive.** The **Machine** is a live dependency map, not a static diagram:
   - The **primitive coverage strip** verifies all twelve Inngest primitives at a glance, regardless of execution order; each chip shows standby/live/done/failed and opens its station.
   - The **before → after scorecard** turns the run into concrete outcomes: `4 taps → 1 protocol run`, `empty tank → iced latte`, `5 tasks → 2 per 2s · P120 #1`, `5 reports → 1 briefing`, `3 variants → 1 weighted pick`, `20s human check → awake in 1.9s`.
   - Nodes change between **standby, queued, waiting, running, retrying, done, failed, recovered and cancelled** from real `timeline_events` rows.
   - Wires animate with flowing dashes and travelling pulses as events propagate; branching and parallel lanes are visible.
   - Click any of the **12 stations** to open the inspector: plain-English explanation, why it exists in this absurd machine, real config/code reference, duration, structured metadata and the full execution evidence log for that primitive. If `NEXT_PUBLIC_GITHUB_REPO_URL` is set, the inspector also links straight to that primitive's source file on GitHub.
   - **Day 1 · Durable Steps** checkpoints the calendar/weather context in `step.run`.
   - **Day 12 · Agent Evals** registers three butler persona variants with `group.experiment()`, picks one with `experiment.weighted()`, records `step.score("roast-quality")` (plus tone and relevance), and attributes the wake-up outcome with `inngest.score.experiment()`.
   - **Day 3 · Invoke** calls `smart-espresso-maker` (own `retries: 10`).
   - **Day 2 · Fail Fast** — *Empty Water Tank* throws `NonRetriableError` and the orchestrator pivots to an iced latte; *Cold Boiler* throws `RetryAfterError("4s")`; *Flaky Espresso Wi-Fi* throws transient errors and retries. Toggle the sabotage switches and run again to see orange **retrying** states and the recovered fail-fast station.
5. **Watch the apartment mobilize.**
   - **Day 9 · Fan-Out** dispatches five `department/task.requested` events.
   - **Day 7 · Throttling** caps the hub at 2 starts per 2s **per session**; excess tasks queue and are admitted over time.
   - **Day 10 · Priority** gives the critical *Boss Meeting Alert* priority 120 so it jumps ahead of queued routine tasks. Each lane shows its real start order (`#1`, `#2`, …).
   - **Day 11 · Batching** consolidates the five completion events into one calm Morning Briefing (`maxSize: 5`, `timeout: 5s`, keyed by session).
6. **Prove you're awake.** A docked **Proof of Life** panel appears while the rest of the machine keeps running in parallel. Two random numbers are generated inside the durable `arm-proof` step (fresh every run) — solve their sum within 20s (**Day 4 · Wait for Event**). Solve it → `awake` + chime + eval outcome attributed; let it expire → **Nuclear Option**: the butler drafts (never sends) a Slack apology and logs `woke_up = false`.
7. **Inspect everything.**
   - **Event stream**: every timeline event with offset, status, primitive day and detail; click a row to open its station.
   - **The apartment** (top right, beside the SNOOZE button): animated smart-apartment cutaway driven by the polled `device_states` JSONB. The sleeper visibly reacts to real run status: asleep in bed while idle/mercy, sitting up groggy while the protocol runs, sitting on the bed edge with a glowing phone during Proof of Life, then getting up, walking across the room and sitting at the computer typing when proof is accepted. The **Live readout** beside it shows the same device states the sleeper sees.
   - **The payoff** (under the machine map): persona roast with browser TTS replay, coffee result, unified briefing, and Nuclear Option draft — all read straight from Postgres.
   - **Persona experiment**: wake-up rates split into **live visitor runs** vs the **seeded demo baseline**, this run's variant comparison and eval outcome, plus a disclosure with the three variant scripts being A/B/C tested. The local Inngest dev server UI does not render Experiments/Scores yet — Inngest Cloud does once deployed.
   - **Run archive**: every wave is stored in Postgres. Click an archived run to inspect its schematic, event log, outputs and trace link read-only; **Back to live** returns to the current session. Each archived row also carries its own **Trace ↗** link.
8. **Open the real trace.** The **Inngest trace** button deep-links to the run in the local dev server (`/runs?runID=…`) or Inngest Cloud (`NEXT_PUBLIC_INNGEST_RUN_URL` override available).

Sound note: the alarm bell and chimes are synthesized with the Web Audio API and the butler speaks through browser TTS. The first SNOOZE click unlocks audio; use the **Sound** toggle in the header to mute.

## Architecture

```
Browser (Next.js client, polls /api/session/[id]?wave=… adaptively: ~400ms while a run is live, ~3s when idle, stops after a run settles)
   │  POST /api/snooze  /api/im-up  /api/proof
   ▼
Next.js API routes ── inngest.send() ──► Inngest
   │                                         │
   │  Postgres: sessions, timeline_events,   │
   │  runs (history), eval_runs              │
   ▼                                         ▼
  snooze-intake                     morning-butler-orchestrator          smart-espresso-maker
  Day 8 · debounce                  Day 6 · concurrency key               Day 3 · invoke target
  emits protocol.start              Day 5 · sleep + cancelOn              Day 2 · fail fast
                                    Day 1 · step.run context              retries: 10
                                    Day 12 · Agent Evals (group.experiment + scoreMiddleware + score.experiment)
                                    Day 3 · step.invoke espresso
                                    Day 2 · catches NonRetriableError
                                    Day 9 · step.sendEvent fan-out
                                    Day 4 · waitForEvent proof (20s)
                                            │
                                            ▼
                                    department-worker (×5)
                                    Day 7 · throttle 2 / 2s per session
                                    Day 10 · priority 120 for critical
                                            │ department/task.completed
                                            ▼
                                    morning-briefing-batcher
                                    Day 11 · batchEvents (maxSize 5, 5s, key sessionId)
```

### The 5 functions (no conflicting SDK configs)

| Function | Trigger | Config | Job |
| --- | --- | --- | --- |
| `snooze-intake` | `butler/snooze.pressed` | `debounce` per `sessionId`, 3s | Collapses a tap burst into one `butler/protocol.start` |
| `morning-butler-orchestrator` | `butler/protocol.start` | `concurrency` per `sessionId` limit 1, `cancelOn` `butler/protocol.cancelled` | Sleep/cancel → planning → Agent Evals persona experiment + scoring → invoke espresso → fan-out → wait for proof → awake or nuclear |
| `smart-espresso-maker` | `invoke()` (invoked by orchestrator) | `retries: 10` | Empty tank → `NonRetriableError`; cold boiler → `RetryAfterError("4s")`; flaky Wi-Fi → transient errors with 2s pauses |
| `department-worker` | `department/task.requested` | `throttle { limit: 2, period: "2s", key: "event.data.sessionId" }`, `priority` 120 when critical | Executes blinds/lights/thermostat/commute/calendar tasks, updates device state, emits `department/task.completed` |
| `morning-briefing-batcher` | `department/task.completed` | `batchEvents { maxSize: 5, timeout: "5s", key: "event.data.sessionId" }` | Consolidates the 5 reports into one Unified Briefing |

`batchEvents` cannot be combined with `priority`, `debounce`, or `cancelOn`, which is why the workflow is split into five small functions.

### 12 primitives, in execution order

| # | Day | Primitive | Station / step key | Where |
| --- | --- | --- | --- | --- |
| 1 | 8 | Debounce | Day 08 · `snooze` | `src/inngest/functions/snooze-intake.ts` |
| 2 | 5 | Sleep & Cancel | Day 05 · `mercy` | `src/inngest/functions/orchestrator.ts` (`step.sleep` + `cancelOn`) |
| 3 | 6 | Concurrency Keys | Day 06 · `guardrail` | `src/inngest/functions/orchestrator.ts` |
| 4 | 1 | Durable Steps | Day 01 · `plan` | `src/inngest/functions/orchestrator.ts` (`step.run` checkpoints) |
| 5 | 12 | Agent Evals | Day 12 · `eval` | `orchestrator.ts` (`group.experiment` + `step.score`) + `inngest.score.experiment()`; scripts/scorer in `src/lib/personas.ts` |
| 6 | 3 | Invoke | Day 03 · `invoke` | `step.invoke` → `src/inngest/functions/espresso-maker.ts` |
| 7 | 2 | Fail Fast | Day 02 · `failfast` | `NonRetriableError` / `RetryAfterError` in `espresso-maker.ts` |
| 8 | 9 | Fan-Out | Day 09 · `fanout` | `step.sendEvent` in `orchestrator.ts` |
| 9 | 7 | Throttling | Day 07 · `throttle` + `task:*` | `department-worker.ts` |
| 10 | 10 | Priority | Day 10 · `priority` | `department-worker.ts` (`urgency == 'critical' ? 120 : 0`) |
| 11 | 11 | Batching | Day 11 · `batch` | `src/inngest/functions/briefing-batcher.ts` |
| 12 | 4 | Wait for Event | Day 04 · `proof` | `step.waitForEvent` in `orchestrator.ts` |

### Design notes

- **Real Inngest Agent Evals, zero API keys** — `src/inngest/client.ts` enables `scoreMiddleware()`. The orchestrator runs `group.experiment("butler-persona", ...)` with three deterministic persona variants (`experiment.weighted`), records roast quality/tone/relevance with durable `step.score(...)` calls, and after Proof of Life attributes the outcome to the selected variant with `inngest.score.experiment()` (`woke-up` boolean + `wake-time-ms` number). The canned scripts keep the demo instant and reliable; the experiment selection and outcome scoring are genuine Inngest Agent Evals visible in the Inngest trace (`butler-persona`, `persona-eval-*`, `score-roast-*`) and in Inngest Cloud's Experiments/Scores views once deployed. The local dev server UI does not render Experiments/Scores yet, so the app's Experiment panel shows the same live outcome data and explicitly separates seeded demo baseline rows from real visitor rows.
- **Structured execution evidence** — every `logEvent` writes `wave_id`, `step_key`, `status` and a `meta` JSONB payload. The UI uses these to derive station states, durations, attempt counts, lane start order, priority jumps, eval scores and retry/pivot evidence.
- **Run archive** — a `runs` table snapshots each wave (scenario, sabotage, status, persona, script, device states, Inngest run id, outcome, timestamps). Starting a new wave cancels and freezes the old one (`superseded`) instead of deleting its timeline, so you can inspect earlier failures, retries, cancellations and recoveries. "I'm up" clears `current_wave`; the API falls back to the latest run so the cancelled wave remains visible.
- **Leaderboard seed** — `scripts/seed.mjs` inserts a clearly labeled demo baseline (~313 runs) so the leaderboard has data from the first visit; real visitor outcomes are appended alongside it.
- **Throttle vs rate limit** — Inngest throttling *queues* excess runs (rate limiting is the one that discards), so tasks over the hub cap wait and are released in order; priority can then reorder that queue. The throttle is keyed by `sessionId`, so one visitor's traffic never slows another's.
- **Why flaky Wi-Fi uses `RetryAfterError("2s")`** — Inngest's default exponential backoff for retries starts at ~15s, which would stall the workflow. Empty tank stays a `NonRetriableError`; cold boiler stays `RetryAfterError("4s")`.
- **Espresso returns its result through `step.invoke`** instead of emitting `department/task.completed`, so the batcher receives exactly 5 events and produces exactly one briefing card.
- **Stale-run guard** — a new snooze wave resets the session and emits `butler/protocol.cancelled` for any in-flight run; session updates and device-state writes are conditioned on `current_wave` (`updateSessionIfWave` / `setDeviceState(..., waveId)`), so a superseded run can't overwrite the next wave's apartment or run history.
- **Local dev server note** — the Inngest dev server flushes keyed batches on the `timeout` (5s) rather than immediately at `maxSize`; on Inngest Cloud the batch closes as soon as the 5th event arrives. Either way you get one briefing card.
- **Device state** lives in `sessions.device_states` JSONB and is updated atomically with `jsonb_set`, so concurrent department workers never clobber each other; the same updates are mirrored into `runs.device_states` for archived runs.
- **Animated apartment scene** (`src/app/components/ApartmentScene.tsx` + `ScenePerson.tsx`) uses container-query CSS and one inline SVG character (no canvas or animation libraries) driven entirely by the same polled `device_states` + `status` — no extra backend calls. The sleeper's pose sequence (`sleep → sit → walk → desk`) follows the real session status transitions; when proof is accepted the page scrolls to the apartment so the walk to the computer is visible.
- **Design system** — "printed poster / silly workshop": warm cream paper with a dot grid, thick ink borders, hard offset shadows, sticker badges, rotated tape notes, and a bright toy-box palette (red `#e24a2e`, yellow `#ffc933`, green `#2f9e63`, blue `#3667d6`). Bricolage Grotesque display type, Instrument Serif italic accents and JetBrains Mono data are loaded with `next/font/local` from `src/app/fonts/` (preloaded, with metric-adjusted fallback fonts to avoid layout shift). The idle machine is rendered on the server with a placeholder snapshot so the apartment scene, machine map and payoff panels paint on the first frame instead of popping in after the session request.
- **Real alarm sound** (`src/lib/sound.ts`) — synthesized on the fly with the Web Audio API (no audio files): a two-tone digital clock bell loops during active protocol states, ducks to 20% while the butler's TTS is speaking, and stops with a 4-note chime on `awake`. SNOOZE taps add a rising blip. The first SNOOZE click (or unmute) unlocks audio from a user gesture.

---

## Local development

Requirements: Node 20+, Docker (for Postgres), npm.

```bash
# 1. Install dependencies
npm install

# 2. Start Postgres
docker run -d --name butler-pg \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=morning_butler \
  -p 5432:5432 postgres:16-alpine

# 3. Configure env
cp .env.example .env.local      # defaults already match the Docker Postgres above

# 4. Apply schema + seed the leaderboard (idempotent; upgrades older databases too)
npm run db:setup

# 5. Terminal A — Next.js
npm run dev                     # http://localhost:3000

# 6. Terminal B — Inngest dev server
npm run inngest:dev             # http://localhost:8288
```

Open <http://localhost:3000>, mash SNOOZE, and watch the machine. Function runs and traces are visible at <http://localhost:8288>.

> **First-load flash?** `next dev` compiles routes on demand and injects CSS/HMR chunks in the browser, so the very first request after a change can take a moment. For the intended snappy first paint, run `npm run build && npm start` — fonts are preloaded from `/_next/static/media/`, the stylesheet is render-blocking in `<head>`, and the full idle apartment/map/payoff UI is already in the server HTML.

> The Inngest dev server binary is installed via the `inngest-cli` devDependency (its postinstall downloads the binary). If your npm setup blocks install scripts, run `node node_modules/inngest-cli/postinstall.js` once.

---

## Deploying (Vercel + Inngest Cloud + Neon)

1. **Neon** — create a free Postgres database and copy the pooled connection string.
   Apply the schema and seed data from your machine:
   ```bash
   DATABASE_URL='postgresql://...neon.tech/morning_butler?sslmode=require' npm run db:setup
   ```
2. **Vercel** — import this repo and set environment variables:
   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Neon pooled connection string |
   | `INNGEST_EVENT_KEY` | from Inngest Cloud (or auto-set by the Inngest Vercel integration) |
   | `INNGEST_SIGNING_KEY` | from Inngest Cloud (or auto-set by the Inngest Vercel integration) |
   | `NEXT_PUBLIC_INNGEST_RUN_URL` | optional — template for trace links, e.g. `https://app.inngest.com/env/production/runs?runID={runId}` (defaults to this in production and to `http://localhost:8288/runs?runID={runId}` locally) |
   | `NEXT_PUBLIC_GITHUB_REPO_URL` | optional — public repo base URL, e.g. `https://github.com/you/inngest-alarm-clock`; adds “View source on GitHub” links in the station inspector (defaults to this repo) |

   Do **not** set `INNGEST_DEV` in production.
3. **Inngest Cloud** — deploy, then sync the app at `https://<your-app>.vercel.app/api/inngest` (the Inngest Vercel integration does this automatically on deploy). The five functions appear under the `morning-butler` app.

---

## Project structure

```
src/
├── app/
│   ├── page.tsx                 # client orchestrator: session, polling, controls, history
│   ├── layout.tsx               # metadata + global/scene styles
│   ├── globals.css              # Wake-O-Matic printed-poster design system
│   ├── scene.css                # animated apartment cutaway styles
│   ├── fonts/                   # self-hosted Bricolage Grotesque, JetBrains Mono, Instrument Serif
│   ├── components/
│   │   ├── Header.tsx           # brand, status, tour, runs, sound, trace, reset
│   │   ├── Hero.tsx             # "Wake one human. Use twelve primitives." + sticker facts
│   │   ├── HeroScene.tsx        # apartment card, live readout + "Leave the bed." note
│   │   ├── StartHere.tsx        # 3-step "What do I do?" guide + live NOW line
│   │   ├── ControlDeck.tsx      # big red SNOOZE + collapsed "Optional chaos"
│   │   ├── CoverageStrip.tsx    # Day 1–12 primitive coverage chips
│   │   ├── ImpactScorecard.tsx  # live before → after outcomes strip
│   │   ├── ChecklistModal.tsx   # 12-day primitive verification checklist
│   │   ├── MachineMap.tsx       # interactive SVG/HTML workflow schematic + lanes
│   │   ├── StationInspector.tsx # primitive docs, config, evidence log drawer
│   │   ├── EventStream.tsx      # live Postgres event log
│   │   ├── PayloadBay.tsx       # payoff: persona roast, coffee, briefing, nuclear draft
│   │   ├── ExperimentPanel.tsx  # persona eval leaderboard + this run's scores
│   │   ├── HistoryPanel.tsx     # archived runs
│   │   ├── ProofDock.tsx        # docked proof-of-life challenge + nuclear banner
│   │   ├── TourModal.tsx        # 60-second walkthrough
│   │   ├── ApartmentScene.tsx   # animated room (CSS, live device state + pose logic)
│   │   ├── ScenePerson.tsx      # inline-SVG sleeper: sleep → sit → walk → desk
│   │   └── Icon.tsx             # inline SVG icon set
│   └── api/
│       ├── inngest/route.ts     # Inngest serve endpoint
│       ├── session/route.ts     # POST create anonymous session
│       ├── session/[id]/route.ts# GET polled state (?wave= for archived runs)
│       ├── snooze/route.ts      # POST → butler/snooze.pressed
│       ├── im-up/route.ts       # POST → butler/protocol.cancelled
│       └── proof/route.ts       # POST → butler/proof.submitted
├── inngest/
│   ├── client.ts                # Inngest client (v4) + scoreMiddleware()
│   ├── events.ts                # typed events (eventType + zod, invoke())
│   └── functions/               # the 5 functions
├── db/
│   ├── client.ts                # pg pool (globalThis-cached)
│   └── queries.ts               # sessions / timeline_events / runs / eval_runs queries
└── lib/
    ├── types.ts                 # shared types + timing constants
    ├── primitives.ts            # 12 primitives + docs/config/why metadata
    ├── runModel.ts              # derives station/lane/progress state from timeline events
    ├── personas.ts              # canned roasts + deterministic eval scorer
    ├── scenario.ts              # scenarios, department tasks, Nuclear Option drafts
    ├── runLink.ts               # Inngest trace deep-link helper
    ├── speech.ts                # browser text-to-speech (ducks the alarm while speaking)
    └── sound.ts                 # Web Audio alarm bell, tap blips, success chime
scripts/
├── schema.sql                   # sessions, timeline_events, runs, eval_runs
├── migrate.mjs
└── seed.mjs                     # seeds ~300 eval runs for the leaderboard
```

## Data model

- **`sessions`** — `id`, `status` (`idle | mercy | running | waiting_proof | awake | nuclear | cancelled`), `scenario`, `sabotage_flags` JSONB, `persona`, `script_text`, `device_states` JSONB, `current_wave`, `run_id`, timestamps.
- **`timeline_events`** — `session_id`, `wave_id`, `primitive_day` (1–12), `step_key`, `label`, `detail`, `status` (`queued | waiting | running | retrying | done | failed | cancelled`), `meta` JSONB, `created_at`. Powers the live schematic, station inspector, event stream and primitive tracker.
- **`runs`** — archived snapshot per wave: `id` (wave id), `session_id`, `scenario`, `sabotage_flags`, `status`, `persona`, `script_text`, `device_states`, `run_id`, `outcome`, `created_at`, `updated_at`, `finished_at`. Powers the run archive and read-only historical inspection.
- **`eval_runs`** — `session_id`, `persona`, `script_text`, `tone_score`, `woke_up`, `wake_time_ms`, `seeded`, `resolved`, `created_at`. Powers the global persona leaderboard; only resolved outcomes (awake or timed-out nuclear) are counted, so in-progress and cancelled runs never skew the rates.
