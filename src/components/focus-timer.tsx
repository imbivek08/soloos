"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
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
        className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
          active
            ? "border-violet-400/40 bg-violet-500/15 text-violet-100"
            : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]"
        }`}
      >
        <Timer size={15} />
        {badge && <span className="text-[10px] tabular-nums">{badge}</span>}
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
      className={`mt-2 flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
        active
          ? "border-violet-400/35 bg-violet-500/12 text-violet-100 hover:border-violet-400/55 hover:bg-violet-500/15"
          : "border-white/[0.07] bg-white/[0.02] text-slate-300 hover:border-white/[0.14] hover:bg-white/[0.05]"
      }`}
    >
      <span className="flex items-center gap-2">
        <Timer size={16} />
        {timer.status === "paused" ? "Focus paused" : timer.status === "finished" ? "Focus done" : "Focus timer"}
      </span>
      {badge && (
        <span
          className={`rounded-md border px-1.5 py-0.5 font-sans text-[10px] tabular-nums ${
            timer.status === "running"
              ? "border-violet-400/25 bg-violet-500/10 text-violet-200"
              : "border-amber-400/20 bg-amber-400/10 text-amber-200"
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
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-violet-500/15 text-violet-200">
                  <Timer size={22} />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-100">How long is this focus block?</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {FOCUS_TARGET_PRESETS.map(minutes => {
                    const selected = selectedTarget === minutes;
                    return (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => setSelectedTarget(minutes)}
                        aria-pressed={selected}
                        className={`rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                          selected
                            ? "border-violet-400/45 bg-violet-500/15 text-violet-100"
                            : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/[0.16] hover:text-slate-200"
                        }`}
                      >
                        {minutes} min
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStart(selectedTarget)}
                data-autofocus
                className={`${primaryButtonClass} mt-4 w-full py-3`}
              >
                <Play size={15} /> Start {selectedTarget} min focus
              </button>
              <p className="mt-3 text-center text-[11px] leading-5 text-slate-500">
                Progress is saved on this device, so the timer survives refreshes and stops at the target even
                after sleep.
              </p>
            </>
          ) : (
            <>
              <div className="rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/[0.1] via-[#0d111a] to-sky-500/[0.05] p-5 text-center">
                <div
                  className={`mx-auto grid h-11 w-11 place-items-center rounded-2xl ${
                    timer.status === "finished"
                      ? "bg-emerald-400/15 text-emerald-200"
                      : timer.status === "paused"
                        ? "bg-amber-400/15 text-amber-200"
                        : "bg-violet-500/15 text-violet-200"
                  }`}
                >
                  {timer.status === "finished" ? <CheckCircle2 size={21} /> : <Timer size={21} />}
                </div>
                <div className="mt-3 text-4xl font-semibold tabular-nums tracking-tight text-white">
                  {timer.status === "finished" ? formatFocusClock(0) : formatFocusClock(getFocusRemainingMs(timer, now))}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {timer.status === "finished"
                    ? "Focus block complete"
                    : timer.status === "paused"
                      ? "Paused - resume when ready"
                      : `${timer.targetMin} min focus block`}
                </p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-[width] duration-500"
                    style={{ width: `${getFocusProgressPercent(timer, now)}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {timer.status === "running" && (
                  <button
                    type="button"
                    onClick={onPause}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.05]"
                  >
                    <Pause size={15} /> Pause
                  </button>
                )}
                {timer.status === "paused" && (
                  <button
                    type="button"
                    onClick={onResume}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.05]"
                  >
                    <Play size={15} /> Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={openSessionForm}
                  data-autofocus
                  className={`inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-violet-400 ${
                    timer.status === "finished" ? "sm:col-span-2" : ""
                  }`}
                >
                  <Square size={14} /> {timer.status === "finished" ? "Log focus session" : "Stop & log session"}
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
