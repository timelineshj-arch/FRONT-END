import { CompletionStatus, Work, WorkStatus } from "@/types/work";
import {
  ALL_COMPLETION_STATUSES,
  ALL_WORK_STATUSES,
} from "@/lib/work-utils";
import { isValidIsoDate } from "@/lib/date-utils";

const STORAGE_KEY = "timeline_work_track.works.v1";

export interface StorageResult<T> {
  data: T;
  error: string | null;
}

/**
 * Validates and safely migrates stored work records from earlier schemas.
 * Missing completionStatus defaults to "pending" while preserving all existing fields.
 */
export function normalizeWorkRecord(item: unknown): Work | null {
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

/**
 * Loads works from localStorage safely, migrating legacy records and ignoring malformed entries.
 */
export function loadWorksFromStorage(): StorageResult<Work[]> {
  if (typeof window === "undefined") {
    return { data: [], error: null };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { data: [], error: null };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        data: [],
        error: "Stored work data format was invalid and has been reset.",
      };
    }

    const migratedWorks: Work[] = [];
    for (const entry of parsed) {
      const normalized = normalizeWorkRecord(entry);
      if (normalized) {
        migratedWorks.push(normalized);
      }
    }

    return { data: migratedWorks, error: null };
  } catch (err) {
    return {
      data: [],
      error:
        err instanceof Error
          ? `Unable to read saved works: ${err.message}`
          : "Unable to read saved works from browser storage.",
    };
  }
}

/**
 * Persists works to localStorage safely.
 */
export function saveWorksToStorage(works: Work[]): StorageResult<boolean> {
  if (typeof window === "undefined") {
    return { data: false, error: null };
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(works));
    return { data: true, error: null };
  } catch (err) {
    return {
      data: false,
      error:
        err instanceof Error
          ? `Unable to save works: ${err.message}`
          : "Unable to save works to browser storage.",
    };
  }
}
