"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  Lightbulb,
  Link2,
  ListChecks,
  Loader2,
  Pencil,
  PenLine,
  Plus,
  Trash2,
  User
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Modal } from "@/components/modal";
import { Toast, useToast } from "@/components/toast";
import {
  LEARNING_STATUSES,
  LEARNING_STATUS_META,
  PLAN_AREA_META,
  PLAN_AREAS,
  PROJECT_KIND_META,
  isProjectPlanArea,
  type LearningStatus,
  type PlanArea,
  type ProjectKind
} from "@/lib/areas";
import { formatDateKey, localDateKey, needsProjectBlock, shiftDateKey } from "@/lib/plan";
import { safeHttpUrl, urlHostLabel } from "@/lib/url";

type Project = {
  id: string;
  name: string;
  kind: ProjectKind;
  clientName?: string | null;
  status: string;
  _count?: { tasks: number; sessions: number };
};

type PlanItem = {
  id: string;
  title: string;
  area: PlanArea;
  date: string;
  status: "TODO" | "DONE";
  completedAt?: string | null;
  resourceUrl?: string | null;
  project?: { id: string; name: string; kind: ProjectKind } | null;
};

type LearningItem = {
  id: string;
  title: string;
  notes?: string | null;
  resourceUrl?: string | null;
  nextAction?: string | null;
  status: LearningStatus;
  completedAt?: string | null;
};

type SessionLite = { id: string; projectId?: string | null; startedAt: string };

type LearningFormState = {
  title: string;
  status: LearningStatus;
  resourceUrl: string;
  nextAction: string;
  notes: string;
};

type EditPlanFormState = {
  title: string;
  area: PlanArea;
  projectId: string;
  resourceUrl: string;
};

const emptyLearningForm: LearningFormState = {
  title: "",
  status: "PLANNED",
  resourceUrl: "",
  nextAction: "",
  notes: ""
};

const areaTone: Record<PlanArea, string> = {
  PERSONAL: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  FREELANCE: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  LEARNING: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  CONTENT: "border-fuchsia-400/20 bg-fuchsia-400/10 text-fuchsia-300",
  READING: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  WRITING: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300"
};

const learningTone: Record<LearningStatus, string> = {
  PLANNED: "border-white/10 bg-white/[0.04] text-slate-300",
  LEARNING: "border-violet-400/20 bg-violet-400/10 text-violet-300",
  PRACTICING: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  COMPLETED: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
};

function formatShortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

function AreaIcon({ area, size = 12 }: { area: PlanArea; size?: number }) {
  switch (area) {
    case "PERSONAL":
      return <User size={size} />;
    case "FREELANCE":
      return <Briefcase size={size} />;
    case "LEARNING":
      return <GraduationCap size={size} />;
    case "CONTENT":
      return <Clapperboard size={size} />;
    case "READING":
      return <BookOpen size={size} />;
    case "WRITING":
      return <PenLine size={size} />;
  }
}

