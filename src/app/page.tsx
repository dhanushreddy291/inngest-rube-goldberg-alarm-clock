"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChecklistModal } from "./components/ChecklistModal";
import { ControlDeck, type CountdownInfo } from "./components/ControlDeck";
import { CoverageStrip } from "./components/CoverageStrip";
import { EventStream } from "./components/EventStream";
import { ExperimentPanel } from "./components/ExperimentPanel";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { HeroScene } from "./components/HeroScene";
import { HistoryPanel } from "./components/HistoryPanel";
import { Icon } from "./components/Icon";
import { ImpactScorecard } from "./components/ImpactScorecard";
import { MachineMap } from "./components/MachineMap";
import { PayloadBay } from "./components/PayloadBay";
import { ProofDock, NuclearBanner } from "./components/ProofDock";
import { StartHere } from "./components/StartHere";
import { StationInspector } from "./components/StationInspector";
import { TourModal } from "./components/TourModal";
import {
  buildStations,
  buildTaskLanes,
  progressOf,
  SESSION_STATUS_LABEL,
} from "@/lib/runModel";
import { runLink } from "@/lib/runLink";
import { SCENARIOS } from "@/lib/scenario";
import { primeSpeech, speak, stopSpeaking } from "@/lib/speech";
import {
  playChime,
  playTap,
  setSoundEnabled,
  startAlarm,
  stopAlarm,
  unlockAudio,
} from "@/lib/sound";
import {
  DEBOUNCE_MS,
  MERCY_MS,
  PROOF_TIMEOUT_MS,
  asProofQuestion,
  initialDeviceStates,
  type SabotageFlags,
  type Scenario,
  type SessionRow,
  type SessionStateResponse,
  type SessionStatus,
  type TimelineEvent,
} from "@/lib/types";

const POLL_ACTIVE_MS = 400; // run in flight or taps pending
const POLL_IDLE_MS = 3000; // idle heartbeat
const POLL_DRAIN_MS = 600; // terminal: trailing event/eval writes land, then stop
// Keep draining after a terminal status: if proof is solved quickly, the
// throttled department queue + 5s batch can finish up to ~10s after "awake".
const DRAIN_WINDOW_MS = 15000;
const TERMINAL_STATUSES: ReadonlySet<SessionStatus> = new Set(["awake", "nuclear", "cancelled"]);
// Keep taps inside the same wave only while the server debounce is still open.
const TAP_BURST_MS = DEBOUNCE_MS - 100;
const ACTIVE_STATUSES: SessionStatus[] = ["mercy", "running", "waiting_proof"];

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function initialData(session: SessionRow): SessionStateResponse {
  return {
    session,
    timeline: [],
    liveTimeline: [],
    leaderboard: [],
    runs: [],
    viewedRun: null,
    now: Date.now(),
  };
}

/**
 * Deterministic idle snapshot so the whole page — apartment scene, machine map
 * and payoff panels — paints on the very first frame instead of popping in
 * after POST /api/session and the first poll.
 */
function placeholderData(): SessionStateResponse {
  return {
    session: {
      id: "",
      status: "idle",
      scenario: "boss_meeting",
      sabotage_flags: { flakyWifi: false, emptyTank: true, coldBoiler: false },
      persona: null,
      script_text: null,
      device_states: initialDeviceStates(),
      current_wave: null,
      run_id: null,
      created_at: "",
      updated_at: "",
    },
    timeline: [],
    liveTimeline: [],
    leaderboard: [],
    runs: [],
    viewedRun: null,
    now: 0,
  };
}

function latestEvent(
  timeline: TimelineEvent[],
  predicate: (e: TimelineEvent) => boolean,
): TimelineEvent | undefined {
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (predicate(timeline[i])) return timeline[i];
  }
  return undefined;
}

function fmtClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function Home() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [data, setData] = useState<SessionStateResponse | null>(() => placeholderData());
  const [loadError, setLoadError] = useState<string | null>(null);

  const [soundOn, setSoundOn] = useState(true);
  const [scenario, setScenario] = useState<Scenario>("boss_meeting");
  const [sabotage, setSabotage] = useState<SabotageFlags>({
    flakyWifi: false,
    emptyTank: true,
    coldBoiler: false,
  });

  const [tap, setTap] = useState<{ waveId: string | null; count: number }>({
    waveId: null,
    count: 0,
  });
  const tapRef = useRef<{ waveId: string | null; count: number; lastTapAt: number }>({
    waveId: null,
    count: 0,
    lastTapAt: 0,
  });
  const snoozeQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  // Invalidates queued tap POSTs when the run is cancelled or the session resets.
  const snoozeGenRef = useRef(0);

  const [now, setNow] = useState<number>(() => Date.now());
  const offsetRef = useRef(0);

  const [viewedWave, setViewedWave] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [nuclearDismissed, setNuclearDismissed] = useState(false);

  const [proofInput, setProofInput] = useState("");
  const [proofError, setProofError] = useState(false);
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [proofAccepted, setProofAccepted] = useState(false);
  const proofErrorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastWaveRef = useRef<string | null>(null);
  const spokenKeyRef = useRef<string | null>(null);

  const statusRef = useRef<SessionStatus>("idle");
  const pollLivenessRef = useRef<"fast" | "slow" | "stopped">("fast");
  const [pollKick, setPollKick] = useState(0);

  // ── Create an anonymous session on first load ───────────────────────────
  const startSession = useCallback(async () => {
    try {
      snoozeGenRef.current += 1;
      stopSpeaking();
      const res = await fetch("/api/session", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      lastWaveRef.current = null;
      spokenKeyRef.current = null;
      tapRef.current = { waveId: null, count: 0, lastTapAt: 0 };
      setTap({ waveId: null, count: 0 });
      setViewedWave(null);
      setSelectedDay(null);
      setNuclearDismissed(false);
      setProofInput("");
      setProofError(false);
      setProofSubmitting(false);
      setProofAccepted(false);
      setSessionId(json.sessionId as string);
      statusRef.current = (json.session as SessionRow).status;
      setData(initialData(json.session as SessionRow));
      setLoadError(null);
    } catch {
      setLoadError(
        "Could not create a session. Is Postgres running and DATABASE_URL set?",
      );
    }
  }, []);

  useEffect(() => {
    void startSession();
  }, [startSession]);

  // ── Adaptive polling ────────────────────────────────────────────────────
  // 400ms while a run is live or taps are pending, ~3s when idle, a short
  // drain after a terminal status (the orchestrator flips status before the
  // final timeline event + eval row land), then zero requests. Taps, "I'm up"
  // and history selection restart the loop via pollKick / deps.
  useEffect(() => {
    if (!sessionId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let prevStatus: SessionStatus | null = null;
    let drainUntil = 0;

    const load = async () => {
      try {
        const url = `/api/session/${sessionId}${
          viewedWave ? `?wave=${encodeURIComponent(viewedWave)}` : ""
        }`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const json: SessionStateResponse = await res.json();
        if (stopped) return;
        statusRef.current = json.session.status;
        offsetRef.current = json.now - Date.now();
        setData(json);
        setLoadError(null);
      } catch {
        // transient network hiccup — keep polling
      }
    };

    const onVisible = () => {
      if (document.hidden || stopped) return;
      document.removeEventListener("visibilitychange", onVisible);
      void tick();
    };

    const tick = async () => {
      if (stopped) return;
      if (document.hidden) {
        // Hidden tab: nothing to animate. Pause and resume on focus.
        pollLivenessRef.current = "slow";
        document.addEventListener("visibilitychange", onVisible);
        return;
      }

      await load();
      if (stopped) return;

      const status = statusRef.current;
      if (TERMINAL_STATUSES.has(status)) {
        const firstLook = prevStatus === null;
        if (prevStatus !== status) {
          prevStatus = status;
          drainUntil = Date.now() + DRAIN_WINDOW_MS;
        }
        // Browsing static history after the run settled: one load is enough.
        if (firstLook && viewedWave) {
          pollLivenessRef.current = "stopped";
          return;
        }
        if (Date.now() >= drainUntil) {
          pollLivenessRef.current = "stopped";
          return;
        }
        pollLivenessRef.current = "fast";
        timer = setTimeout(tick, POLL_DRAIN_MS);
        return;
      }

      const fast = Boolean(tapRef.current.waveId) || ACTIVE_STATUSES.includes(status);
      pollLivenessRef.current = fast ? "fast" : "slow";
      timer = setTimeout(tick, fast ? POLL_ACTIVE_MS : POLL_IDLE_MS);
    };

    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sessionId, viewedWave, pollKick]);


  // ── Smooth 100ms local ticker only while a countdown is visible ─────────
  const tickerStatus = data?.session.status;
  useEffect(() => {
    if (tickerStatus !== "mercy" && tickerStatus !== "waiting_proof") return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [tickerStatus]);

  const session = data?.session;
  const liveStatus: SessionStatus = session?.status ?? "idle";
  const liveWave = session?.current_wave ?? null;
  const liveTimeline = data?.liveTimeline ?? [];
  const displayTimeline = data?.timeline ?? [];
  const effectiveLiveWave = liveWave ?? data?.runs[0]?.id ?? null;

  const viewingHistory = Boolean(viewedWave && effectiveLiveWave !== viewedWave);
  const displayRun = viewingHistory
    ? (data?.viewedRun?.id === viewedWave
        ? data.viewedRun
        : (data?.runs.find((r) => r.id === viewedWave) ?? null))
    : null;

  const displayStatus: SessionStatus = displayRun?.status ?? liveStatus;
  const displayDevices = displayRun?.device_states ?? session?.device_states;
  const displayPersona = displayRun?.persona ?? session?.persona ?? null;
  const displayScript = displayRun?.script_text ?? session?.script_text ?? null;
  const displayScenario: Scenario =
    displayRun?.scenario ?? (liveStatus === "idle" ? scenario : (session?.scenario ?? scenario));
  const displayRunId = displayRun?.run_id ?? session?.run_id ?? null;
  const traceHref = displayRunId ? runLink(displayRunId) : null;

  const displayStations = useMemo(
    () => buildStations(displayTimeline, displayStatus),
    [displayTimeline, displayStatus],
  );
  const displayLanes = useMemo(
    () => buildTaskLanes(displayTimeline, displayScenario, displayStatus),
    [displayTimeline, displayScenario, displayStatus],
  );
  const progress = useMemo(() => progressOf(displayStations), [displayStations]);

  // ── Reset per-wave UI state when a new live wave starts ─────────────────
  useEffect(() => {
    if (liveWave === lastWaveRef.current) return;
    lastWaveRef.current = liveWave;
    setNuclearDismissed(false);
    setProofInput("");
    setProofError(false);
    setProofSubmitting(false);
    setProofAccepted(false);
  }, [liveWave]);

  // ── Auto-speak the live persona roast once per wave ─────────────────────
  const liveScript = session?.script_text ?? null;
  const livePersona = session?.persona ?? null;
  useEffect(() => {
    if (!liveScript) return;
    const key = `${liveWave}:${livePersona}`;
    if (spokenKeyRef.current === key) return;
    spokenKeyRef.current = key;
    speak(liveScript, livePersona);
  }, [liveScript, livePersona, liveWave]);

  // ── Derived live controls ───────────────────────────────────────────────
  const serverNow = now + offsetRef.current;
  const ready = Boolean(sessionId && data);
  const liveActive = ACTIVE_STATUSES.includes(liveStatus);

  const liveSnoozeEvent = latestEvent(
    liveTimeline,
    (e) => e.primitive_day === 8 && e.step_key === "snooze",
  );
  const debounceRunning = liveStatus === "mercy" && liveSnoozeEvent?.status === "running";

  let canSnooze = false;
  if (ready) {
    if (liveStatus === "idle" || liveStatus === "awake" || liveStatus === "nuclear" || liveStatus === "cancelled") {
      canSnooze = true;
    } else if (debounceRunning) {
      canSnooze = true;
    }
  }
  const configLocked = liveActive;

  let countdown: CountdownInfo | null = null;
  if (!viewingHistory && liveStatus === "mercy") {
    const day5 = latestEvent(
      liveTimeline,
      (e) => e.primitive_day === 5 && e.step_key === "mercy",
    );
    if (liveSnoozeEvent?.status === "running") {
      const ms = Date.parse(liveSnoozeEvent.created_at) + DEBOUNCE_MS - serverNow;
      countdown = {
        label: "Debounce window · collapsing snooze taps",
        ms: Math.max(0, ms),
        total: DEBOUNCE_MS,
      };
    } else if (day5?.status === "running") {
      const ms = Date.parse(day5.created_at) + MERCY_MS - serverNow;
      countdown = {
        label: "Mercy window · butler waits to see if you're really up",
        ms: Math.max(0, ms),
        total: MERCY_MS,
      };
    }
  }

  const liveProofEvent = latestEvent(
    liveTimeline,
    (e) => e.primitive_day === 4 && e.step_key === "proof" && e.status === "waiting",
  );
  // The question lives in the arm-proof timeline event's meta — generated by
  // the orchestrator per run, so the client never knows the answer.
  const liveProofQuestion = liveProofEvent ? asProofQuestion(liveProofEvent.meta) : null;
  const proofStartedAt = liveProofEvent ? Date.parse(liveProofEvent.created_at) : null;
  const proofRemainingMs =
    proofStartedAt !== null && Number.isFinite(proofStartedAt)
      ? proofStartedAt + PROOF_TIMEOUT_MS - serverNow
      : PROOF_TIMEOUT_MS;

  const inspectorStation =
    selectedDay !== null
      ? (displayStations.find((s) => s.def.day === selectedDay) ?? null)
      : null;

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleSnooze = () => {
    if (!sessionId || !data || !canSnooze) return;
    if (liveStatus === "waiting_proof" || liveStatus === "running") return;
    if (liveStatus === "mercy" && !debounceRunning) return;

    const t = Date.now();
    const prev = tapRef.current;
    let waveId = prev.waveId;
    let count = prev.count;

    const burstActive = Boolean(prev.waveId) && t - prev.lastTapAt <= TAP_BURST_MS;
    const terminalStatus =
      liveStatus === "awake" || liveStatus === "nuclear" || liveStatus === "cancelled";
    // A finished wave keeps its id in sessions.current_wave. Only then does a
    // terminal status mean "start a fresh wave"; otherwise it may just be a
    // stale poll from before our first optimistic tap landed.
    const finishedSameWave = Boolean(prev.waveId) && prev.waveId === liveWave && terminalStatus;
    const serverMovedOn = Boolean(liveWave) && prev.waveId !== liveWave && liveStatus === "mercy";
    const startNew = !prev.waveId || !burstActive || finishedSameWave || serverMovedOn;
    if (startNew) {
      waveId = makeId();
      count = 0;
      setProofInput("");
      setProofError(false);
      setProofAccepted(false);
      setProofSubmitting(false);
      setNuclearDismissed(false);
    }
    count += 1;
    tapRef.current = { waveId, count, lastTapAt: t };
    setTap({ waveId, count });
    // Restart the poller if it went quiet (idle heartbeat or stopped after a
    // finished wave) so the debounce → mercy transition is picked up fast.
    if (pollLivenessRef.current !== "fast") setPollKick((k) => k + 1);

    if (soundOn) {
      void unlockAudio();
      primeSpeech();
    }
    playTap(count);

    if (viewedWave) setViewedWave(null);

    const payload = JSON.stringify({
      sessionId,
      waveId,
      tapCount: count,
      scenario,
      sabotage,
    });

    // Serialize posts so tap counts reach the server in order.
    const gen = snoozeGenRef.current;
    snoozeQueueRef.current = snoozeQueueRef.current
      .then(() => {
        if (snoozeGenRef.current !== gen) return;
        return fetch("/api/snooze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });
      })
      .catch(() => undefined);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      void unlockAudio();
      primeSpeech();
    } else {
      stopSpeaking();
    }
  };

  const handleImUp = () => {
    if (!sessionId) return;
    stopSpeaking();
    snoozeGenRef.current += 1;
    tapRef.current = { waveId: null, count: 0, lastTapAt: 0 };
    setTap({ waveId: null, count: 0 });
    if (pollLivenessRef.current !== "fast") setPollKick((k) => k + 1);
    void fetch("/api/im-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    }).catch(() => undefined);
  };

  const handleNewSession = () => {
    const previousSessionId = sessionId;
    if (previousSessionId) {
      // Don't leave an abandoned run burning in the background after Reset.
      // /api/im-up is a no-op when the session is not active.
      void fetch("/api/im-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: previousSessionId }),
      }).catch(() => undefined);
    }
    void startSession();
  };

  const flashProofError = () => {
    setProofError(true);
    setProofInput("");
    if (proofErrorTimer.current) clearTimeout(proofErrorTimer.current);
    proofErrorTimer.current = setTimeout(() => setProofError(false), 650);
  };

  const handleProofSubmit = async () => {
    if (!sessionId || !data || proofSubmitting || proofAccepted) return;
    const value = Number(proofInput);
    if (proofInput.trim() === "" || !Number.isFinite(value)) {
      flashProofError();
      return;
    }
    setProofSubmitting(true);
    try {
      const res = await fetch("/api/proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          waveId: data.session.current_wave ?? tap.waveId ?? "",
          answer: value,
        }),
      });
      if (res.ok) {
        setProofAccepted(true);
        // Scroll to the apartment so the sleeper's walk to the computer is visible.
        setTimeout(() => {
          document.getElementById("output-bay")?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 250);
      } else {
        setProofSubmitting(false);
        if (res.status === 422) flashProofError();
      }
    } catch {
      setProofSubmitting(false);
    }
  };

  const handleSelectDay = (day: number) => {
    setSelectedDay(day);
  };

  const handleSelectRun = (waveId: string | null) => {
    setViewedWave(waveId);
    setSelectedDay(null);
    setNuclearDismissed(false);
    requestAnimationFrame(() => {
      document.getElementById("machine")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleOpenHistory = () => {
    document.getElementById("run-archive")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // ── Ring the alarm while the live protocol is active ────────────────────
  const alarmActive = soundOn && liveActive;
  useEffect(() => {
    if (!alarmActive) {
      stopAlarm();
      return;
    }
    startAlarm();
    return () => stopAlarm();
  }, [alarmActive]);

  // ── Success chime when the live wake-up is confirmed ────────────────────
  const prevStatusRef = useRef<SessionStatus>("idle");
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = liveStatus;
    if (!soundOn) return;
    if (liveStatus === "awake" && prev !== "awake") playChime();
  }, [liveStatus, soundOn]);

  return (
    <div className="app">
      <Header
        status={displayStatus}
        sessionId={sessionId}
        runId={displayRunId}
        runLink={traceHref}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
        onNewSession={handleNewSession}
        onOpenTour={() => setTourOpen(true)}
        onOpenHistory={handleOpenHistory}
        runCount={data?.runs.length ?? 0}
        viewingHistory={viewingHistory}
        onBackToLive={() => handleSelectRun(null)}
      />

      <main>
        <section className="hero-zone" aria-label="Start here">
          <div className="hero-left">
            <Hero
              status={displayStatus}
              scenarioLabel={SCENARIOS[displayScenario]?.shortLabel ?? displayScenario}
              priorityNote={
                displayScenario === "sunday" ? "0 · no critical tasks" : "120 · Boss Meeting Alert"
              }
              viewingHistory={viewingHistory}
            />

            <StartHere
              status={displayStatus}
              viewingHistory={viewingHistory}
              onOpenTour={() => setTourOpen(true)}
              onOpenChecklist={() => setChecklistOpen(true)}
            />

            {loadError && (
              <div className="error-banner" role="alert">
                <Icon name="alert" size={16} />
                <span>{loadError}</span>
                <button type="button" className="mini-btn" onClick={() => void startSession()}>
                  Retry
                </button>
              </div>
            )}

            <ControlDeck
              scenario={scenario}
              sabotage={sabotage}
              status={viewingHistory ? displayStatus : liveStatus}
              liveActive={liveActive}
              locked={configLocked}
              snoozeDisabled={!canSnooze}
              ready={ready}
              tapCount={tap.count}
              countdown={countdown}
              onScenario={setScenario}
              onSabotage={(key, value) => setSabotage((prev) => ({ ...prev, [key]: value }))}
              onSnooze={handleSnooze}
              onImUp={handleImUp}
            />
          </div>

          {displayDevices && (
            <HeroScene
              devices={displayDevices}
              status={displayStatus}
              scenario={displayScenario}
              proofQuestion={liveProofQuestion}
            />
          )}
        </section>

        <section className="panel machine-panel" id="machine" aria-label="Workflow machine">
          <div className="machine-head">
            <div className="machine-head-left">
              <div className="panel-kicker">Inside the Rube Goldberg machine</div>
              <h2 className="panel-title">The machine</h2>
              <p className="machine-sub">
                Click any box to see what it does, its config and its execution evidence.
              </p>
            </div>
            <div className="machine-head-right">
              {viewingHistory && displayRun && (
                <span className="history-banner">
                  <Icon name="history" size={13} />
                  Viewing archived run · {fmtClock(displayRun.created_at)}
                </span>
              )}
              <div className="machine-progress">
                <div className="machine-progress-num">
                  <strong>{progress.fired}</strong>
                  <span>/ 12 primitives fired</span>
                </div>
                {/* progress bar fills as real primitives fire */}
                <div className="machine-progress-track">
                  <div
                    className="machine-progress-fill"
                    style={{ width: `${(progress.fired / progress.total) * 100}%` }}
                  />
                </div>
                <div className="machine-progress-sub">
                  {progress.finished}/12 finished ·{" "}
                  {viewingHistory
                    ? `archived ${SESSION_STATUS_LABEL[displayStatus]}`
                    : SESSION_STATUS_LABEL[liveStatus]}
                </div>
              </div>
            </div>
          </div>

          <CoverageStrip
            stations={displayStations}
            selectedDay={selectedDay}
            onSelectDay={handleSelectDay}
          />

          {!viewingHistory && progress.fired === 0 && (
            <div className="machine-idle-hint">
              <span className="machine-idle-arrow" aria-hidden="true">
                ↑
              </span>
              <span>
                <strong>Nothing has run yet.</strong> Press the big red <strong>SNOOZE</strong>{" "}
                button above — this whole contraption lights up as Inngest steps execute.
              </span>
            </div>
          )}

          <ImpactScorecard
            lanes={displayLanes}
            timeline={displayTimeline}
            status={displayStatus}
            scenario={displayScenario}
            onSelectDay={handleSelectDay}
          />

          <div className="legend-row" aria-label="Node state legend">
            {(
              [
                ["idle", "Standby"],
                ["queued", "Queued"],
                ["waiting", "Waiting"],
                ["running", "Running"],
                ["retrying", "Retrying"],
                ["done", "Done"],
                ["failed", "Failed"],
                ["cancelled", "Cancelled"],
              ] as const
            ).map(([state, label]) => (
              <span key={state} className={`legend-item state-${state}`}>
                <i className="led" />
                {label}
              </span>
            ))}
          </div>

          {displayDevices && (
            <MachineMap
              stations={displayStations}
              lanes={displayLanes}
              timeline={displayTimeline}
              status={displayStatus}
              devices={displayDevices}
              selectedDay={selectedDay}
              onSelectDay={handleSelectDay}
            />
          )}
        </section>

        {displayDevices && (
          <PayloadBay
            devices={displayDevices}
            status={displayStatus}
            persona={displayPersona}
            script={displayScript}
            scenario={displayScenario}
            soundOn={soundOn}
          />
        )}

        <div className="lower-grid">
          <EventStream
            timeline={displayTimeline}
            sessionStatus={displayStatus}
            onSelectDay={handleSelectDay}
          />
          <div className="lower-side">
            <ExperimentPanel
              leaderboard={data?.leaderboard ?? []}
              currentPersona={displayPersona}
              scenario={displayScenario}
              status={displayStatus}
              timeline={displayTimeline}
            />
            <HistoryPanel
              runs={data?.runs ?? []}
              currentWave={effectiveLiveWave}
              viewedWave={viewingHistory ? viewedWave : null}
              onSelect={handleSelectRun}
            />
          </div>
        </div>

        <footer className="footer">
          <span>
            Built for Inngest <b>12 Days of [Weird] Workflows</b> · Next.js + Inngest v4 + Postgres
          </span>
        </footer>
      </main>

      {liveStatus === "waiting_proof" && (
        <ProofDock
          question={liveProofQuestion}
          remainingMs={proofRemainingMs}
          input={proofInput}
          onInput={setProofInput}
          onSubmit={handleProofSubmit}
          error={proofError}
          submitting={proofSubmitting}
          accepted={proofAccepted}
        />
      )}

      {liveStatus === "nuclear" && !nuclearDismissed && session?.device_states.nuclear && (
        <NuclearBanner
          draft={session.device_states.nuclear}
          onDismiss={() => setNuclearDismissed(true)}
        />
      )}

      <StationInspector
        station={inspectorStation}
        sessionStatus={displayStatus}
        traceHref={traceHref}
        onClose={() => setSelectedDay(null)}
      />

      <TourModal open={tourOpen} onClose={() => setTourOpen(false)} />
      <ChecklistModal
        open={checklistOpen}
        onClose={() => setChecklistOpen(false)}
        onSelectDay={handleSelectDay}
      />
    </div>
  );
}
