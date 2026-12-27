"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, Clapperboard, Loader2, Pause, Play, RotateCcw, Square, Timer } from "lucide-react";
import { Modal } from "@/components/modal";
import {
  DEFAULT_FOCUS_TARGET_MIN,
  FOCUS_TARGET_PRESETS,
  FOCUS_TIMER_STORAGE_KEY,
  createFocusTimer,
  deserializeFocusTimer,
  formatFocusClock,
  getFocusDurationMin,
  getFocusElapsedMs,
  getFocusProgressPercent,
  getFocusRemainingMs,
  getFocusTimerBadge,
  pauseFocusTimer,
  reconcileFocusTimer,
  resumeFocusTimer,
  startFocusTimer,
  stopFocusTimer,
  type FocusTimerState
} from "@/lib/focus-timer";
import { readLocalStorage, writeLocalStorage } from "@/lib/storage";

const FOCUS_PRESET_COPY: Record<number, { label: string; hint: string }> = {
  25: { label: "Sprint", hint: "Quick push" },
  50: { label: "Deep work", hint: "Solid block" },
  90: { label: "Flow", hint: "Long stretch" }
};

const DIAL_RADIUS = 86;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

function FocusDial({
  progressPercent,
  tone,
  children
}: {
  progressPercent: number;
  tone: FocusTimerState["status"];
  children: ReactNode;
}) {
  const gradientId = useId().replace(/:/g, "");
  const palette =
    tone === "finished"
      ? { from: "#34d399", to: "#a7f3d0", glow: "rgba(52,211,153,0.20)" }
      : tone === "paused"
        ? { from: "#f59e0b", to: "#fde68a", glow: "rgba(251,191,36,0.16)" }
        : { from: "#8b5cf6", to: "#f0abfc", glow: "rgba(139,92,246,0.22)" };
  const progress = tone === "idle" ? 100 : Math.min(100, Math.max(0, progressPercent));
  const dashOffset = DIAL_CIRCUMFERENCE * (1 - progress / 100);

  return (
    <div className="relative mx-auto h-[228px] w-[228px] sm:h-[244px] sm:w-[244px]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-7 rounded-full blur-3xl"
        style={{ background: palette.glow }}
      />
      <svg viewBox="0 0 200 200" className="relative h-full w-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.from} />
            <stop offset="100%" stopColor={palette.to} />
          </linearGradient>
        </defs>
        <circle
          cx="100"
          cy="100"
          r="96"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
          strokeDasharray="1.5 10.56"
          strokeLinecap="round"
        />
        <circle cx="100" cy="100" r={DIAL_RADIUS} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
        <circle
          cx="100"
          cy="100"
          r={DIAL_RADIUS}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={DIAL_CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
          style={{ opacity: tone === "idle" ? 0.38 : 1 }}
        />
      </svg>
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0 h-1.5 w-8 -translate-x-1/2 rounded-full bg-white/15"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">{children}</div>
    </div>
  );
}

function FocusTimerGlyph({ timer, now, size = 18 }: { timer: FocusTimerState; now: number; size?: number }) {
  if (timer.status === "idle") return <Timer size={size} />;
  const progress = getFocusProgressPercent(timer, now);
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  const color =
    timer.status === "finished" ? "#6ee7b7" : timer.status === "paused" ? "#fcd34d" : "#c4b5fd";

  return (
    <span className="relative inline-grid place-items-center" style={{ width: size + 4, height: size + 4 }}>
      <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="12" cy="12" r={radius} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2.2" />
        <circle
          cx="12"
          cy="12"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <Timer size={Math.max(10, size - 8)} className="relative" />
    </span>
  );
}

export type FocusTimerController = {
  timer: FocusTimerState;
  now: number;
  active: boolean;
  start: (targetMin: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: (targetMin?: number) => void;
  syncNow: () => void;
};

export function useFocusTimer(): FocusTimerController {
  const [timer, setTimer] = useState<FocusTimerState>(() => createFocusTimer());
  const [now, setNow] = useState<number>(() => Date.now());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const current = Date.now();
    const restored = deserializeFocusTimer(readLocalStorage(FOCUS_TIMER_STORAGE_KEY), current);
    if (restored) setTimer(restored);
    setNow(current);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(FOCUS_TIMER_STORAGE_KEY, JSON.stringify(timer));
  }, [hydrated, timer]);

  useEffect(() => {
    if (!hydrated || timer.status !== "running") return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      setTimer(state => reconcileFocusTimer(state, current));
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [hydrated, timer.status]);

  useEffect(() => {
    if (!hydrated) return;
    const sync = () => {
      const current = Date.now();
      setNow(current);
      setTimer(state => reconcileFocusTimer(state, current));
    };
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [hydrated]);

  const syncNow = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setTimer(state => reconcileFocusTimer(state, current));
  }, []);

  const start = useCallback((targetMin: number) => {
    const current = Date.now();
    setNow(current);
    setTimer(startFocusTimer(targetMin, current));
  }, []);

  const pause = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setTimer(state => pauseFocusTimer(state, current));
  }, []);

  const resume = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setTimer(state => resumeFocusTimer(state, current));
  }, []);

  const stop = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setTimer(state => stopFocusTimer(state, current));
  }, []);

  const reset = useCallback((targetMin?: number) => {
    setTimer(state => createFocusTimer(targetMin ?? state.targetMin));
    setNow(Date.now());
  }, []);

  return {
    timer,
    now,
    active: timer.status !== "idle",
    start,
    pause,
    resume,
    stop,
    reset,
    syncNow
  };
}

