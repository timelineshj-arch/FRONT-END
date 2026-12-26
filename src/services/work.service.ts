import { api, ApiEnvelope } from "./api";
import { PaginationMeta } from "@/types/system";
import {
  CompletionStatus,
  CreateWorkInput,
  DateViewMode,
  Work,
  WorkHistoryItem,
  WorkStatus,
} from "@/types/work";

export interface WorksSectionsResponse {
  referenceDate: string;
  today: { items: Work[]; total: number };
  upcoming: { items: Work[]; total: number };
  previous: { items: Work[]; total: number };
}

export const workService = {
  async list(params: {
    viewMode: DateViewMode;
    selectedDate?: string;
    search?: string;
    companyId?: string;
    dateFilter?: string;
    completionStatus?: CompletionStatus | "";
    status?: WorkStatus | "";
    page?: number;
    limit?: number;
  }): Promise<{ items: Work[]; meta: PaginationMeta }> {
    const res = await api.get<ApiEnvelope<Work[], PaginationMeta>>("/works", {
      params,
    });
    return {
      items: res.data.data,
      meta: res.data.meta!,
    };
  },

  async listSections(params: {
    search?: string;
    companyId?: string;
    completionStatus?: CompletionStatus | "";
    status?: WorkStatus | "";
    todayLimit?: number;
    upcomingLimit?: number;
    previousLimit?: number;
  }): Promise<WorksSectionsResponse> {
    const res = await api.get<ApiEnvelope<WorksSectionsResponse>>(
      "/works/sections",
      { params }
    );
    return res.data.data;
  },

  async getById(id: string): Promise<Work & { history: WorkHistoryItem[] }> {
    const res = await api.get<
      ApiEnvelope<Work & { history: WorkHistoryItem[] }>
    >(`/works/${id}`);
    return res.data.data;
  },

  async create(input: CreateWorkInput): Promise<Work> {
    const res = await api.post<ApiEnvelope<Work>>("/works", input);
    return res.data.data;
  },

  async update(id: string, input: CreateWorkInput): Promise<Work> {
    const res = await api.put<ApiEnvelope<Work>>(`/works/${id}`, input);
    return res.data.data;
  },

  async complete(id: string): Promise<Work> {
    const res = await api.post<ApiEnvelope<Work>>(`/works/${id}/complete`);
    return res.data.data;
  },

  async updateStatus(id: string, status: WorkStatus): Promise<Work> {
    const res = await api.patch<ApiEnvelope<Work>>(`/works/${id}/status`, {
      status,
    });
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/works/${id}`);
  },

  async getHistory(id: string): Promise<WorkHistoryItem[]> {
    const res = await api.get<ApiEnvelope<WorkHistoryItem[]>>(
      `/works/${id}/history`
    );
    return res.data.data;
  },

  async migrateLocal(
    works: Array<{
      id: string;
      companyName: string;
      description: string;
      todoDate: string;
      completionStatus: CompletionStatus;
      status: WorkStatus;
      createdAt?: string;
      completedAt?: string | null;
    }>
  ): Promise<{
    importedCount: number;
    skippedCount: number;
    createdCompaniesCount: number;
  }> {
    const res = await api.post<
      ApiEnvelope<{
        importedCount: number;
        skippedCount: number;
        createdCompaniesCount: number;
      }>
    >("/works/migrate-local", { works });
    return res.data.data;
  },
};
