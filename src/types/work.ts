export type CompletionStatus = "pending" | "complete";

export type WorkStatus =
  | "under_process"
  | "returned_to_modify"
  | "rejected"
  | "approved";

export interface Work {
  id: string;
  companyName: string;
  description: string;
  /** Local calendar date in YYYY-MM-DD format to avoid timezone shifts */
  todoDate: string;
  completionStatus: CompletionStatus;
  status: WorkStatus;
  /** ISO 8601 timestamp */
  createdAt: string;
  /** ISO 8601 timestamp */
  updatedAt: string;
  /** ISO 8601 timestamp when marked complete */
  completedAt?: string | null;
}

export interface CreateWorkInput {
  companyName: string;
  description: string;
  todoDate: string;
}

export type DateViewMode = "today" | "date" | "all";

export interface WorkFilterState {
  search: string;
  companyName: string;
  dateFilter: string;
  completionStatus: CompletionStatus | "";
  status: WorkStatus | "";
}

export interface ValidationErrors {
  companyName?: string;
  description?: string;
  todoDate?: string;
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  description?: string;
}