export function FocusTimerTrigger({
  timer,
  now,
  onClick,
  compact = false
}: {
  timer: FocusTimerState;
  now: number;
  onClick: () => void;
  compact?: boolean;
}) {
  const badge = getFocusTimerBadge(timer, now);
  const active = timer.status !== "idle";
  const ariaLabel = active
    ? `Focus timer: ${
        timer.status === "running"
          ? `${badge} remaining`
          : timer.status === "paused"
            ? "paused"
            : "target reached"
      }`
    : "Open focus timer";

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-all ${
          active
            ? "border-violet-400/40 bg-violet-500/15 text-violet-100 shadow-lg shadow-violet-950/15"
            : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]"
        }`}
      >
        <FocusTimerGlyph timer={timer} now={now} size={16} />
        {badge && <span className="text-[10px] font-semibold tabular-nums">{badge}</span>}
        {active && timer.status !== "finished" && (
          <span
            aria-hidden
            className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${
              timer.status === "running" ? "animate-pulse bg-violet-300" : "bg-amber-300"
            }`}
          />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`mt-2 flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-medium transition-all ${
        active
          ? "border-violet-400/35 bg-gradient-to-r from-violet-500/[0.16] to-fuchsia-500/[0.08] text-violet-100 shadow-lg shadow-violet-950/10 hover:border-violet-400/55"
          : "border-white/[0.07] bg-white/[0.02] text-slate-300 hover:border-white/[0.14] hover:bg-white/[0.05]"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
            active
              ? "border-violet-400/25 bg-violet-500/15 text-violet-200"
              : "border-white/[0.08] bg-white/[0.03] text-slate-400"
          }`}
        >
          <FocusTimerGlyph timer={timer} now={now} size={18} />
        </span>
        <span className="min-w-0">
          <span className="block truncate">
            {timer.status === "paused"
              ? "Focus paused"
              : timer.status === "finished"
                ? "Focus complete"
                : "Focus timer"}
          </span>
          <span className="block text-[10px] font-normal text-slate-500">
            {timer.status === "running"
              ? `${timer.targetMin} min focus block`
              : timer.status === "paused"
                ? "Resume when ready"
                : timer.status === "finished"
                  ? "Log your session"
                  : "Start a focus block"}
          </span>
        </span>
      </span>
      {badge && (
        <span
          className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-semibold tabular-nums ${
            timer.status === "running"
              ? "border-violet-400/25 bg-violet-500/15 text-violet-100"
              : timer.status === "paused"
                ? "border-amber-400/20 bg-amber-400/10 text-amber-200"
                : "border-emerald-400/20 bg-emerald-400/10 text-emerald-200"
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

export type FocusProjectOption = { id: string; name: string };

const ideaFormats = ["SHORT_VIDEO", "CAROUSEL", "TEXT_POST", "THREAD", "NEWSLETTER"] as const;
type IdeaFormat = (typeof ideaFormats)[number];

function sentenceCase(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function resolveProjectId(projects: FocusProjectOption[], preferred: string): string {
  if (preferred && projects.some(project => project.id === preferred)) return preferred;
  return projects[0]?.id ?? "";
}

const fieldClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10";
const secondaryButtonClass =
  "rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50";

type DialogView = "timer" | "session" | "logged" | "idea" | "idea-created";

const emptySessionForm = {
  summary: "",
  details: "",
  learnings: "",
  blockers: "",
  durationMin: "",
  projectId: ""
};

export function FocusTimerDialog({
  open,
  onClose,
  timer,
  now,
  onStart,
  onPause,
  onResume,
  onStop,
  onReset,
  projects,
  defaultProjectId,
  onRememberProject,
  onLogged,
  onToast
}: {
  open: boolean;
  onClose: () => void;
  timer: FocusTimerState;
  now: number;
  onStart: (targetMin: number) => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReset: (targetMin?: number) => void;
  projects: FocusProjectOption[];
  defaultProjectId: string;
  onRememberProject: (projectId: string) => void;
  onLogged?: () => void;
  onToast: (message: string) => void;
}) {
  const [view, setView] = useState<DialogView>("timer");
  const [selectedTarget, setSelectedTarget] = useState<number>(DEFAULT_FOCUS_TARGET_MIN);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const [sessionForm, setSessionForm] = useState(emptySessionForm);
  const [sessionError, setSessionError] = useState("");
  const [savingSession, setSavingSession] = useState(false);

  const [loggedSession, setLoggedSession] = useState<{ id: string; summary: string; details: string } | null>(null);

  const [ideaForm, setIdeaForm] = useState({
    title: "",
    format: "SHORT_VIDEO" as IdeaFormat,
    angle: ""
  });
  const [ideaError, setIdeaError] = useState("");
  const [savingIdea, setSavingIdea] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmingDiscard(false);
    if (timer.status === "idle") setSelectedTarget(timer.targetMin);
  }, [open, timer.status, timer.targetMin]);

  function resetSessionFlow() {
    setSessionForm(emptySessionForm);
    setSessionError("");
    setLoggedSession(null);
    setIdeaForm({ title: "", format: "SHORT_VIDEO", angle: "" });
    setIdeaError("");
    setView("timer");
  }

  function handleClose() {
    if (savingSession || savingIdea) return;
    setConfirmingDiscard(false);
    if (view === "logged" || view === "idea" || view === "idea-created") {
      resetSessionFlow();
    }
    onClose();
  }

  function openSessionForm() {
    const current = Date.now();
    const stopped = stopFocusTimer(timer, current);
    onStop();
    setSessionForm({
      ...emptySessionForm,
      durationMin: String(getFocusDurationMin(stopped, current)),
      projectId: resolveProjectId(projects, defaultProjectId)
    });
    setSessionError("");
    setConfirmingDiscard(false);
    setView("session");
  }

  async function submitSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingSession) return;
    const summary = sessionForm.summary.trim();
    if (!summary) {
      setSessionError("Add a short summary of what moved forward.");
      return;
    }
    const duration = Number(sessionForm.durationMin);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setSessionError("Enter a duration between 1 and 1440 minutes.");
      return;
    }

    setSavingSession(true);
    setSessionError("");
    try {
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary,
          details: sessionForm.details.trim() || undefined,
          learnings: sessionForm.learnings.trim() || undefined,
          blockers: sessionForm.blockers.trim() || undefined,
          durationMin: duration,
          projectId: sessionForm.projectId || undefined
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setSessionError(body.error ?? "Could not log work session.");
        return;
      }
      const body = await response.json().catch(() => ({}));
      const saved = body.data ?? {};
      if (sessionForm.projectId) onRememberProject(sessionForm.projectId);
      setLoggedSession({
        id: typeof saved.id === "string" ? saved.id : "",
        summary: typeof saved.summary === "string" ? saved.summary : summary,
        details: typeof saved.details === "string" ? saved.details : sessionForm.details.trim()
      });
      onReset();
      setView("logged");
      onToast("Work session logged.");
      onLogged?.();
    } catch {
      setSessionError("Could not log work session.");
    } finally {
      setSavingSession(false);
    }
  }

  function openIdeaForm() {
    if (!loggedSession) return;
    setIdeaForm({ title: loggedSession.summary, format: "SHORT_VIDEO", angle: "" });
    setIdeaError("");
    setView("idea");
  }

  async function submitIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loggedSession || savingIdea) return;
    const title = ideaForm.title.trim();
    if (!title) {
      setIdeaError("Add a title for the idea.");
      return;
    }
    setSavingIdea(true);
    setIdeaError("");
    try {
      const response = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          format: ideaForm.format,
          source: (loggedSession.details || loggedSession.summary).slice(0, 5000),
          angle: ideaForm.angle.trim() || undefined,
          ...(loggedSession.id ? { workSessionId: loggedSession.id } : {})
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setIdeaError(body.error ?? "Could not create content idea.");
        return;
      }
      setView("idea-created");
      onToast("Content idea created.");
      onLogged?.();
    } catch {
      setIdeaError("Could not create content idea.");
    } finally {
      setSavingIdea(false);
    }
  }

  if (!open) return null;

  const dialogCopy =
    view === "timer"
      ? {
          title: "Focus timer",
          description:
            timer.status === "idle"
              ? "Pick a block, start, and keep the timer with you across pages."
              : timer.status === "finished"
                ? "Target reached. Log the session while it's fresh."
                : "The timer keeps running across pages and survives a refresh."
        }
      : view === "session"
        ? {
            title: "Log focus session",
            description: "Prefilled from your focus timer. Add what moved forward."
          }
        : view === "logged"
          ? { title: "Focus session saved", description: "Your timer is logged in the development journal." }
          : view === "idea"
            ? { title: "Turn into content idea", description: "Create a linked idea from this focus session." }
            : { title: "Content idea created", description: "It is waiting in your content studio." };

  return (
    <Modal
      title={dialogCopy.title}
      description={dialogCopy.description}
      onClose={handleClose}
      focusKey={`${view}-${confirmingDiscard ? "confirm" : "main"}`}
    >
      {view === "timer" && (
        <div>
          {timer.status === "idle" ? (
            <>
              <div className="rounded-3xl border border-white/[0.07] bg-gradient-to-b from-white/[0.045] via-white/[0.015] to-transparent px-5 pb-5 pt-6 sm:px-6">
                <FocusDial progressPercent={0} tone="idle">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-violet-300/80">
                    Focus block
                  </span>
                  <span className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="text-5xl font-semibold leading-none tracking-tight text-white tabular-nums">
                      {selectedTarget}
                    </span>
                    <span className="text-sm font-medium text-slate-400">min</span>
                  </span>
                  <span className="mt-2 text-[11px] text-slate-500">Ready when you are</span>
                </FocusDial>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {FOCUS_TARGET_PRESETS.map(minutes => {
                    const selected = selectedTarget === minutes;
                    const copy = FOCUS_PRESET_COPY[minutes] ?? {
                      label: `${minutes} min`,
                      hint: "Focus block"
                    };
                    return (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => setSelectedTarget(minutes)}
                        aria-pressed={selected}
                        className={`rounded-2xl border px-3 py-3 text-left transition-all active:scale-[0.98] ${
                          selected
                            ? "border-violet-400/50 bg-violet-500/[0.14] text-violet-50 shadow-lg shadow-violet-950/20"
                            : "border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/[0.15] hover:bg-white/[0.04] hover:text-slate-200"
                        }`}
                      >
                        <span className="block text-lg font-semibold leading-none tabular-nums">
                          {minutes}
                          <span className="ml-0.5 text-[10px] font-normal opacity-70">min</span>
                        </span>
                        <span className="mt-1.5 block text-[11px] font-medium">{copy.label}</span>
                        <span className="mt-0.5 block text-[10px] opacity-65">{copy.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStart(selectedTarget)}
                data-autofocus
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 transition-all hover:from-violet-400 hover:to-fuchsia-400 active:scale-[0.99]"
              >
                <Play size={16} fill="currentColor" /> Start {selectedTarget} min focus
              </button>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Timer size={11} /> Runs across pages
                </span>
                <span aria-hidden>·</span>
                <span>Survives refresh</span>
                <span aria-hidden>·</span>
                <span>Stops at target</span>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-3xl border border-white/[0.07] bg-gradient-to-b from-white/[0.045] via-white/[0.015] to-transparent px-5 pb-5 pt-5 sm:px-6">
                <div className="flex justify-center">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${
                      timer.status === "finished"
                        ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                        : timer.status === "paused"
                          ? "border-amber-400/25 bg-amber-400/10 text-amber-200"
                          : "border-violet-400/25 bg-violet-400/10 text-violet-200"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        timer.status === "running"
                          ? "animate-pulse bg-violet-300"
                          : timer.status === "paused"
                            ? "bg-amber-300"
                            : "bg-emerald-300"
                      }`}
                    />
                    {timer.status === "running"
                      ? "Focusing"
                      : timer.status === "paused"
                        ? "Paused"
                        : "Block complete"}
                  </span>
                </div>
                <div className="mt-2">
                  <FocusDial progressPercent={getFocusProgressPercent(timer, now)} tone={timer.status}>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                      {timer.status === "finished"
                        ? "Target reached"
                        : timer.status === "paused"
                          ? "Paused at"
                          : "Remaining"}
                    </span>
                    <span className="mt-1.5 text-5xl font-semibold leading-none tracking-tight text-white tabular-nums">
                      {timer.status === "finished"
                        ? formatFocusClock(0)
                        : formatFocusClock(getFocusRemainingMs(timer, now))}
                    </span>
                    <span className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-500">
                      {timer.status === "finished" ? (
                        <>
                          <CheckCircle2 size={12} className="text-emerald-300" /> {timer.targetMin} min focus
                          complete
                        </>
                      ) : (
                        <>
                          {formatFocusClock(getFocusElapsedMs(timer, now))} elapsed · {timer.targetMin} min
                          goal
                        </>
                      )}
                    </span>
                  </FocusDial>
                </div>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {timer.status === "running" && (
                  <button
                    type="button"
                    onClick={onPause}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-white/[0.16] hover:bg-white/[0.06]"
                  >
                    <Pause size={15} /> Pause
                  </button>
                )}
                {timer.status === "paused" && (
                  <button
                    type="button"
                    onClick={onResume}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-white/[0.16] hover:bg-white/[0.06]"
                  >
                    <Play size={15} /> Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={openSessionForm}
                  data-autofocus
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all active:scale-[0.99] ${
                    timer.status === "finished"
                      ? "from-emerald-500 to-teal-400 shadow-emerald-950/25 hover:from-emerald-400 hover:to-teal-300 sm:col-span-2"
                      : "from-violet-500 to-fuchsia-500 shadow-violet-950/25 hover:from-violet-400 hover:to-fuchsia-400"
                  }`}
                >
                  {timer.status === "finished" ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <Square size={14} />
                  )}
                  {timer.status === "finished" ? "Log focus session" : "Stop & log session"}
                </button>
              </div>

              {confirmingDiscard ? (
                <div className="mt-4 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] p-4">
                  <p className="text-xs leading-5 text-amber-100">
                    Discard this focus timer? Elapsed time will not be logged.
                  </p>
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingDiscard(false)}
                      data-autofocus
                      className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
                    >
                      Keep timer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onReset();
                        setConfirmingDiscard(false);
                      }}
                      className="rounded-lg bg-red-500/80 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-500"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDiscard(true)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] text-slate-500 transition-colors hover:bg-white/[0.03] hover:text-slate-300"
                >
                  <RotateCcw size={12} /> Discard timer
                </button>
              )}
            </>
          )}
        </div>
      )}

      {view === "session" && (
        <form onSubmit={submitSession} className="space-y-4">
          <div className="rounded-xl border border-violet-400/15 bg-violet-500/[0.06] px-3.5 py-3 text-xs leading-5 text-slate-400">
            Focus timer stopped at{" "}
            <span className="font-medium text-slate-200">{sessionForm.durationMin} min</span>. Add what moved
            forward, then save it to your journal.
          </div>
          <label className="block text-xs font-medium text-slate-400">
            Summary
            <input
              value={sessionForm.summary}
              onChange={event => setSessionForm(current => ({ ...current, summary: event.target.value }))}
              data-autofocus
              autoFocus
              required
              maxLength={180}
              placeholder="What moved forward?"
              className={fieldClass}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-400">
              Project <span className="font-normal text-slate-600">optional</span>
              <select
                value={sessionForm.projectId}
                onChange={event => setSessionForm(current => ({ ...current, projectId: event.target.value }))}
                className={fieldClass}
              >
                <option value="">No project</option>
                {projects.map(project => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-400">
              Duration (min)
              <input
                type="number"
                min={1}
                max={1440}
                value={sessionForm.durationMin}
                onChange={event => setSessionForm(current => ({ ...current, durationMin: event.target.value }))}
                required
                className={fieldClass}
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-400">
            Details <span className="font-normal text-slate-600">optional</span>
            <textarea
              value={sessionForm.details}
              onChange={event => setSessionForm(current => ({ ...current, details: event.target.value }))}
              rows={3}
              maxLength={10000}
              placeholder="What did you build, fix, or learn?"
              className={`${fieldClass} resize-none`}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-400">
              Learnings <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={sessionForm.learnings}
                onChange={event => setSessionForm(current => ({ ...current, learnings: event.target.value }))}
                rows={2}
                maxLength={10000}
                placeholder="Useful lessons"
                className={`${fieldClass} resize-none`}
              />
            </label>
            <label className="block text-xs font-medium text-slate-400">
              Blockers <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={sessionForm.blockers}
                onChange={event => setSessionForm(current => ({ ...current, blockers: event.target.value }))}
                rows={2}
                maxLength={10000}
                placeholder="What's in the way?"
                className={`${fieldClass} resize-none`}
              />
            </label>
          </div>
          {sessionError && (
            <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {sessionError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSessionError("");
                setView("timer");
              }}
              disabled={savingSession}
              className={secondaryButtonClass}
            >
              Back to timer
            </button>
            <button type="submit" disabled={savingSession} className={primaryButtonClass}>
              {savingSession && <Loader2 size={15} className="animate-spin" />}
              {savingSession ? "Saving..." : "Save work session"}
            </button>
          </div>
        </form>
      )}

      {view === "logged" && (
        <div className="text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
            <CheckCircle2 size={22} />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-100">Focus session saved</h3>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
            It&apos;s in your journal with the timer duration. Turn it into a content idea while the details are
            fresh.
          </p>
          {loggedSession && (
            <p className="mt-3 truncate rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-slate-300">
              {loggedSession.summary}
            </p>
          )}
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <button type="button" onClick={openIdeaForm} data-autofocus className={primaryButtonClass}>
              <Clapperboard size={15} /> Turn into content idea
            </button>
            <button type="button" onClick={handleClose} className={secondaryButtonClass}>
              Done
            </button>
          </div>
        </div>
      )}

      {view === "idea" && loggedSession && (
        <form onSubmit={submitIdea} className="space-y-4">
          <label className="block text-xs font-medium text-slate-400">
            Idea title
            <input
              value={ideaForm.title}
              onChange={event => setIdeaForm(current => ({ ...current, title: event.target.value }))}
              data-autofocus
              autoFocus
              required
              maxLength={180}
              className={fieldClass}
            />
          </label>
          <label className="block text-xs font-medium text-slate-400">
            Format
            <select
              value={ideaForm.format}
              onChange={event => setIdeaForm(current => ({ ...current, format: event.target.value as IdeaFormat }))}
              className={fieldClass}
            >
              {ideaFormats.map(format => (
                <option key={format} value={format}>
                  {sentenceCase(format)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-400">
            Angle <span className="font-normal text-slate-600">optional</span>
            <textarea
              value={ideaForm.angle}
              onChange={event => setIdeaForm(current => ({ ...current, angle: event.target.value }))}
              rows={3}
              maxLength={5000}
              placeholder="What's the useful takeaway?"
              className={`${fieldClass} resize-none`}
            />
          </label>
          <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-[11px] leading-5 text-slate-500">
            Source will default to the focus session details and stay linked to{" "}
            <span className="text-slate-300">{loggedSession.summary}</span>.
          </p>
          {ideaError && (
            <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {ideaError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setIdeaError("");
                setView("logged");
              }}
              disabled={savingIdea}
              className={secondaryButtonClass}
            >
              Back
            </button>
            <button type="submit" disabled={savingIdea} className={primaryButtonClass}>
              {savingIdea && <Loader2 size={15} className="animate-spin" />}
              {savingIdea ? "Creating..." : "Create content idea"}
            </button>
          </div>
        </form>
      )}

      {view === "idea-created" && (
        <div className="text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
            <CheckCircle2 size={22} />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-100">Content idea created</h3>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
            It&apos;s linked to this focus session and waiting in your content studio.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href="/content" onClick={handleClose} data-autofocus className={primaryButtonClass}>
              Open content studio
            </Link>
            <button type="button" onClick={handleClose} className={secondaryButtonClass}>
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
