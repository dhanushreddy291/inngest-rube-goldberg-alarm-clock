import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local first.");
  process.exit(1);
}

const isLocal = /localhost|127\.0\.0\.1/.test(url);
const client = new pg.Client({
  connectionString: url,
  ssl: isLocal ? undefined : { rejectUnauthorized: false },
});

// Seeded "prior visitors" so the eval leaderboard looks alive from the first visit.
// Rates tell the story: the Drill Sergeant actually gets people out of bed.
const SEED = [
  { persona: "distinguished", attempts: 104, rate: 0.56 },
  { persona: "passive_aggressive", attempts: 98, rate: 0.67 },
  { persona: "drill_sergeant", attempts: 111, rate: 0.79 },
];

const SCRIPTS = {
  distinguished: "Good morning. It would be my distinct pleasure to escort you into the day.",
  passive_aggressive: "Oh, wonderful, you're awake. I only waited forty-five minutes.",
  drill_sergeant: "UP! UP! UP! Feet on the floor, soldier — MOVE!",
};

await client.connect();
const existing = await client.query("select count(*)::int as n from eval_runs where seeded = true");
if (existing.rows[0].n > 0) {
  console.log(`✓ leaderboard already seeded (${existing.rows[0].n} rows) — skipping`);
  await client.end();
  process.exit(0);
}

let inserted = 0;
for (const { persona, attempts, rate } of SEED) {
  const wakeups = Math.round(attempts * rate);
  const values = [];
  const params = [];
  for (let i = 0; i < attempts; i++) {
    const woke = i < wakeups;
    const wakeTimeMs = woke ? 2500 + Math.floor(Math.random() * 13500) : null;
    const base = params.length;
    params.push(
      persona,
      SCRIPTS[persona],
      80 + Math.floor(Math.random() * 16),
      woke,
      wakeTimeMs,
    );
    values.push(
      `(null, $${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, true, true, now() - ($${base + 6} || ' minutes')::interval)`,
    );
    params.push(String(Math.floor(Math.random() * 60 * 24 * 14)));
  }
  await client.query(
    `insert into eval_runs (session_id, persona, script_text, tone_score, woke_up, wake_time_ms, seeded, resolved, created_at) values ${values.join(", ")}`,
    params,
  );
  inserted += attempts;
}

await client.end();
console.log(`✓ seeded ${inserted} eval runs`);
