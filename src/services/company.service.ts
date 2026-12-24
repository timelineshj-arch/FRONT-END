import { api, ApiEnvelope } from "./api";
import {
  Company,
  CompanyAdditionalField,
  CompanyOption,
  CompanyOwner,
  DocumentCategoryStatus,
  DocumentRecord,
  NotificationItem,
  PaginationMeta,
} from "@/types/system";

export interface CompanyDetailsResponse {
  company: Company;
  owners: CompanyOwner[];
  additionalFields: CompanyAdditionalField[];
  documents: DocumentRecord[];
  categoryStatus?: DocumentCategoryStatus[];
  notifications: NotificationItem[];
  summary: {
    totalEmployees: number;
    activeAlerts: number;
    expiredDocuments: number;
    upcomingExpiries: number;
  };
}

export interface CompanyFormInput {
  name: string;
  email?: string;
  phone?: string;
  alternativePhone?: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  tradeLicenceDate?: string | null;
  eChannelDate?: string | null;
  establishmentCardDate?: string | null;
  tenancyDate?: string | null;
  owners?: Array<{
    name: string;
    phone?: string;
    email?: string;
    emiratesId?: string;
  }>;
  additionalFields?: Array<{
    fieldName: string;
    fieldValue: string;
  }>;
}

export const companyService = {
  async getDropdown(): Promise<CompanyOption[]> {
    const res = await api.get<ApiEnvelope<CompanyOption[]>>(
      "/companies/dropdown"
    );
    return res.data.data;
  },

  async list(params: {
    search?: string;
    companyName?: string;
    expiryStatus?: string;
    issueDate?: string;
    expiryDate?: string;
    upcomingExpiry?: string;
    expiredDocuments?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    page?: number;
    limit?: number;
  }): Promise<{ items: Company[]; meta: PaginationMeta }> {
    const res = await api.get<ApiEnvelope<Company[], PaginationMeta>>(
      "/companies",
      { params }
    );
    return {
      items: res.data.data,
      meta: res.data.meta!,
    };
  },

  async getById(id: string): Promise<CompanyDetailsResponse> {
    const res = await api.get<ApiEnvelope<CompanyDetailsResponse>>(
      `/companies/${id}`
    );
    return res.data.data;
  },

  async create(data: CompanyFormInput): Promise<Company> {
    const res = await api.post<ApiEnvelope<Company>>("/companies", data);
    return res.data.data;
  },

  async update(id: string, data: CompanyFormInput): Promise<Company> {
    const res = await api.put<ApiEnvelope<Company>>(`/companies/${id}`, data);
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/companies/${id}`);
  },

  // Owners
  async addOwner(
    companyId: string,
    data: { name: string; phone?: string; email?: string; emiratesId?: string }
  ): Promise<CompanyOwner> {
    const res = await api.post<ApiEnvelope<CompanyOwner>>(
      `/companies/${companyId}/owners`,
      data
    );
    return res.data.data;
  },

  async updateOwner(
    companyId: string,
    ownerId: string,
    data: { name: string; phone?: string; email?: string; emiratesId?: string }
  ): Promise<CompanyOwner> {
    const res = await api.put<ApiEnvelope<CompanyOwner>>(
      `/companies/${companyId}/owners/${ownerId}`,
      data
    );
    return res.data.data;
  },

  async deleteOwner(companyId: string, ownerId: string): Promise<void> {
    await api.delete(`/companies/${companyId}/owners/${ownerId}`);
  },

  // Additional Fields
  async addAdditionalField(
    companyId: string,
    data: { fieldName: string; fieldValue: string }
  ): Promise<CompanyAdditionalField> {
    const res = await api.post<ApiEnvelope<CompanyAdditionalField>>(
      `/companies/${companyId}/additional-fields`,
      data
    );
    return res.data.data;
  },

  async updateAdditionalField(
    companyId: string,
    fieldId: string,
    data: { fieldName: string; fieldValue: string }
  ): Promise<CompanyAdditionalField> {
    const res = await api.put<ApiEnvelope<CompanyAdditionalField>>(
      `/companies/${companyId}/additional-fields/${fieldId}`,
      data
    );
    return res.data.data;
  },

  async deleteAdditionalField(companyId: string, fieldId: string): Promise<void> {
    await api.delete(`/companies/${companyId}/additional-fields/${fieldId}`);
  },
};
