import { api, ApiEnvelope } from "./api";
import { AdminUser, PaginationMeta } from "@/types/system";
import { Permission } from "@/lib/permissions";

export const adminService = {
  async list(params: {
    search?: string;
    status?: "all" | "active" | "inactive";
    page?: number;
    limit?: number;
  }): Promise<{ items: AdminUser[]; meta: PaginationMeta }> {
    const res = await api.get<ApiEnvelope<AdminUser[], PaginationMeta>>(
      "/admins",
      { params }
    );
    return {
      items: res.data.data,
      meta: res.data.meta!,
    };
  },

  async getById(id: string): Promise<AdminUser> {
    const res = await api.get<ApiEnvelope<AdminUser>>(`/admins/${id}`);
    return res.data.data;
  },

  async create(data: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    permissions: Permission[];
  }): Promise<AdminUser> {
    const res = await api.post<ApiEnvelope<AdminUser>>("/admins", data);
    return res.data.data;
  },

  async update(
    id: string,
    data: { name: string; email: string; permissions?: Permission[] }
  ): Promise<AdminUser> {
    const res = await api.put<ApiEnvelope<AdminUser>>(`/admins/${id}`, data);
    return res.data.data;
  },

  async updateStatus(id: string, isActive: boolean): Promise<AdminUser> {
    const res = await api.patch<ApiEnvelope<AdminUser>>(
      `/admins/${id}/status`,
      { isActive }
    );
    return res.data.data;
  },

  async updatePermissions(
    id: string,
    permissions: Permission[]
  ): Promise<AdminUser> {
    const res = await api.put<ApiEnvelope<AdminUser>>(
      `/admins/${id}/permissions`,
      { permissions }
    );
    return res.data.data;
  },

  async resetPassword(
    id: string,
    data: { newPassword: string; confirmPassword: string }
  ): Promise<void> {
    await api.post(`/admins/${id}/reset-password`, data);
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/admins/${id}`);
  },
};
