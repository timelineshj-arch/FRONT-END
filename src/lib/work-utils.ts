import {
  CompletionStatus,
  CreateWorkInput,
  DateViewMode,
  ValidationErrors,
  Work,
  WorkFilterState,
  WorkStatus,
} from "@/types/work";
import { isValidIsoDate } from "@/lib/date-utils";

export interface CompletionMeta {
  value: CompletionStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export const COMPLETION_STATUS_META: Record<CompletionStatus, CompletionMeta> =
  {
    pending: {
      value: "pending",
      label: "Pending",
      badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
      dotClass: "bg-amber-500",
    },
    complete: {
      value: "complete",
      label: "Complete",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dotClass: "bg-emerald-600",
    },
  };

export const ALL_COMPLETION_STATUSES: CompletionStatus[] = [
  "pending",
  "complete",
];

export interface StatusMeta {
  value: WorkStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
  isTerminal: boolean;
}

export const WORK_STATUS_META: Record<WorkStatus, StatusMeta> = {
  under_process: {
    value: "under_process",
    label: "Under Process",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-600",
    isTerminal: false,
  },
  returned_to_modify: {
    value: "returned_to_modify",
    label: "Returned to Modify",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-600",
    isTerminal: false,
  },
  rejected: {
    value: "rejected",
    label: "Rejected",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    dotClass: "bg-rose-600",
    isTerminal: true,
  },
  approved: {
    value: "approved",
    label: "Approved",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
    isTerminal: true,
  },
};

export const ALL_WORK_STATUSES: WorkStatus[] = [
  "under_process",
  "returned_to_modify",
  "rejected",
  "approved",
];

/**
 * Centralized status transition rules (reusable on backend in Phase 2).
 *
 * Precondition: completionStatus === "complete"
 * - under_process -> returned_to_modify | approved | rejected
 * - returned_to_modify -> approved | rejected (never back to under_process)
 * - approved -> [] (permanently locked)
 * - rejected -> [] (permanently locked)
 */
const ALLOWED_STATUS_TRANSITIONS: Record<WorkStatus, readonly WorkStatus[]> = {
  under_process: ["returned_to_modify", "approved", "rejected"],
  returned_to_modify: ["approved", "rejected"],
  approved: [],
  rejected: [],
};

export function isWorkComplete(work: Pick<Work, "completionStatus">): boolean {
  return work.completionStatus === "complete";
}

export function getAllowedNextStatuses(
  currentStatus: WorkStatus,
  completionStatus: CompletionStatus = "complete"
): WorkStatus[] {
  if (completionStatus !== "complete") {
    return [];
  }
  return [...ALLOWED_STATUS_TRANSITIONS[currentStatus]];
}

export function isTerminalStatus(status: WorkStatus): boolean {
  return WORK_STATUS_META[status].isTerminal;
}

export function requiresTransitionConfirmation(nextStatus: WorkStatus): boolean {
  return nextStatus === "approved" || nextStatus === "rejected";
}

export function canTransitionStatus(
  currentStatus: WorkStatus,
  nextStatus: WorkStatus,
  completionStatus: CompletionStatus = "complete"
): boolean {
  if (completionStatus !== "complete") {
    return false;
  }
  return ALLOWED_STATUS_TRANSITIONS[currentStatus].includes(nextStatus);
}

/**
 * Marks a pending work as complete without modifying its approval status.
 */
export function markWorkComplete(work: Work): Work {
  if (work.completionStatus === "complete") {
    return work;
  }
  const now = new Date().toISOString();
  return {
    ...work,
    completionStatus: "complete",
    completedAt: now,
    updatedAt: now,
  };
}

/**
 * Applies a validated status transition to a Work item.
 * Throws an error if the work is not yet complete or the transition violates business rules.
 */
export function transitionWorkStatus(work: Work, nextStatus: WorkStatus): Work {
  if (work.completionStatus !== "complete") {
    throw new Error(
      "Work must be marked Complete before its status can be updated."
    );
  }

  if (!canTransitionStatus(work.status, nextStatus, work.completionStatus)) {
    throw new Error(
      `Invalid status transition from "${WORK_STATUS_META[work.status].label}" to "${WORK_STATUS_META[nextStatus].label}".`
    );
  }

  return {
    ...work,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Validates work creation input before saving.
 */
export function validateCreateWorkInput(
  input: CreateWorkInput
): ValidationErrors {
  const errors: ValidationErrors = {};

  if (input.companyId === null) {
    const customName = (input.customCompanyName ?? "").trim();
    if (!customName) {
      errors.customCompanyName =
        "Please enter a company name or individual's name.";
    } else if (customName.length > 250) {
      errors.customCompanyName =
        "Company or individual name must be at most 250 characters.";
    }
  } else if (!input.companyId.trim()) {
    errors.companyId = "Please select a company or choose Other.";
  }

  if (!input.title.trim()) {
    errors.title = "Work title is required.";
  } else if (input.title.trim().length > 250) {
    errors.title = "Work title must be at most 250 characters.";
  }

  if (!input.description.trim()) {
    errors.description = "Work description is required.";
  }

  if (!input.todoDate.trim()) {
    errors.todoDate = "To-do date is required.";
  } else if (!isValidIsoDate(input.todoDate.trim())) {
    errors.todoDate = "Please select a valid date.";
  }

  return errors;
}

/**
 * Generates a unique ID safely in modern browsers and fallback environments.
 */
export function generateWorkId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `work_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Creates a new Work object defaulting to Pending completion and Under Process status.
 */
export function createNewWork(input: CreateWorkInput): Work {
  const now = new Date().toISOString();
  const customCompanyName = input.customCompanyName?.trim() || null;
  return {
    id: generateWorkId(),
    companyId: input.companyId,
    customCompanyName,
    companyName: customCompanyName ?? "",
    title: input.title.trim(),
    description: input.description.trim(),
    todoDate: input.todoDate.trim(),
    completionStatus: "pending",
    status: "under_process",
    created_date: now,
    updated_date: now,
    created_by: "",
    latest_updated_by: "",
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    completed_by: null,
  };
}

/**
 * Extracts unique, sorted company names from previously created works.
 */
export function extractUniqueCompanies(works: Work[]): string[] {
  const seen = new Map<string, string>();
  for (const work of works) {
    const trimmed = work.companyName.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, trimmed);
    }
  }
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" })
  );
}

/**
 * Sorts works by:
 * 1. Latest todoDate first (descending YYYY-MM-DD)
 * 2. Most recently created first (descending createdAt timestamp)
 */
export function sortWorks(works: Work[]): Work[] {
  return [...works].sort((a, b) => {
    if (a.todoDate !== b.todoDate) {
      return b.todoDate.localeCompare(a.todoDate);
    }
    const timeA = Date.parse(a.created_date || a.createdAt || "") || 0;
    const timeB = Date.parse(b.created_date || b.createdAt || "") || 0;
    if (timeB !== timeA) {
      return timeB - timeA;
    }
    return b.id.localeCompare(a.id);
  });
}

/**
 * Filters and sorts works according to active date view mode and search/filter controls.
 */
export function filterAndSortWorks(
  works: Work[],
  options: {
    viewMode: DateViewMode;
    todayDate: string;
    selectedDate: string;
    filters: WorkFilterState;
  }
): Work[] {
  const { viewMode, todayDate, selectedDate, filters } = options;
  const searchLower = filters.search.trim().toLowerCase();
  const companyLower = filters.companyName.trim().toLowerCase();

  const filtered = works.filter((work) => {
    // 1. Date scope from top view selector
    if (viewMode === "today" && work.todoDate !== todayDate) {
      return false;
    }
    if (viewMode === "date" && selectedDate && work.todoDate !== selectedDate) {
      return false;
    }

    // 2. Explicit date filter (applies in All Works or alongside view)
    if (filters.dateFilter && work.todoDate !== filters.dateFilter) {
      return false;
    }

    // 3. Company filter
    if (filters.companyId && work.companyId !== filters.companyId) {
      return false;
    }
    if (companyLower && work.companyName.trim().toLowerCase() !== companyLower) {
      return false;
    }

    // 4. Completion status filter
    if (
      filters.completionStatus &&
      work.completionStatus !== filters.completionStatus
    ) {
      return false;
    }

    // 5. Status filter
    if (filters.status && work.status !== filters.status) {
      return false;
    }

    // 6. Partial case-insensitive search across companyName and description
    if (searchLower) {
      const matchesCompany = work.companyName.toLowerCase().includes(searchLower);
      const matchesDescription = work.description
        .toLowerCase()
        .includes(searchLower);
      if (!matchesCompany && !matchesDescription) {
        return false;
      }
    }

    return true;
  });

  return sortWorks(filtered);
}
