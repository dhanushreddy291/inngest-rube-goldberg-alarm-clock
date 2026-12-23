import { PERSONAS } from "./personas";
import { isSoundEnabled, setAlarmDucked } from "./sound";
import type { PersonaId } from "./types";

let activeUtterance: SpeechSynthesisUtterance | null = null;

/** Call once from a user gesture so mobile browsers allow speech later. */
export function primeSpeech(): void {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  try {
    window.speechSynthesis.getVoices();
    const warmup = new SpeechSynthesisUtterance(" ");
    warmup.volume = 0;
    window.speechSynthesis.speak(warmup);
  } catch {
    /* ignore */
  }
}

/** Browser text-to-speech — free, offline, zero API risk. Best-effort only. */
export function speak(text: string, persona: PersonaId | null): void {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  if (!isSoundEnabled()) return;
  try {
    window.speechSynthesis.cancel();
    activeUtterance = null;
    setAlarmDucked(false);

    const utterance = new SpeechSynthesisUtterance(text);
    const cfg = persona ? PERSONAS[persona].speech : { rate: 1, pitch: 1 };
    utterance.rate = cfg.rate;
    utterance.pitch = cfg.pitch;
    utterance.volume = 1;

    activeUtterance = utterance;
    const release = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
        setAlarmDucked(false);
      }
    };
    utterance.onstart = () => {
      if (activeUtterance === utterance) setAlarmDucked(true);
    };
    utterance.onend = release;
    utterance.onerror = release;

    window.speechSynthesis.speak(utterance);
  } catch {
    // TTS is a nice-to-have; never break the simulation over it.
  }
}

/** Cancel any in-flight speech and release the alarm duck. */
export function stopSpeaking(): void {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
  activeUtterance = null;
  setAlarmDucked(false);
}
