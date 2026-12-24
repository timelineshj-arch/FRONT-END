import { api, ApiEnvelope } from "./api";
import {
  DocumentCategory,
  DocumentRecord,
  Employee,
  EmployeeCategoryStatus,
  NotificationItem,
  PaginationMeta,
} from "@/types/system";

export interface EmployeeDetailsResponse {
  employee: Employee;
  company: { id: string; name: string };
  documents: DocumentRecord[];
  categoryStatus: EmployeeCategoryStatus[];
  notifications: NotificationItem[];
}

export interface EmployeeFormInput {
  name: string;
  email?: string;
  phone?: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  labourCardNumber?: string;
  emiratesIdNumber?: string;
  companyId?: string;
}

export const employeeService = {
  async list(params: {
    companyId?: string;
    search?: string;
    expiryStatus?: string;
    documentCategory?: DocumentCategory | "";
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  }): Promise<{ items: Employee[]; meta: PaginationMeta }> {
    const res = await api.get<ApiEnvelope<Employee[], PaginationMeta>>(
      "/employees",
      { params }
    );
    return {
      items: res.data.data,
      meta: res.data.meta!,
    };
  },

  async listByCompany(
    companyId: string,
    params: {
      search?: string;
      expiryStatus?: string;
      documentCategory?: DocumentCategory | "";
      sortBy?: string;
      sortOrder?: "asc" | "desc";
      page?: number;
      limit?: number;
    }
  ): Promise<{ items: Employee[]; meta: PaginationMeta }> {
    const res = await api.get<ApiEnvelope<Employee[], PaginationMeta>>(
      `/companies/${companyId}/employees`,
      { params }
    );
    return {
      items: res.data.data,
      meta: res.data.meta!,
    };
  },

  async createForCompany(
    companyId: string,
    data: EmployeeFormInput
  ): Promise<Employee> {
    const res = await api.post<ApiEnvelope<Employee>>(
      `/companies/${companyId}/employees`,
      data
    );
    return res.data.data;
  },

  async getById(id: string): Promise<EmployeeDetailsResponse> {
    const res = await api.get<ApiEnvelope<EmployeeDetailsResponse>>(
      `/employees/${id}`
    );
    return res.data.data;
  },

  async update(id: string, data: EmployeeFormInput): Promise<Employee> {
    const res = await api.put<ApiEnvelope<Employee>>(`/employees/${id}`, data);
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/employees/${id}`);
  },
};
