import { CompletionStatus, WorkStatus } from "@/types/work";
import {
  ALL_COMPLETION_STATUSES,
  ALL_WORK_STATUSES,
} from "@/lib/work-utils";
import { isValidIsoDate } from "@/lib/date-utils";

const STORAGE_KEY = "timeline_work_track.works.v1";

export interface LegacyLocalWork {
  id: string;
  companyName: string;
  description: string;
  todoDate: string;
  completionStatus: CompletionStatus;
  status: WorkStatus;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export function normalizeLegacyWorkRecord(
  item: unknown
): LegacyLocalWork | null {
  if (typeof item !== "object" || item === null) {
    return null;
  }

  const record = item as Record<string, unknown>;
  const hasCoreFields =
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof record.companyName === "string" &&
    record.companyName.trim().length > 0 &&
    typeof record.description === "string" &&
    record.description.trim().length > 0 &&
    typeof record.todoDate === "string" &&
    isValidIsoDate(record.todoDate) &&
    typeof record.status === "string" &&
    (ALL_WORK_STATUSES as string[]).includes(record.status) &&
    typeof record.createdAt === "string" &&
    typeof record.updatedAt === "string";

  if (!hasCoreFields) {
    return null;
  }

  const completionStatus: CompletionStatus =
    typeof record.completionStatus === "string" &&
    (ALL_COMPLETION_STATUSES as string[]).includes(record.completionStatus)
      ? (record.completionStatus as CompletionStatus)
      : "pending";

  const completedAt =
    typeof record.completedAt === "string" ? record.completedAt : null;

  return {
    id: record.id as string,
    companyName: record.companyName as string,
    description: record.description as string,
    todoDate: record.todoDate as string,
    completionStatus,
    status: record.status as WorkStatus,
    createdAt: record.createdAt as string,
    updatedAt: record.updatedAt as string,
    completedAt,
  };
}

export function loadLegacyWorksFromStorage(): LegacyLocalWork[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeLegacyWorkRecord)
      .filter((item): item is LegacyLocalWork => item !== null);
  } catch {
    return [];
  }
}

export function clearLegacyWorksFromStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage removal errors
  }
}
