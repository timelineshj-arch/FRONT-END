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
  ownedDocumentStatus?: DocumentCategoryStatus[];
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
  eChannelIssueDate?: string | null;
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
    title: string;
    username: string;
    password: string;
  }>;
}

const DROPDOWN_CACHE_TTL_MS = 15_000;
let dropdownCache: { data: CompanyOption[]; expiresAt: number } | null = null;
let dropdownInflight: Promise<CompanyOption[]> | null = null;

function invalidateDropdownCache(): void {
  dropdownCache = null;
  dropdownInflight = null;
}

export const companyService = {
  async getDropdown(): Promise<CompanyOption[]> {
    if (dropdownCache && dropdownCache.expiresAt > Date.now()) {
      return dropdownCache.data;
    }
    if (!dropdownInflight) {
      dropdownInflight = api
        .get<ApiEnvelope<CompanyOption[]>>("/companies/dropdown")
        .then((res) => {
          dropdownCache = {
            data: res.data.data,
            expiresAt: Date.now() + DROPDOWN_CACHE_TTL_MS,
          };
          return res.data.data;
        })
        .finally(() => {
          dropdownInflight = null;
        });
    }
    return dropdownInflight;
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

  async create(
    data: CompanyFormInput
  ): Promise<Company & { owners?: CompanyOwner[] }> {
    const res = await api.post<
      ApiEnvelope<Company & { owners?: CompanyOwner[] }>
    >("/companies", data);
    invalidateDropdownCache();
    return res.data.data;
  },

  async update(id: string, data: CompanyFormInput): Promise<Company> {
    const res = await api.put<ApiEnvelope<Company>>(`/companies/${id}`, data);
    invalidateDropdownCache();
    return res.data.data;
  },

  async updateEChannelDates(
    id: string,
    data: { issueDate?: string | null; expiryDate?: string | null }
  ): Promise<{ company: Company; document: DocumentRecord | null }> {
    const res = await api.patch<
      ApiEnvelope<{ company: Company; document: DocumentRecord | null }>
    >(`/companies/${id}/e-channel-dates`, data);
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/companies/${id}`);
    invalidateDropdownCache();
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
    data: { title: string; username: string; password: string }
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
    data: { title: string; username: string; password?: string }
  ): Promise<CompanyAdditionalField> {
    const res = await api.put<ApiEnvelope<CompanyAdditionalField>>(
      `/companies/${companyId}/additional-fields/${fieldId}`,
      data
    );
    return res.data.data;
  },

  async revealAdditionalFieldPassword(
    companyId: string,
    fieldId: string
  ): Promise<{ id: string; password: string }> {
    const res = await api.get<ApiEnvelope<{ id: string; password: string }>>(
      `/companies/${companyId}/additional-fields/${fieldId}/reveal`
    );
    return res.data.data;
  },

  async deleteAdditionalField(companyId: string, fieldId: string): Promise<void> {
    await api.delete(`/companies/${companyId}/additional-fields/${fieldId}`);
  },
};
