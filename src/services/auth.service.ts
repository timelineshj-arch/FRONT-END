import { api, ApiEnvelope } from "./api";
import { AdminUser } from "@/types/system";

export const authService = {
  async login(email: string, password: string): Promise<AdminUser> {
    const res = await api.post<ApiEnvelope<{ admin: AdminUser }>>(
      "/auth/login",
      { email, password }
    );
    return res.data.data.admin;
  },

  async refresh(): Promise<AdminUser> {
    const res = await api.post<ApiEnvelope<{ admin: AdminUser }>>(
      "/auth/refresh"
    );
    return res.data.data.admin;
  },

  async logout(): Promise<void> {
    await api.post("/auth/logout");
  },

  async me(): Promise<{
    admin: AdminUser;
    unreadNotificationsCount: number;
  }> {
    const res = await api.get<
      ApiEnvelope<{ admin: AdminUser; unreadNotificationsCount?: number }>
    >("/auth/me");
    return {
      admin: res.data.data.admin,
      unreadNotificationsCount: res.data.data.unreadNotificationsCount ?? 0,
    };
  },

  async updateProfile(data: { name: string; email: string }): Promise<AdminUser> {
    const res = await api.put<ApiEnvelope<{ admin: AdminUser }>>(
      "/auth/profile",
      data
    );
    return res.data.data.admin;
  },

  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    await api.put("/auth/change-password", data);
  },
};
