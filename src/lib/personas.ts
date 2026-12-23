import type { PersonaId, Scenario } from "./types";

export interface PersonaDef {
  id: PersonaId;
  name: string;
  tagline: string;
  emoji: string;
  color: string;
  speech: { rate: number; pitch: number };
}

export const PERSONA_ORDER: PersonaId[] = [
  "distinguished",
  "passive_aggressive",
  "drill_sergeant",
];

export const PERSONAS: Record<PersonaId, PersonaDef> = {
  distinguished: {
    id: "distinguished",
    name: "Distinguished",
    tagline: "Dry British wit, velvet delivery",
    emoji: "🎩",
    color: "#fbbf24",
    speech: { rate: 0.95, pitch: 0.85 },
  },
  passive_aggressive: {
    id: "passive_aggressive",
    name: "Passive-Aggressive",
    tagline: "Polite barbs, maximum guilt",
    emoji: "🙂",
    color: "#a78bfa",
    speech: { rate: 1.0, pitch: 1.05 },
  },
  drill_sergeant: {
    id: "drill_sergeant",
    name: "Drill Sergeant",
    tagline: "Loud, relentless, effective",
    emoji: "🪖",
    color: "#fb7185",
    speech: { rate: 1.15, pitch: 1.2 },
  },
};

/** Canned persona roasts — instant, deterministic and API-key free. */
export const SCRIPTS: Record<PersonaId, Record<Scenario, string>> = {
  distinguished: {
    sunday:
      "Good morning. It is Sunday, and the only appointment on your calendar is with your own better judgment. Your espresso is being prepared, the curtains are considering opening, and I would be delighted if you joined the day before noon.",
    boss_meeting:
      "Good morning. The 8:30 presentation with your boss is in ninety minutes. I have taken the liberty of opening the curtains, warming the room, and preparing a coffee that is significantly more prepared than your slides. Shall we?",
  },
  passive_aggressive: {
    sunday:
      "Oh, wonderful, you're awake. I only waited forty-five minutes. The espresso machine has been sitting there, empty, like my patience. Do get up whenever it's convenient.",
    boss_meeting:
      "Good morning! Your 8:30 presentation is approaching, but please, take your time. It's not as if your boss is waiting, or as if I already opened the blinds and made the coffee while you hit snooze. Again.",
  },
  drill_sergeant: {
    sunday:
      "LIGHTS ON, SOLDIER! Sunday is not a synonym for surrender! Feet on the floor, curtains open, espresso down the hatch — MOVE!",
    boss_meeting:
      "UP! UP! UP! You have an 8:30 presentation and a boss who does not accept 'I was sleepy' as a slide! Blinds are open, coffee is brewing, MOVE IT!",
  },
};

// Persona selection happens in Inngest via group.experiment() in the
// orchestrator (variant names match PersonaId), not with Math.random().
export interface ScriptScore {
  toneScore: number;
  relevanceScore: number;
  score: number;
  rationale: string;
}

/**
 * Deterministic eval scorer: checks that the roast matches the persona's tone
 * and actually references the morning scenario. Feeds the eval_runs table.
 */
export function scoreScript(persona: PersonaId, scenario: Scenario, script: string): ScriptScore {
  const boss = scenario === "boss_meeting";

  // Relevance: does the roast acknowledge what kind of morning this is?
  let relevance = 70;
  if (boss) {
    if (/8:30|presentation|boss|meeting/i.test(script)) relevance += 18;
    if (/slide|calendar|commute|ninety minutes/i.test(script)) relevance += 12;
  } else {
    if (/sunday/i.test(script)) relevance += 18;
    if (/calendar|brunch|curtain|espresso|day/i.test(script)) relevance += 12;
  }
  relevance = Math.min(100, relevance);

  // Tone: does the wording match the persona?
  let tone = 62;
  if (persona === "distinguished") {
    const hits = script.match(/delighted|liberty|shall|good morning|own better judgment|significantly/gi) ?? [];
    tone += hits.length * 10;
    if (/!/i.test(script)) tone -= 8;
  } else if (persona === "passive_aggressive") {
    const hits = script.match(/patience|whenever|convenient|not as if|again|oh,? wonderful|waited/gi) ?? [];
    tone += hits.length * 10;
    if (/move it|up! up!/i.test(script)) tone -= 8;
  } else {
    const caps = script.match(/\b[A-Z]{2,}\b/g) ?? [];
    const bangs = script.match(/!/g) ?? [];
    tone += Math.min(30, caps.length * 6 + bangs.length * 5);
    if (/delighted|whenever it's convenient/i.test(script)) tone -= 10;
  }
  tone = Math.max(40, Math.min(100, tone));

  const score = Math.round(tone * 0.55 + relevance * 0.45);
  return {
    toneScore: tone,
    relevanceScore: relevance,
    score,
    rationale: `tone ${tone}/100 · relevance ${relevance}/100`,
  };
}
