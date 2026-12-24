import { api, ApiEnvelope } from "./api";
import {
  NotificationItem,
  NotificationSummary,
  PaginationMeta,
} from "@/types/system";

export const notificationService = {
  async list(params: {
    entityType?: string;
    milestone?: string;
    readState?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: NotificationItem[]; meta: PaginationMeta }> {
    const res = await api.get<ApiEnvelope<NotificationItem[], PaginationMeta>>(
      "/notifications",
      { params }
    );
    return {
      items: res.data.data,
      meta: res.data.meta!,
    };
  },

  async summary(): Promise<NotificationSummary> {
    const res = await api.get<ApiEnvelope<NotificationSummary>>(
      "/notifications/summary"
    );
    return res.data.data;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const res = await api.patch<ApiEnvelope<NotificationItem>>(
      `/notifications/${id}/read`
    );
    return res.data.data;
  },

  async markAllRead(): Promise<{ updatedCount: number }> {
    const res = await api.patch<ApiEnvelope<{ updatedCount: number }>>(
      "/notifications/read-all"
    );
    return res.data.data;
  },

  async runCheck(): Promise<{
    checkedTargets: number;
    created: number;
    updated: number;
  }> {
    const res = await api.post<
      ApiEnvelope<{
        checkedTargets: number;
        created: number;
        updated: number;
      }>
    >("/notifications/run-check");
    return res.data.data;
  },
};
