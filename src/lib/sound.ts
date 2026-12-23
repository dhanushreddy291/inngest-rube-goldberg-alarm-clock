/**
 * Synthesized alarm + UI sounds — zero audio assets, pure Web Audio API.
 *
 * Browsers keep an AudioContext suspended until a user gesture, so the SNOOZE
 * button (and unmute toggle) call unlockAudio() from inside the click handler.
 */

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let alarmBus: GainNode | null = null;

let enabled = true;
let ringing = false;
let ducked = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const CYCLE_MS = 1500;
const ALARM_GAIN = 0.15;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    // The alarm gets its own bus so it can fade in/out and duck under TTS.
    alarmBus = ctx.createGain();
    alarmBus.gain.value = 0;

    // Soften the square-wave edge so the ring is bright but not piercing.
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 2400;
    lowpass.Q.value = 0.7;

    alarmBus.connect(lowpass);
    lowpass.connect(master);
  } catch {
    ctx = null;
    return null;
  }
  return ctx;
}

/**
 * Must be called from inside a user gesture (click / keydown). Resumes the
 * AudioContext and plays a silent sample so mobile Safari actually unlocks.
 */
export async function unlockAudio(): Promise<void> {
  const c = getCtx();
  if (!c) return;
  try {
    if (c.state !== "running") await c.resume();
    const kick = c.createBufferSource();
    kick.buffer = c.createBuffer(1, 1, 22050);
    kick.connect(c.destination);
    kick.start(0);
  } catch {
    /* audio is best-effort */
  }
}

interface ToneOpts {
  freq: number;
  at: number;
  dur: number;
  gain: number;
  type?: OscillatorType;
  glideTo?: number;
}

function tone(c: AudioContext, dest: AudioNode, opts: ToneOpts): void {
  const { freq, at, dur, gain, type = "triangle", glideTo } = opts;
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + dur);

  const peak = Math.max(0.0002, gain);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  env.gain.setValueAtTime(peak, at + Math.max(0.02, dur - 0.035));
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  osc.connect(env);
  env.connect(dest);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function applyAlarmLevel(): void {
  if (!ctx || !alarmBus) return;
  const now = ctx.currentTime;
  const target = ringing && enabled ? (ducked ? 0.2 : 1) : 0;
  try {
    alarmBus.gain.cancelScheduledValues(now);
    alarmBus.gain.setTargetAtTime(target, now, target === 0 ? 0.035 : 0.015);
  } catch {
    alarmBus.gain.value = target;
  }
}

function scheduleCycle(): void {
  if (!ctx || !alarmBus) return;
  const start = ctx.currentTime + 0.04;
  // Classic "dee-doo ×4" digital alarm clock, then a breath of silence.
  for (let i = 0; i < 4; i++) {
    const t = start + i * 0.24;
    tone(ctx, alarmBus, {
      freq: 880,
      at: t,
      dur: 0.09,
      gain: ALARM_GAIN,
      type: "square",
    });
    tone(ctx, alarmBus, {
      freq: 1174.66,
      at: t + 0.105,
      dur: 0.09,
      gain: ALARM_GAIN * 0.9,
      type: "square",
    });
  }
}

function tick(): void {
  if (!ringing) return;
  scheduleCycle();
  timer = setTimeout(tick, CYCLE_MS);
}

/** Start the looping alarm ring (idempotent). */
export function startAlarm(): void {
  if (ringing) return;
  const c = getCtx();
  if (!c || !enabled) return;
  if (c.state === "suspended") void c.resume().catch(() => undefined);
  ringing = true;
  applyAlarmLevel();
  scheduleCycle();
  if (timer) clearTimeout(timer);
  timer = setTimeout(tick, CYCLE_MS);
}

/** Stop the alarm ring and fade it out (idempotent). */
export function stopAlarm(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (!ringing) return;
  ringing = false;
  applyAlarmLevel();
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  if (!on) {
    stopAlarm();
  } else {
    applyAlarmLevel();
  }
}

export function isSoundEnabled(): boolean {
  return enabled;
}

/** Lower the alarm while the butler is speaking, so TTS stays intelligible. */
export function setAlarmDucked(on: boolean): void {
  if (ducked === on) return;
  ducked = on;
  applyAlarmLevel();
}

/** Short rising "boop" on each SNOOZE tap — pitch climbs with the burst. */
export function playTap(count: number): void {
  const c = getCtx();
  if (!c || !enabled || !master) return;
  if (c.state === "suspended") void c.resume().catch(() => undefined);
  const step = Math.min(Math.max(count, 1), 6);
  const freq = 520 + step * 55;
  tone(c, master, {
    freq,
    at: c.currentTime + 0.005,
    dur: 0.07,
    gain: 0.11,
    type: "triangle",
    glideTo: freq * 1.5,
  });
}

/** Gentle ascending chime when proof of life is accepted (status → awake). */
export function playChime(): void {
  const c = getCtx();
  if (!c || !enabled || !master) return;
  if (c.state === "suspended") void c.resume().catch(() => undefined);
  const start = c.currentTime + 0.02;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    tone(c, master!, {
      freq,
      at: start + i * 0.085,
      dur: 0.42,
      gain: 0.12,
      type: "triangle",
    });
  });
}
