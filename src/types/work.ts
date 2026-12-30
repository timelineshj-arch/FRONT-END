export type CompletionStatus = "pending" | "complete";

export type WorkStatus =
  | "under_process"
  | "returned_to_modify"
  | "rejected"
  | "approved";

export interface Work {
  id: string;
  legacyClientId?: string | null;
  companyId: string | null;
  customCompanyName?: string | null;
  companyName: string;
  title: string | null;
  description: string;
  /** Local calendar date in YYYY-MM-DD format */
  todoDate: string;
  completionStatus: CompletionStatus;
  status: WorkStatus;
  completedAt?: string | null;
  completed_by?: string | null;
  created_date: string;
  updated_date: string;
  created_by: string;
  latest_updated_by: string;
  /** Compatibility aliases for legacy localStorage migration */
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkHistoryItem {
  id: string;
  workId: string;
  action:
    | "CREATED"
    | "UPDATED"
    | "TITLE_UPDATED"
    | "DESCRIPTION_UPDATED"
    | "COMPANY_CHANGED"
    | "DATE_CHANGED"
    | "COMPLETED"
    | "STATUS_CHANGED"
    | "DELETED"
    | "MIGRATED";
  actionDescription: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  performedByAdminId: string | null;
  performedByEmail: string;
  created_date: string;
  updated_date: string;
  created_by: string;
  latest_updated_by: string;
}

export interface CreateWorkInput {
  companyId: string | null;
  customCompanyName?: string | null;
  title: string;
  description: string;
  todoDate: string;
}

export type DateViewMode = "today" | "date" | "all";

export interface WorkFilterState {
  search: string;
  companyId: string;
  companyName: string;
  dateFilter: string;
  completionStatus: CompletionStatus | "";
  status: WorkStatus | "";
}

export interface ValidationErrors {
  companyId?: string;
  customCompanyName?: string;
  companyName?: string;
  title?: string;
  description?: string;
  todoDate?: string;
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  description?: string;
}