export default function PlanPage() {
  const [dateKey, setDateKey] = useState("");
  const [todayKey, setTodayKey] = useState("");
  const [planItems, setPlanItems] = useState<PlanItem[]>([]);
  const [learningItems, setLearningItems] = useState<LearningItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [lastSessions, setLastSessions] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [dateLoading, setDateLoading] = useState(true);
  const [error, setError] = useState("");
  const { message, showToast } = useToast();

  const [planTitle, setPlanTitle] = useState("");
  const [planArea, setPlanArea] = useState<PlanArea>("PERSONAL");
  const [planProjectId, setPlanProjectId] = useState("");
  const [planResourceUrl, setPlanResourceUrl] = useState("");
  const [addingPlan, setAddingPlan] = useState(false);
  const [planFormError, setPlanFormError] = useState("");
  const planTitleRef = useRef<HTMLInputElement>(null);

  const [updatingPlanId, setUpdatingPlanId] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [editPlanForm, setEditPlanForm] = useState<EditPlanFormState>({
    title: "",
    area: "PERSONAL",
    projectId: "",
    resourceUrl: ""
  });
  const [editPlanError, setEditPlanError] = useState("");
  const [savingPlanEdit, setSavingPlanEdit] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState<{ id: string; title: string } | null>(null);

  const [learningModal, setLearningModal] = useState<"create" | "edit" | null>(null);
  const [editingLearningId, setEditingLearningId] = useState<string | null>(null);
  const [learningForm, setLearningForm] = useState<LearningFormState>(emptyLearningForm);
  const [learningFormError, setLearningFormError] = useState("");
  const [savingLearning, setSavingLearning] = useState(false);
  const [updatingLearningId, setUpdatingLearningId] = useState<string | null>(null);
  const [deletingLearning, setDeletingLearning] = useState<{ id: string; title: string } | null>(null);

  const loadPlan = useCallback(async (key: string) => {
    try {
      const response = await fetch(`/api/plan?date=${encodeURIComponent(key)}`);
      if (response.status === 401) {
        location.assign("/sign-in");
        return;
      }
      if (!response.ok) throw new Error("Request failed");
      const body = await response.json();
      setPlanItems(body.data ?? []);
    } catch {
      setError("Could not load plan items for this day.");
    } finally {
      setDateLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const [learningResponse, projectResponse, sessionResponse] = await Promise.all([
        fetch("/api/learning"),
        fetch("/api/projects"),
        fetch("/api/sessions")
      ]);
      if (
        learningResponse.status === 401 ||
        projectResponse.status === 401 ||
        sessionResponse.status === 401
      ) {
        location.assign("/sign-in");
        return;
      }
      if (!learningResponse.ok || !projectResponse.ok || !sessionResponse.ok) {
        throw new Error("Request failed");
      }
      const [learningBody, projectBody, sessionBody] = await Promise.all([
        learningResponse.json(),
        projectResponse.json(),
        sessionResponse.json()
      ]);
      setLearningItems(learningBody.data ?? []);
      const nextProjects: Project[] = projectBody.data ?? [];
      setProjects(nextProjects);
      setPlanProjectId(current =>
        current && nextProjects.some(project => project.id === current) ? current : ""
      );
      const latest: Record<string, string> = {};
      for (const item of (sessionBody.data ?? []) as SessionLite[]) {
        if (!item.projectId || !item.startedAt) continue;
        const current = latest[item.projectId];
        if (!current || new Date(item.startedAt).getTime() > new Date(current).getTime()) {
          latest[item.projectId] = item.startedAt;
        }
      }
      setLastSessions(latest);
    } catch {
      setError("Could not load your life areas.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLearning = useCallback(async () => {
    try {
      const response = await fetch("/api/learning");
      if (response.status === 401) {
        location.assign("/sign-in");
        return;
      }
      if (!response.ok) throw new Error("Request failed");
      const body = await response.json();
      setLearningItems(body.data ?? []);
    } catch {
      setError("Could not load learning items.");
    }
  }, []);

  useEffect(() => {
    const initial = localDateKey();
    setTodayKey(initial);
    setDateKey(initial);
    setDateLoading(true);
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!dateKey) return;
    void loadPlan(dateKey);
  }, [dateKey, loadPlan]);

  function goToDate(next: string) {
    if (!next || next === dateKey) return;
    setDateKey(next);
    setPlanItems([]);
    setDateLoading(true);
    setPlanFormError("");
  }

  async function addPlanItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!planTitle.trim() || addingPlan || !dateKey) return;
    setPlanFormError("");
    setAddingPlan(true);
    const trimmedUrl = planResourceUrl.trim();
    const linkedProjectId = isProjectPlanArea(planArea) ? planProjectId : "";
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: planTitle.trim(),
          area: planArea,
          date: dateKey,
          ...(trimmedUrl ? { resourceUrl: trimmedUrl } : {}),
          ...(linkedProjectId ? { projectId: linkedProjectId } : {})
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setPlanFormError(typeof body.error === "string" ? body.error : "Could not add plan block.");
        return;
      }
      setPlanTitle("");
      setPlanResourceUrl("");
      showToast("Plan block added.");
      await loadPlan(dateKey);
    } catch {
      setPlanFormError("Could not add plan block.");
    } finally {
      setAddingPlan(false);
    }
  }

  async function togglePlanItem(item: PlanItem) {
    if (updatingPlanId) return;
    setUpdatingPlanId(item.id);
    setError("");
    const nextStatus = item.status === "DONE" ? "TODO" : "DONE";
    try {
      const response = await fetch(`/api/plan/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "Could not update plan block.");
        return;
      }
      showToast(nextStatus === "DONE" ? "Plan block done." : "Plan block reopened.");
      await loadPlan(dateKey);
    } catch {
      setError("Could not update plan block.");
    } finally {
      setUpdatingPlanId(null);
    }
  }

  function openEditPlan(item: PlanItem) {
    setEditingPlan(item);
    setEditPlanForm({
      title: item.title,
      area: item.area,
      projectId: item.project?.id ?? "",
      resourceUrl: item.resourceUrl ?? ""
    });
    setEditPlanError("");
  }

  async function savePlanEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingPlan) return;
    setEditPlanError("");
    setSavingPlanEdit(true);
    const trimmedUrl = editPlanForm.resourceUrl.trim();
    try {
      const response = await fetch(`/api/plan/${editingPlan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editPlanForm.title.trim(),
          area: editPlanForm.area,
          projectId: isProjectPlanArea(editPlanForm.area) ? editPlanForm.projectId || null : null,
          resourceUrl: trimmedUrl || null
        })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setEditPlanError(typeof body.error === "string" ? body.error : "Could not update plan block.");
        return;
      }
      setEditingPlan(null);
      showToast("Plan block updated.");
      await loadPlan(dateKey);
    } catch {
      setEditPlanError("Could not update plan block.");
    } finally {
      setSavingPlanEdit(false);
    }
  }

  async function confirmDeletePlan() {
    if (!deletingPlan) return;
    let response: Response;
    try {
      response = await fetch(`/api/plan/${deletingPlan.id}`, { method: "DELETE" });
    } catch {
      throw new Error("Could not delete plan block.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(typeof body.error === "string" ? body.error : "Could not delete plan block.");
    }
    setDeletingPlan(null);
    showToast("Plan block removed.");
    await loadPlan(dateKey);
  }

  function openCreateLearning() {
    setLearningModal("create");
    setEditingLearningId(null);
    setLearningForm(emptyLearningForm);
    setLearningFormError("");
  }

  function openEditLearning(item: LearningItem) {
    setLearningModal("edit");
    setEditingLearningId(item.id);
    setLearningForm({
      title: item.title,
      status: item.status,
      resourceUrl: item.resourceUrl ?? "",
      nextAction: item.nextAction ?? "",
      notes: item.notes ?? ""
    });
    setLearningFormError("");
  }

  function closeLearningModal() {
    if (savingLearning) return;
    setLearningModal(null);
    setEditingLearningId(null);
    setLearningFormError("");
  }

  async function saveLearning(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!learningForm.title.trim() || savingLearning) return;
    setLearningFormError("");
    setSavingLearning(true);
    const isEdit = learningModal === "edit" && editingLearningId !== null;
    const trimmedUrl = learningForm.resourceUrl.trim();
    const trimmedNext = learningForm.nextAction.trim();
    const trimmedNotes = learningForm.notes.trim();
    try {
      const payload = isEdit
        ? {
            title: learningForm.title.trim(),
            status: learningForm.status,
            resourceUrl: trimmedUrl || null,
            nextAction: trimmedNext || null,
            notes: trimmedNotes || null
          }
        : {
            title: learningForm.title.trim(),
            status: learningForm.status,
            ...(trimmedUrl ? { resourceUrl: trimmedUrl } : {}),
            ...(trimmedNext ? { nextAction: trimmedNext } : {}),
            ...(trimmedNotes ? { notes: trimmedNotes } : {})
          };
      const response = await fetch(
        isEdit ? `/api/learning/${editingLearningId}` : "/api/learning",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }
      );
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setLearningFormError(
          typeof body.error === "string" ? body.error : "Could not save learning item."
        );
        return;
      }
      setLearningModal(null);
      setEditingLearningId(null);
      showToast(isEdit ? "Learning item updated." : "Learning item added.");
      await loadLearning();
    } catch {
      setLearningFormError("Could not save learning item.");
    } finally {
      setSavingLearning(false);
    }
  }

  async function updateLearningStatus(item: LearningItem, status: LearningStatus) {
    if (status === item.status || updatingLearningId) return;
    setUpdatingLearningId(item.id);
    setError("");
    try {
      const response = await fetch(`/api/learning/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "Could not update learning status.");
        return;
      }
      showToast("Learning status updated.");
      await loadLearning();
    } catch {
      setError("Could not update learning status.");
    } finally {
      setUpdatingLearningId(null);
    }
  }

  async function confirmDeleteLearning() {
    if (!deletingLearning) return;
    let response: Response;
    try {
      response = await fetch(`/api/learning/${deletingLearning.id}`, { method: "DELETE" });
    } catch {
      throw new Error("Could not delete learning item.");
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(typeof body.error === "string" ? body.error : "Could not delete learning item.");
    }
    setDeletingLearning(null);
    showToast("Learning item deleted.");
    await loadLearning();
  }

  const openPlanItems = planItems.filter(item => item.status === "TODO");
  const donePlanItems = planItems.filter(item => item.status === "DONE");
  const projectBlockNeeded = needsProjectBlock(planItems.map(item => item.area));
  const projectAreaCount = planItems.filter(
    item => item.area === "PERSONAL" || item.area === "FREELANCE"
  ).length;
  const openLearningCount = learningItems.filter(item => item.status !== "COMPLETED").length;
  const activeProjects = projects.filter(project => project.status === "ACTIVE").slice(0, 5);
  const isToday = dateKey !== "" && dateKey === todayKey;
  const dateLabel = dateKey ? formatDateKey(dateKey) : "Loading day...";
  const listLoading = loading || dateLoading;

  return (
    <AppShell onCaptured={() => (dateKey ? loadPlan(dateKey) : undefined)}>
      <div className="space-y-8">
        <header className="animate-solo-rise flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">
              Life areas
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Daily plan
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Track personal projects, freelance work, content, reading, writing, and planned learning
              in one place. Keep a project block on study days so your builds stay in motion.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => goToDate(localDateKey())}
                disabled={isToday}
                className="rounded-xl border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Today
              </button>
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
                <button
                  type="button"
                  onClick={() => goToDate(shiftDateKey(dateKey, -1))}
                  disabled={!dateKey}
                  aria-label="Previous day"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="min-w-[9.5rem] px-2 text-center text-xs font-medium text-slate-200">
                  {dateLabel}
                </span>
                <button
                  type="button"
                  onClick={() => goToDate(shiftDateKey(dateKey, 1))}
                  disabled={!dateKey}
                  aria-label="Next day"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-40"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <Link
                href="/journal"
                className="inline-flex items-center gap-1 text-violet-300 transition-colors hover:text-violet-200"
              >
                <BookOpen size={12} /> Open journal
              </Link>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-violet-300 transition-colors hover:text-violet-200"
              >
                <FolderKanban size={12} /> Projects
              </Link>
            </div>
          </div>
        </header>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </p>
        )}

        <div className="animate-solo-rise grid gap-3 sm:grid-cols-3" style={{ animationDelay: "60ms" }}>
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs font-medium text-slate-500">Plan progress</div>
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500/10 text-violet-300">
                <ListChecks size={18} />
              </div>
            </div>
            <div className="mt-5 text-3xl font-semibold tracking-tight text-white">
              {donePlanItems.length}
              <span className="text-lg text-slate-600">/{planItems.length}</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">Blocks done for this day</div>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs font-medium text-slate-500">Project blocks</div>
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-400/10 text-sky-300">
                <Briefcase size={18} />
              </div>
            </div>
            <div className="mt-5 text-3xl font-semibold tracking-tight text-white">
              {String(projectAreaCount).padStart(2, "0")}
            </div>
            <div className="mt-1 text-xs text-slate-500">Personal + freelance planned</div>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs font-medium text-slate-500">Open learning</div>
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <GraduationCap size={18} />
              </div>
            </div>
            <div className="mt-5 text-3xl font-semibold tracking-tight text-white">
              {String(openLearningCount).padStart(2, "0")}
            </div>
            <div className="mt-1 text-xs text-slate-500">Study items in motion</div>
          </div>
        </div>

        {projectBlockNeeded && (
          <section
            role="status"
            className="animate-solo-rise flex flex-col gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-amber-300">
                <AlertTriangle size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-amber-100">Keep a project block on this day</h2>
                <p className="mt-0.5 max-w-xl text-xs leading-5 text-amber-200/70">
                  You planned learning without a personal or freelance project block. A small project
                  step keeps studying from crowding out your own builds.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPlanArea("PERSONAL");
                planTitleRef.current?.focus();
              }}
              className="shrink-0 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/15"
            >
              Add a project block
            </button>
          </section>
        )}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <section
            className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
            style={{ animationDelay: "100ms" }}
          >
            <div className="mb-5 flex items-start gap-2.5">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/10 text-violet-300">
                <CalendarRange size={15} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Plan for the day</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Small blocks across every area: build, client work, study, reading, writing, content.
                </p>
              </div>
            </div>

            <form onSubmit={addPlanItem} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                <label className="block">
                  <span className="sr-only">Plan block title</span>
                  <input
                    ref={planTitleRef}
                    value={planTitle}
                    onChange={event => setPlanTitle(event.target.value)}
                    placeholder={PLAN_AREA_META[planArea].titlePlaceholder}
                    required
                    maxLength={180}
                    className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                </label>
                <button
                  type="submit"
                  disabled={addingPlan || !planTitle.trim() || !dateKey}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addingPlan ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  {addingPlan ? "Adding..." : "Add block"}
                </button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="sr-only">Area</span>
                  <select
                    value={planArea}
                    onChange={event => {
                      const nextArea = event.target.value as PlanArea;
                      setPlanArea(nextArea);
                      if (!isProjectPlanArea(nextArea)) setPlanProjectId("");
                    }}
                    className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-xs text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                  >
                    {PLAN_AREAS.map(area => (
                      <option key={area} value={area}>
                        {PLAN_AREA_META[area].label}
                      </option>
                    ))}
                  </select>
                </label>
                {isProjectPlanArea(planArea) ? (
                  <label className="block">
                    <span className="sr-only">Linked project (optional)</span>
                    <select
                      value={planProjectId}
                      onChange={event => setPlanProjectId(event.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-xs text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                    >
                      <option value="">No linked project</option>
                      {projects.map(project => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="relative block">
                    <span className="sr-only">
                      {PLAN_AREA_META[planArea].linkLabel} (optional)
                    </span>
                    <Link2
                      size={13}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                    />
                    <input
                      type="url"
                      value={planResourceUrl}
                      onChange={event => setPlanResourceUrl(event.target.value)}
                      maxLength={500}
                      placeholder={PLAN_AREA_META[planArea].linkPlaceholder}
                      className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2.5 pl-8 pr-3 text-xs text-slate-200 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                    />
                  </label>
                )}
              </div>
              {isProjectPlanArea(planArea) && (
                <label className="relative mt-2 block">
                  <span className="sr-only">{PLAN_AREA_META[planArea].linkLabel} (optional)</span>
                  <Link2
                    size={13}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                  />
                  <input
                    type="url"
                    value={planResourceUrl}
                    onChange={event => setPlanResourceUrl(event.target.value)}
                    maxLength={500}
                    placeholder={PLAN_AREA_META[planArea].linkPlaceholder}
                    className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2.5 pl-8 pr-3 text-xs text-slate-200 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                </label>
              )}
              <p className="mt-2 text-[11px] leading-5 text-slate-500">
                {PLAN_AREA_META[planArea].hint}
                {isProjectPlanArea(planArea)
                  ? planProjectId && projects.some(project => project.id === planProjectId)
                    ? ` · Linked to ${projects.find(project => project.id === planProjectId)?.name}.`
                    : ""
                  : " · No project needed — use the link field to keep the reference handy."}
              </p>
              {planFormError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                >
                  {planFormError}
                </p>
              )}
            </form>

            <div className="mt-5 space-y-5">
              {listLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-8 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin" /> Loading plan for this day...
                </div>
              ) : planItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 px-5 py-10 text-center">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                    <ListChecks size={19} />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-200">Nothing planned for this day</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                    Add one small block for a project and one for whatever you&apos;re learning. The
                    guardrail will remind you if study crowds out project work.
                  </p>
                </div>
              ) : (
                <>
                  {openPlanItems.length > 0 && (
                    <PlanList
                      heading="To do"
                      items={openPlanItems}
                      updatingId={updatingPlanId}
                      onToggle={togglePlanItem}
                      onEdit={openEditPlan}
                      onDelete={item => setDeletingPlan({ id: item.id, title: item.title })}
                    />
                  )}
                  {donePlanItems.length > 0 && (
                    <PlanList
                      heading={`Done · ${donePlanItems.length}`}
                      items={donePlanItems}
                      updatingId={updatingPlanId}
                      onToggle={togglePlanItem}
                      onEdit={openEditPlan}
                      onDelete={item => setDeletingPlan({ id: item.id, title: item.title })}
                    />
                  )}
                </>
              )}
            </div>
          </section>

          <div className="space-y-5">
            <section
              className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
              style={{ animationDelay: "140ms" }}
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-400/10 text-emerald-300">
                    <GraduationCap size={15} />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">Planned learning</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Keep study goals and next steps next to project work.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openCreateLearning}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.05]"
                >
                  <Plus size={13} /> Add
                </button>
              </div>

              {loading ? (
                <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-8 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin" /> Loading learning items...
                </div>
              ) : learningItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 px-5 py-10 text-center">
                  <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.04] text-slate-500">
                    <GraduationCap size={19} />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-200">Nothing planned to learn yet</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">
                    Add a topic, a resource link, and one small next action so learning stays connected
                    to what you&apos;re building.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateLearning}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
                  >
                    <Plus size={13} /> Add learning item
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {learningItems.map(item => {
                    const resourceHref = safeHttpUrl(item.resourceUrl);
                    const busy = updatingLearningId === item.id;
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="break-words text-sm font-medium text-slate-100">
                                {item.title}
                              </h3>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${learningTone[item.status]}`}
                              >
                                {LEARNING_STATUS_META[item.status].label}
                              </span>
                            </div>
                            {item.nextAction && (
                              <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-emerald-400/10 bg-emerald-400/[0.04] px-2.5 py-2 text-[11px] leading-5 text-slate-300">
                                <Lightbulb size={12} className="mt-0.5 shrink-0 text-emerald-300" />
                                <span className="break-words">Next: {item.nextAction}</span>
                              </p>
                            )}
                            {item.notes && (
                              <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-xs leading-5 text-slate-500">
                                {item.notes}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEditLearning(item)}
                              aria-label={`Edit learning item ${item.title}`}
                              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white/[0.06] hover:text-slate-300"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingLearning({ id: item.id, title: item.title })}
                              aria-label={`Delete learning item ${item.title}`}
                              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-red-500/10 hover:text-red-300"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5">
                          {resourceHref ? (
                            <a
                              href={resourceHref}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1.5 text-[11px] text-violet-300 transition-colors hover:text-violet-200"
                            >
                              Open resource <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-600">No resource link</span>
                          )}
                          <label className="flex items-center gap-1.5 text-[10px] text-slate-500">
                            Status
                            <select
                              value={item.status}
                              disabled={busy}
                              onChange={event =>
                                void updateLearningStatus(item, event.target.value as LearningStatus)
                              }
                              aria-label={`Status for ${item.title}`}
                              className="rounded-lg border border-white/10 bg-[#080b12] px-2 py-1 text-[11px] text-slate-200 outline-none transition-colors focus:border-violet-400/60 disabled:opacity-50"
                            >
                              {LEARNING_STATUSES.map(status => (
                                <option key={status} value={status}>
                                  {LEARNING_STATUS_META[status].label}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section
              className="animate-solo-rise rounded-2xl border border-white/[0.07] bg-[#0d111a] p-5 sm:p-6"
              style={{ animationDelay: "180ms" }}
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-400/10 text-sky-300">
                    <FolderKanban size={15} />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">Project pulse</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Keep builds visible while you study.
                    </p>
                  </div>
                </div>
                <Link
                  href="/projects"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-violet-300 transition-colors hover:bg-violet-500/10 hover:text-violet-200"
                >
                  All projects <ArrowRight size={12} />
                </Link>
              </div>

              {loading ? (
                <div className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-6 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin" /> Loading projects...
                </div>
              ) : activeProjects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 px-4 py-7 text-center">
                  <p className="text-sm font-medium text-slate-200">No active projects</p>
                  <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500">
                    Create a personal or freelance project so plan blocks can link to real work.
                  </p>
                  <Link
                    href="/projects"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 transition-colors hover:bg-white/[0.05]"
                  >
                    Open projects <ArrowRight size={12} />
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeProjects.map(project => (
                    <div
                      key={project.id}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-100">
                            {project.name}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
                                project.kind === "FREELANCE"
                                  ? "border-amber-400/20 bg-amber-400/10 text-amber-300"
                                  : "border-sky-400/20 bg-sky-400/10 text-sky-300"
                              }`}
                            >
                              {project.kind === "FREELANCE" ? (
                                <Briefcase size={10} />
                              ) : (
                                <User size={10} />
                              )}
                              {PROJECT_KIND_META[project.kind].label}
                            </span>
                            {project.clientName && <span>{project.clientName}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                        <span>{project._count?.tasks ?? 0} tasks</span>
                        <span className="text-slate-700">·</span>
                        <span>{project._count?.sessions ?? 0} sessions</span>
                        <span className="text-slate-700">·</span>
                        <span>
                          {lastSessions[project.id]
                            ? `Last session ${formatShortDate(lastSessions[project.id])}`
                            : "No sessions yet"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {editingPlan && (
        <Modal
          title="Edit plan block"
          description="Update the block title, area, and its project or reference link."
          onClose={() => !savingPlanEdit && setEditingPlan(null)}
        >
          <form onSubmit={savePlanEdit} className="space-y-4">
            <label className="block text-xs font-medium text-slate-400">
              Title
              <input
                value={editPlanForm.title}
                onChange={event =>
                  setEditPlanForm(current => ({ ...current, title: event.target.value }))
                }
                placeholder={PLAN_AREA_META[editPlanForm.area].titlePlaceholder}
                data-autofocus
                required
                maxLength={180}
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Area
                <select
                  value={editPlanForm.area}
                  onChange={event => {
                    const nextArea = event.target.value as PlanArea;
                    setEditPlanForm(current => ({
                      ...current,
                      area: nextArea,
                      projectId: isProjectPlanArea(nextArea) ? current.projectId : ""
                    }));
                  }}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {PLAN_AREAS.map(area => (
                    <option key={area} value={area}>
                      {PLAN_AREA_META[area].label}
                    </option>
                  ))}
                </select>
              </label>
              {isProjectPlanArea(editPlanForm.area) ? (
                <label className="block text-xs font-medium text-slate-400">
                  Linked project
                  <select
                    value={editPlanForm.projectId}
                    onChange={event =>
                      setEditPlanForm(current => ({ ...current, projectId: event.target.value }))
                    }
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                  >
                    <option value="">No linked project</option>
                    {projects.map(project => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="block text-xs font-medium text-slate-400">
                  {PLAN_AREA_META[editPlanForm.area].linkLabel}{" "}
                  <span className="font-normal text-slate-600">optional</span>
                  <input
                    type="url"
                    value={editPlanForm.resourceUrl}
                    onChange={event =>
                      setEditPlanForm(current => ({ ...current, resourceUrl: event.target.value }))
                    }
                    maxLength={500}
                    placeholder={PLAN_AREA_META[editPlanForm.area].linkPlaceholder}
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                  />
                  <span className="mt-1.5 block text-[11px] font-normal leading-5 text-slate-500">
                    {PLAN_AREA_META[editPlanForm.area].hint}. No project needed — add a link to open
                    it from this block.
                  </span>
                </label>
              )}
            </div>
            {isProjectPlanArea(editPlanForm.area) && (
              <label className="block text-xs font-medium text-slate-400">
                {PLAN_AREA_META[editPlanForm.area].linkLabel}{" "}
                <span className="font-normal text-slate-600">optional</span>
                <input
                  type="url"
                  value={editPlanForm.resourceUrl}
                  onChange={event =>
                    setEditPlanForm(current => ({ ...current, resourceUrl: event.target.value }))
                  }
                  maxLength={500}
                  placeholder={PLAN_AREA_META[editPlanForm.area].linkPlaceholder}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
                <span className="mt-1.5 block text-[11px] font-normal leading-5 text-slate-500">
                  {PLAN_AREA_META[editPlanForm.area].hint}. Add a link to open it from this block.
                </span>
              </label>
            )}
            {editPlanError && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300"
              >
                {editPlanError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                disabled={savingPlanEdit}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPlanEdit}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:opacity-50"
              >
                {savingPlanEdit && <Loader2 size={15} className="animate-spin" />}
                {savingPlanEdit ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {learningModal && (
        <Modal
          title={learningModal === "create" ? "Add learning item" : "Edit learning item"}
          description="Plan what you want to learn, keep a resource handy, and choose one next action."
          onClose={closeLearningModal}
        >
          <form onSubmit={saveLearning} className="space-y-4">
            <label className="block text-xs font-medium text-slate-400">
              Topic
              <input
                value={learningForm.title}
                onChange={event =>
                  setLearningForm(current => ({ ...current, title: event.target.value }))
                }
                data-autofocus
                required
                maxLength={180}
                placeholder="e.g. TypeScript generics"
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-400">
                Status
                <select
                  value={learningForm.status}
                  onChange={event =>
                    setLearningForm(current => ({
                      ...current,
                      status: event.target.value as LearningStatus
                    }))
                  }
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-violet-400/60"
                >
                  {LEARNING_STATUSES.map(status => (
                    <option key={status} value={status}>
                      {LEARNING_STATUS_META[status].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-400">
                Resource URL <span className="font-normal text-slate-600">optional</span>
                <input
                  type="url"
                  value={learningForm.resourceUrl}
                  onChange={event =>
                    setLearningForm(current => ({ ...current, resourceUrl: event.target.value }))
                  }
                  maxLength={500}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-slate-400">
              Next action <span className="font-normal text-slate-600">optional</span>
              <input
                value={learningForm.nextAction}
                onChange={event =>
                  setLearningForm(current => ({ ...current, nextAction: event.target.value }))
                }
                maxLength={500}
                placeholder="One small step to apply it"
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            <label className="block text-xs font-medium text-slate-400">
              Notes <span className="font-normal text-slate-600">optional</span>
              <textarea
                value={learningForm.notes}
                onChange={event =>
                  setLearningForm(current => ({ ...current, notes: event.target.value }))
                }
                rows={3}
                maxLength={10000}
                placeholder="Why this matters, or what to focus on"
                className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
              />
            </label>
            {learningFormError && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2 text-xs text-red-300"
              >
                {learningFormError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeLearningModal}
                disabled={savingLearning}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.05] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingLearning}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:opacity-50"
              >
                {savingLearning && <Loader2 size={15} className="animate-spin" />}
                {savingLearning
                  ? "Saving..."
                  : learningModal === "create"
                    ? "Add learning item"
                    : "Save changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deletingPlan && (
        <ConfirmDialog
          title="Delete plan block?"
          message={`Remove "${deletingPlan.title}" from this day's plan? This cannot be undone.`}
          onCancel={() => setDeletingPlan(null)}
          onConfirm={confirmDeletePlan}
        />
      )}

      {deletingLearning && (
        <ConfirmDialog
          title="Delete learning item?"
          message={`Delete "${deletingLearning.title}" from planned learning? This cannot be undone.`}
          onCancel={() => setDeletingLearning(null)}
          onConfirm={confirmDeleteLearning}
        />
      )}

      <Toast message={message} />
    </AppShell>
  );
}

function PlanList({
  heading,
  items,
  updatingId,
  onToggle,
  onEdit,
  onDelete
}: {
  heading: string;
  items: PlanItem[];
  updatingId: string | null;
  onToggle: (item: PlanItem) => void | Promise<void>;
  onEdit: (item: PlanItem) => void;
  onDelete: (item: PlanItem) => void;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600">
        {heading}
      </h3>
      {items.map(item => {
        const done = item.status === "DONE";
        const busy = updatingId === item.id;
        const resourceHref = safeHttpUrl(item.resourceUrl);
        const resourceHost = urlHostLabel(item.resourceUrl);
        return (
          <div
            key={item.id}
            className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3"
          >
            <button
              type="button"
              onClick={() => void onToggle(item)}
              disabled={busy || (updatingId !== null && !busy)}
              aria-label={done ? `Reopen ${item.title}` : `Complete ${item.title}`}
              aria-pressed={done}
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors disabled:cursor-not-allowed ${
                done
                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                  : "border-white/15 text-transparent hover:border-violet-400/50 hover:text-violet-300"
              }`}
            >
              {busy ? <Loader2 size={12} className="animate-spin text-slate-300" /> : <Check size={12} />}
            </button>
            <div className="min-w-0 flex-1">
              <div
                className={`break-words text-sm font-medium ${
                  done ? "text-slate-500 line-through" : "text-slate-100"
                }`}
              >
                {item.title}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${areaTone[item.area]}`}
                >
                  <AreaIcon area={item.area} size={10} />
                  {PLAN_AREA_META[item.area].shortLabel}
                </span>
                {item.project && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/10 px-2 py-0.5 text-[10px] text-sky-300">
                    <FolderKanban size={10} /> {item.project.name}
                  </span>
                )}
                {resourceHref && (
                  <a
                    href={resourceHref}
                    target="_blank"
                    rel="noreferrer noopener"
                    title={resourceHref}
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-violet-400/20 bg-violet-400/10 px-2 py-0.5 text-[10px] text-violet-300 transition-colors hover:bg-violet-400/15 hover:text-violet-200"
                  >
                    <ExternalLink size={10} className="shrink-0" />
                    <span className="max-w-[11rem] truncate">{resourceHost ?? "Open link"}</span>
                  </a>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEdit(item)}
                aria-label={`Edit plan block ${item.title}`}
                className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white/[0.06] hover:text-slate-300"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(item)}
                aria-label={`Delete plan block ${item.title}`}
                className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-red-500/10 hover:text-red-300"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
