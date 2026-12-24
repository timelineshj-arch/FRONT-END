import { api, ApiEnvelope } from "./api";
import {
  DashboardSummaryResponse,
  NotificationItem,
  UpcomingExpiryItem,
} from "@/types/system";
import { Work } from "@/types/work";

export interface DashboardOverviewResponse {
  summary: DashboardSummaryResponse;
  recentWorks: { allowed: boolean; items: Work[] };
  upcomingExpiries: { allowed: boolean; items: UpcomingExpiryItem[] };
  recentNotifications: { allowed: boolean; items: NotificationItem[] };
}

export const dashboardService = {
  async getOverview(): Promise<DashboardOverviewResponse> {
    const res = await api.get<ApiEnvelope<DashboardOverviewResponse>>(
      "/dashboard/overview"
    );
    return res.data.data;
  },

  async getSummary(): Promise<DashboardSummaryResponse> {
    const res =
      await api.get<ApiEnvelope<DashboardSummaryResponse>>("/dashboard/summary");
    return res.data.data;
  },

  async getRecentWorks(): Promise<{ allowed: boolean; items: Work[] }> {
    const res = await api.get<
      ApiEnvelope<{ allowed: boolean; items: Work[] }>
    >("/dashboard/recent-works");
    return res.data.data;
  },

  async getUpcomingExpiries(): Promise<{
    allowed: boolean;
    items: UpcomingExpiryItem[];
  }> {
    const res = await api.get<
      ApiEnvelope<{ allowed: boolean; items: UpcomingExpiryItem[] }>
    >("/dashboard/upcoming-expiries");
    return res.data.data;
  },

  async getRecentNotifications(): Promise<{
    allowed: boolean;
    items: NotificationItem[];
  }> {
    const res = await api.get<
      ApiEnvelope<{ allowed: boolean; items: NotificationItem[] }>
    >("/dashboard/recent-notifications");
    return res.data.data;
  },
};
