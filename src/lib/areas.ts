export const PROJECT_KINDS = ["PERSONAL", "FREELANCE"] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

export const PROJECT_KIND_META: Record<ProjectKind, { label: string; hint: string }> = {
  PERSONAL: {
    label: "Personal",
    hint: "Something you're building for yourself"
  },
  FREELANCE: {
    label: "Freelance",
    hint: "Client or paid delivery work"
  }
};

export const JOURNAL_CATEGORIES = ["BUILD", "LEARNING", "READING", "WRITING", "CONTENT"] as const;
export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number];

export const JOURNAL_CATEGORY_META: Record<JournalCategory, { label: string; hint: string }> = {
  BUILD: {
    label: "Build",
    hint: "Project and freelance work"
  },
  LEARNING: {
    label: "Learning",
    hint: "Study, courses and practice"
  },
  READING: {
    label: "Reading",
    hint: "Books, articles and notes"
  },
  WRITING: {
    label: "Writing",
    hint: "Journaling, essays and reflections"
  },
  CONTENT: {
    label: "Content",
    hint: "Scripts, recording and publishing"
  }
};

export const PLAN_AREAS = ["PERSONAL", "FREELANCE", "LEARNING", "CONTENT", "READING", "WRITING"] as const;
export type PlanArea = (typeof PLAN_AREAS)[number];

export const PLAN_AREA_META: Record<
  PlanArea,
  {
    label: string;
    shortLabel: string;
    hint: string;
    titlePlaceholder: string;
    linkLabel: string;
    linkPlaceholder: string;
  }
> = {
  PERSONAL: {
    label: "Personal project",
    shortLabel: "Personal",
    hint: "Move a personal build forward",
    titlePlaceholder: "Add a block: ship a feature, fix or personal milestone...",
    linkLabel: "Reference link",
    linkPlaceholder: "Reference link (optional) — repo, issue or notes URL"
  },
  FREELANCE: {
    label: "Freelance project",
    shortLabel: "Freelance",
    hint: "Client work or paid delivery",
    titlePlaceholder: "Add a block: client deliverable, review or invoice...",
    linkLabel: "Reference link",
    linkPlaceholder: "Reference link (optional) — brief, ticket or client URL"
  },
  LEARNING: {
    label: "Learning",
    shortLabel: "Learning",
    hint: "Study or practice something new",
    titlePlaceholder: "Add a block: study, course, docs or practice...",
    linkLabel: "Resource link",
    linkPlaceholder: "Resource link (optional) — course, docs or video"
  },
  CONTENT: {
    label: "Content making",
    shortLabel: "Content",
    hint: "Draft, record or publish",
    titlePlaceholder: "Add a block: outline, record, edit or publish...",
    linkLabel: "Draft or brief link",
    linkPlaceholder: "Draft or brief link (optional) — doc or reference"
  },
  READING: {
    label: "Reading",
    shortLabel: "Reading",
    hint: "Read a book, article or notes",
    titlePlaceholder: "Add a block: read an article, chapter or notes...",
    linkLabel: "Article or book link",
    linkPlaceholder: "Article or book link (optional) — https://..."
  },
  WRITING: {
    label: "Writing",
    shortLabel: "Writing",
    hint: "Journal or write freely",
    titlePlaceholder: "Add a block: journal entry, essay or prompt...",
    linkLabel: "Prompt or reference link",
    linkPlaceholder: "Prompt or reference link (optional) — https://..."
  }
};

export function isProjectPlanArea(area: PlanArea): boolean {
  return area === "PERSONAL" || area === "FREELANCE";
}

export const LEARNING_STATUSES = ["PLANNED", "LEARNING", "PRACTICING", "COMPLETED"] as const;
export type LearningStatus = (typeof LEARNING_STATUSES)[number];

export const LEARNING_STATUS_META: Record<LearningStatus, { label: string; hint: string }> = {
  PLANNED: {
    label: "Planned",
    hint: "Want to learn next"
  },
  LEARNING: {
    label: "Learning",
    hint: "Actively studying"
  },
  PRACTICING: {
    label: "Practicing",
    hint: "Applying it in real work"
  },
  COMPLETED: {
    label: "Completed",
    hint: "Enough for now - keep using it"
  }
};

export function isProjectKind(value: string | null | undefined): value is ProjectKind {
  return PROJECT_KINDS.includes(value as ProjectKind);
}

export function isJournalCategory(value: string | null | undefined): value is JournalCategory {
  return JOURNAL_CATEGORIES.includes(value as JournalCategory);
}

export function isPlanArea(value: string | null | undefined): value is PlanArea {
  return PLAN_AREAS.includes(value as PlanArea);
}
