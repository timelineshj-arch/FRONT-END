import axios from "axios";
import { api, API_BASE_URL, ApiEnvelope } from "./api";
import {
  DocumentCategory,
  DocumentEntityType,
  DocumentRecord,
} from "@/types/system";

async function rethrowParsedBlobError(err: unknown): Promise<never> {
  if (
    axios.isAxiosError(err) &&
    err.response &&
    err.response.data instanceof Blob
  ) {
    try {
      const text = await err.response.data.text();
      if (text) {
        err.response.data = JSON.parse(text);
      }
    } catch {
      // Leave non-JSON Blob untouched so parseApiError uses its status fallback
    }
  }
  throw err;
}

export const documentService = {
  async upload(params: {
    file: File;
    entityType: DocumentEntityType;
    companyId?: string;
    employeeId?: string;
    companyOwnerId?: string;
    category: DocumentCategory;
    issueDate?: string;
    expiryDate?: string;
    replaceExisting?: boolean;
  }): Promise<DocumentRecord> {
    const formData = new FormData();
    formData.append("file", params.file);
    formData.append("entityType", params.entityType);
    if (params.companyId) formData.append("companyId", params.companyId);
    if (params.employeeId) formData.append("employeeId", params.employeeId);
    if (params.companyOwnerId) {
      formData.append("companyOwnerId", params.companyOwnerId);
    }
    formData.append("category", params.category);
    if (params.issueDate) formData.append("issueDate", params.issueDate);
    if (params.expiryDate) formData.append("expiryDate", params.expiryDate);
    formData.append(
      "replaceExisting",
      params.replaceExisting ? "true" : "false"
    );

    const res = await api.post<ApiEnvelope<DocumentRecord>>(
      "/documents/upload",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      }
    );
    return res.data.data;
  },

  async replace(
    id: string,
    params: { file: File; issueDate?: string; expiryDate?: string }
  ): Promise<DocumentRecord> {
    const formData = new FormData();
    formData.append("file", params.file);
    formData.append("replaceFile", "true");
    if (params.issueDate !== undefined) {
      formData.append("issueDate", params.issueDate);
    }
    if (params.expiryDate !== undefined) {
      formData.append("expiryDate", params.expiryDate);
    }

    const res = await api.post<ApiEnvelope<DocumentRecord>>(
      `/documents/${id}/replace`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      }
    );
    return res.data.data;
  },

  async updateMetadata(
    id: string,
    params: { issueDate?: string | null; expiryDate?: string | null }
  ): Promise<DocumentRecord> {
    const res = await api.patch<ApiEnvelope<DocumentRecord>>(
      `/documents/${id}`,
      params
    );
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/documents/${id}`);
  },

  async fetchInlineBlob(
    id: string,
    fallbackMimeType?: string,
    signal?: AbortSignal
  ): Promise<Blob> {
    try {
      const res = await api.get<Blob>(`/documents/${id}?inline=1`, {
        responseType: "blob",
        signal,
      });
      const blob = res.data;
      if (
        fallbackMimeType &&
        (!blob.type || blob.type === "application/octet-stream")
      ) {
        return new Blob([blob], { type: fallbackMimeType });
      }
      return blob;
    } catch (err) {
      return rethrowParsedBlobError(err);
    }
  },

  async downloadFile(id: string, filename: string): Promise<void> {
    try {
      const res = await api.get<Blob>(`/documents/${id}/download`, {
        responseType: "blob",
      });
      const objectUrl = URL.createObjectURL(res.data);
      try {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = filename || "document";
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    } catch (err) {
      return rethrowParsedBlobError(err);
    }
  },

  getInlineViewUrl(id: string): string {
    return `${API_BASE_URL}/documents/${id}?inline=1`;
  },

  getDownloadUrl(id: string): string {
    return `${API_BASE_URL}/documents/${id}/download`;
  },
};
