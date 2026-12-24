import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

// Client-side API requests route through the local Next.js API proxy (/api/[...path])
export const API_BASE_URL = "/api";

function getCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30_000,
  headers: {
    "X-Requested-With": "XMLHttpRequest",
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  config.headers = config.headers ?? {};
  config.headers["X-Requested-With"] = "XMLHttpRequest";
  const csrfToken = getCookieValue("tbs_csrf_token");
  if (csrfToken) {
    config.headers["X-CSRF-Token"] = csrfToken;
  }
  return config;
});

let refreshPromise: Promise<void> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (!originalRequest || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    const url = originalRequest.url ?? "";
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/logout");

    if (originalRequest._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = api
          .post("/auth/refresh")
          .then(() => undefined)
          .finally(() => {
            refreshPromise = null;
          });
      }
      await refreshPromise;
      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export interface ApiEnvelope<T, M = undefined> {
  success: boolean;
  message?: string;
  data: T;
  meta?: M;
}

export type ParsedApiErrorKind =
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "network"
  | "server"
  | "unknown";

export interface ParsedApiError {
  kind: ParsedApiErrorKind;
  status?: number;
  message: string;
  fieldErrors: Record<string, string>;
}

function addFieldErrorsFromRecord(
  target: Record<string, string>,
  source: Record<string, unknown>
): void {
  for (const [key, val] of Object.entries(source)) {
    if (typeof val === "string" && val.trim()) {
      if (!target[key]) target[key] = val.trim();
    } else if (Array.isArray(val) && val.length > 0) {
      const firstStr = val.find((v) => typeof v === "string" && v.trim());
      if (typeof firstStr === "string" && !target[key]) {
        target[key] = firstStr.trim();
      }
    }
  }
}

function extractFieldErrors(data: Record<string, unknown>): Record<string, string> {
  const fieldErrors: Record<string, string> = {};

  // 1. Zod issue array: { errors: [{ path: ["companyName"], message: "..." }] }
  if (Array.isArray(data.errors)) {
    for (const item of data.errors) {
      if (typeof item === "object" && item !== null) {
        const issue = item as { path?: unknown; message?: unknown };
        if (typeof issue.message === "string" && issue.message.trim()) {
          const pathKey =
            Array.isArray(issue.path) && issue.path.length > 0
              ? issue.path.join(".")
              : "_form";
          if (!fieldErrors[pathKey]) {
            fieldErrors[pathKey] = issue.message.trim();
          }
        }
      }
    }
  } else if (
    data.errors &&
    typeof data.errors === "object" &&
    !Array.isArray(data.errors)
  ) {
    addFieldErrorsFromRecord(
      fieldErrors,
      data.errors as Record<string, unknown>
    );
  }

  // 2. Backend error.details object: { error: { details: { email: ["Invalid email"] } } }
  const errObj =
    data.error && typeof data.error === "object"
      ? (data.error as Record<string, unknown>)
      : null;

  if (errObj?.details && typeof errObj.details === "object") {
    const detailsObj = errObj.details as Record<string, unknown>;
    if (
      detailsObj.fieldErrors &&
      typeof detailsObj.fieldErrors === "object"
    ) {
      addFieldErrorsFromRecord(
        fieldErrors,
        detailsObj.fieldErrors as Record<string, unknown>
      );
    } else {
      addFieldErrorsFromRecord(fieldErrors, detailsObj);
    }
  }

  // 3. Top-level details object: { details: { ... } }
  if (data.details && typeof data.details === "object") {
    addFieldErrorsFromRecord(
      fieldErrors,
      data.details as Record<string, unknown>
    );
  }

  return fieldErrors;
}

const GENERIC_VALIDATION_MESSAGES = new Set([
  "validation failed",
  "invalid request",
  "bad request",
  "invalid query parameters",
  "invalid route parameters",
]);

export function parseApiError(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): ParsedApiError {
  if (axios.isAxiosError(err)) {
    if (!err.response || err.code === "ERR_NETWORK" || err.code === "ECONNABORTED") {
      return {
        kind: "network",
        message:
          err.code === "ECONNABORTED"
            ? "The request timed out. Please try again."
            : "Unable to connect to the server. Please check your connection and try again.",
        fieldErrors: {},
      };
    }

    const status = err.response.status;
    const rawData = err.response.data;
    const data =
      rawData && typeof rawData === "object"
        ? (rawData as Record<string, unknown>)
        : {};

    const fieldErrors = extractFieldErrors(data);
    const errObj =
      data.error && typeof data.error === "object"
        ? (data.error as Record<string, unknown>)
        : null;

    let rawMessage =
      (typeof errObj?.message === "string" && errObj.message.trim()) ||
      (typeof data.message === "string" && data.message.trim()) ||
      (typeof data.error === "string" && data.error.trim()) ||
      "";

    if (status >= 500) {
      return {
        kind: "server",
        status,
        message:
          rawMessage && !rawMessage.includes("at ")
            ? rawMessage
            : "An unexpected server error occurred. Please try again.",
        fieldErrors: {},
      };
    }

    const fieldMessages = Object.values(fieldErrors).filter(Boolean);
    if (
      fieldMessages.length > 0 &&
      (!rawMessage ||
        GENERIC_VALIDATION_MESSAGES.has(rawMessage.toLowerCase()) ||
        rawMessage.toLowerCase().startsWith("validation failed"))
    ) {
      rawMessage = fieldMessages.join(" ");
    }

    if (status === 401) {
      return {
        kind: "unauthorized",
        status,
        message:
          rawMessage || "Authentication required. Please sign in again.",
        fieldErrors,
      };
    }

    if (status === 403) {
      return {
        kind: "forbidden",
        status,
        message:
          rawMessage || "You do not have permission to perform this action.",
        fieldErrors,
      };
    }

    if (status === 413) {
      const fileMsg =
        rawMessage || "File size exceeds the allowed upload limit.";
      return {
        kind: "validation",
        status,
        message: fileMsg,
        fieldErrors: {
          ...fieldErrors,
          file: fieldErrors.file || fileMsg,
        },
      };
    }

    return {
      kind:
        status === 400 || status === 422 || Object.keys(fieldErrors).length > 0
          ? "validation"
          : "unknown",
      status,
      message: rawMessage || fallback,
      fieldErrors,
    };
  }

  if (err instanceof Error && err.message) {
    return {
      kind: "unknown",
      message: err.message,
      fieldErrors: {},
    };
  }

  return {
    kind: "unknown",
    message: fallback,
    fieldErrors: {},
  };
}

export function getApiErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  return parseApiError(err, fallback).message;
}

export function pickUnmappedErrors(
  fieldErrors: Record<string, string>,
  mappedKeys: readonly string[]
): string[] {
  const mappedSet = new Set(mappedKeys);
  return Object.entries(fieldErrors)
    .filter(([key]) => !mappedSet.has(key))
    .map(([, msg]) => msg);
}
