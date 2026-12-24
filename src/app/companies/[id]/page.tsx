"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import {
  CompanyDetailsResponse,
  companyService,
} from "@/services/company.service";
import { employeeService } from "@/services/employee.service";
import { getApiErrorMessage, parseApiError, pickUnmappedErrors } from "@/services/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  CompanyAdditionalField,
  CompanyOwner,
  DocumentCategory,
  DocumentRecord,
  Employee,
  PaginationMeta,
} from "@/types/system";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Pagination } from "@/components/ui/Pagination";
import {
  Skeleton,
  StatCardSkeleton,
  TableSkeleton,
} from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { CompanyFormModal } from "@/components/companies/CompanyFormModal";
import { EmployeeFormModal } from "@/components/employees/EmployeeFormModal";
import {
  CATEGORY_LABELS,
  DocumentMetaBadge,
  DocumentPreviewModal,
  DocumentRowActions,
  DocumentUploadModal,
  mergeSavedDocument,
  removeDocumentFromList,
} from "@/components/documents/DocumentManager";
import { ExpiryStatusBadge } from "@/app/companies/page";
import { ToastMessage } from "@/types/work";

const COMPANY_PRIMARY_DOC_CATEGORIES: DocumentCategory[] = [
  "TRADE_LICENCE",
  "E_CHANNEL",
  "ESTABLISHMENT_CARD",
  "TENANCY",
];

const COMPANY_DOC_CATEGORIES: DocumentCategory[] = [
  ...COMPANY_PRIMARY_DOC_CATEGORIES,
  "OTHER",
];

export default function CompanyDetailsPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const router = useRouter();
  const { can } = useAuth();

  const [details, setDetails] = useState<CompanyDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Company edit/delete
  const [editCompanyOpen, setEditCompanyOpen] = useState(false);
  const [deleteCompanyOpen, setDeleteCompanyOpen] = useState(false);

  // Owners modal
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<CompanyOwner | null>(null);
  const [deletingOwner, setDeletingOwner] = useState<CompanyOwner | null>(null);
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerEmiratesId, setOwnerEmiratesId] = useState("");

  // Additional fields modal
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [editingField, setEditingField] =
    useState<CompanyAdditionalField | null>(null);
  const [deletingField, setDeletingField] =
    useState<CompanyAdditionalField | null>(null);
  const [fieldName, setFieldName] = useState("");
  const [fieldValue, setFieldValue] = useState("");

  // Documents
  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [docDefaultCategory, setDocDefaultCategory] =
    useState<DocumentCategory>("TRADE_LICENCE");
  const [replacingDoc, setReplacingDoc] = useState<DocumentRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);

  // Employees section
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [empMeta, setEmpMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [empSearch, setEmpSearch] = useState("");
  const debouncedEmpSearch = useDebouncedValue(empSearch, 300);
  const [empExpiry, setEmpExpiry] = useState("all");
  const [empDocCat, setEmpDocCat] = useState<DocumentCategory | "">("");
  const [empPage, setEmpPage] = useState(1);
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(
    null
  );

  const [ownerFieldErrors, setOwnerFieldErrors] = useState<
    Record<string, string>
  >({});
  const [ownerGeneralError, setOwnerGeneralError] = useState<string | null>(
    null
  );
  const [fieldItemErrors, setFieldItemErrors] = useState<
    Record<string, string>
  >({});
  const [fieldItemGeneralError, setFieldItemGeneralError] = useState<
    string | null
  >(null);

  const canEditCompany = can("companies.edit");
  const canDeleteCompany = can("companies.delete");
  const canManageOwners = can("company_owners.manage");
  const canManageFields = can("company_additional_data.manage");
  const canUploadDocs = can("documents.upload");
  const canViewEmployees = can("employees.view");
  const canCreateEmployee = can("employees.create");
  const canEditEmployee = can("employees.edit");
  const canDeleteEmployee = can("employees.delete");

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const loadDetails = useCallback(async () => {
    setLoading(true);
    try {
      const data = await companyService.getById(companyId);
      setDetails(data);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Unable to load company details",
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  const loadEmployees = useCallback(async () => {
    if (!canViewEmployees) return;
    try {
      const res = await employeeService.listByCompany(companyId, {
        search: debouncedEmpSearch,
        expiryStatus: empExpiry,
        documentCategory: empDocCat,
        page: empPage,
        limit: 10,
      });
      setEmployees(res.items);
      setEmpMeta(res.meta);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to load employees",
        description: getApiErrorMessage(err),
      });
    }
  }, [canViewEmployees, companyId, debouncedEmpSearch, empDocCat, empExpiry, empPage]);

  useEffect(() => {
    let active = true;
    void companyService
      .getById(companyId)
      .then((data) => {
        if (active) setDetails(data);
      })
      .catch((err) => {
        if (!active) return;
        const id = `toast_${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          {
            id,
            type: "error",
            title: "Unable to load company details",
            description: getApiErrorMessage(err),
          },
        ]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (!canViewEmployees) return;
    let active = true;
    void employeeService
      .listByCompany(companyId, {
        search: debouncedEmpSearch,
        expiryStatus: empExpiry,
        documentCategory: empDocCat,
        page: empPage,
        limit: 10,
      })
      .then((res) => {
        if (!active) return;
        setEmployees(res.items);
        setEmpMeta(res.meta);
      })
      .catch((err) => {
        if (!active) return;
        const id = `toast_${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          {
            id,
            type: "error",
            title: "Failed to load employees",
            description: getApiErrorMessage(err),
          },
        ]);
      });
    return () => {
      active = false;
    };
  }, [canViewEmployees, companyId, debouncedEmpSearch, empDocCat, empExpiry, empPage]);

  const handleSaveOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    const localErrors: Record<string, string> = {};
    if (!ownerName.trim()) {
      localErrors.name = "Owner name is required.";
    }
    if (
      ownerEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())
    ) {
      localErrors.email = "Please enter a valid email address.";
    }
    if (Object.keys(localErrors).length > 0) {
      setOwnerFieldErrors(localErrors);
      setOwnerGeneralError(null);
      return;
    }

    setOwnerFieldErrors({});
    setOwnerGeneralError(null);
    try {
      if (editingOwner) {
        await companyService.updateOwner(companyId, editingOwner.id, {
          name: ownerName,
          phone: ownerPhone,
          email: ownerEmail,
          emiratesId: ownerEmiratesId,
        });
      } else {
        await companyService.addOwner(companyId, {
          name: ownerName,
          phone: ownerPhone,
          email: ownerEmail,
          emiratesId: ownerEmiratesId,
        });
      }
      setOwnerModalOpen(false);
      pushToast({ type: "success", title: "Owner saved" });
      await loadDetails();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to save owner.");
      setOwnerFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "name",
        "phone",
        "email",
        "emiratesId",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setOwnerGeneralError(unmapped[0] ?? parsed.message);
      }
    }
  };

  const handleSaveField = async (e: React.FormEvent) => {
    e.preventDefault();
    const localErrors: Record<string, string> = {};
    if (!fieldName.trim()) {
      localErrors.fieldName = "Field name is required.";
    }
    if (!fieldValue.trim()) {
      localErrors.fieldValue = "Field value is required.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldItemErrors(localErrors);
      setFieldItemGeneralError(null);
      return;
    }

    setFieldItemErrors({});
    setFieldItemGeneralError(null);
    try {
      if (editingField) {
        await companyService.updateAdditionalField(companyId, editingField.id, {
          fieldName,
          fieldValue,
        });
      } else {
        await companyService.addAdditionalField(companyId, {
          fieldName,
          fieldValue,
        });
      }
      setFieldModalOpen(false);
      pushToast({ type: "success", title: "Additional field saved" });
      await loadDetails();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to save field.");
      setFieldItemErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "fieldName",
        "fieldValue",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setFieldItemGeneralError(unmapped[0] ?? parsed.message);
      }
    }
  };

  const handleDeleteCompany = async () => {
    try {
      await companyService.remove(companyId);
      router.replace("/companies");
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to archive company",
        description: getApiErrorMessage(err),
      });
    }
  };

  return (
    <AppShell
      title={details?.company.name ?? "Company Dashboard"}
      description={
        details
          ? `${details.company.email || "No email"} · ${details.company.phone || "No phone"}${
              details.company.alternativePhone
                ? ` · Alt: ${details.company.alternativePhone}`
                : ""
            }`
          : "Company profile, documents, owners, employees, and alerts."
      }
      requiredPermission="companies.view"
      actions={
        <div className="flex items-center gap-2">
          <Link href="/companies">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </Button>
          </Link>
          {canEditCompany && details && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEditCompanyOpen(true)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Company</span>
            </Button>
          )}
          {canDeleteCompany && details && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteCompanyOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          )}
        </div>
      }
    >
      {loading || !details ? (
        <div
          className="space-y-6"
          aria-busy="true"
          aria-label="Loading company dashboard"
        >
          {/* Summary Cards Skeleton */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>

          {/* Section A Skeleton: Company Info & Documents */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="h-8 w-32 rounded-md" />
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-28" />
                </div>
              ))}
            </div>
            <div className="border-t border-slate-200 px-5 py-4 space-y-3">
              <Skeleton className="h-3 w-36" />
              <div className="divide-y divide-slate-200 rounded border border-slate-200">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-5 w-16 rounded" />
                      </div>
                      <Skeleton className="h-3 w-48" />
                    </div>
                    <Skeleton className="h-8 w-24 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Sections B & C Skeleton: Owners & Additional Info */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {Array.from({ length: 2 }).map((_, idx) => (
              <section
                key={idx}
                className="rounded-md border border-slate-200 bg-white shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-8 w-24 rounded-md" />
                </div>
                <div className="divide-y divide-slate-200">
                  {Array.from({ length: 2 }).map((__, row) => (
                    <div
                      key={row}
                      className="flex items-center justify-between px-5 py-3"
                    >
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-36" />
                        <Skeleton className="h-3 w-44" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Skeleton className="h-7 w-7 rounded-md" />
                        <Skeleton className="h-7 w-7 rounded-md" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Section D Skeleton: Employees */}
          {canViewEmployees && (
            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-8 w-28 rounded-md" />
              </div>
              <div className="grid grid-cols-1 gap-2.5 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <Skeleton className="h-9 w-full rounded-md" />
                <Skeleton className="h-9 w-full rounded-md" />
                <Skeleton className="h-9 w-full rounded-md" />
              </div>
              <TableSkeleton
                compactHeader
                rows={4}
                columns={[
                  { header: "Employee Name", widthClass: "w-36" },
                  { header: "Contact", twoLine: true, widthClass: "w-40" },
                  { header: "Expiry Date", widthClass: "w-24" },
                  {
                    header: "Document Status",
                    pill: true,
                    secondPill: true,
                    widthClass: "w-24",
                  },
                  { header: "Actions", align: "right", actionsCount: 3 },
                ]}
              />
            </section>
          )}

          {/* Section E Skeleton: Alerts */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <Skeleton className="h-4 w-56" />
            </div>
            <div className="divide-y divide-slate-200">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between px-5 py-3"
                >
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-64 max-w-full" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded" />
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Total Employees
              </p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {details.summary.totalEmployees}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Active Alerts
              </p>
              <p className="mt-1 text-2xl font-semibold text-[#0f2440]">
                {details.summary.activeAlerts}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Expired Documents
              </p>
              <p className="mt-1 text-2xl font-semibold text-rose-700">
                {details.summary.expiredDocuments}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Upcoming Expiries
              </p>
              <p className="mt-1 text-2xl font-semibold text-amber-700">
                {details.summary.upcomingExpiries}
              </p>
            </div>
          </div>

          {/* A. Company Information & Documents */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                A. Company Information &amp; Documents
              </h2>
              {canUploadDocs && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const nextMissing =
                      COMPANY_PRIMARY_DOC_CATEGORIES.find(
                        (cat) => !details.documents.some((d) => d.category === cat)
                      ) ?? "OTHER";
                    setReplacingDoc(null);
                    setDocDefaultCategory(nextMissing);
                    setDocUploadOpen(true);
                  }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Document</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Issue Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.company.issueDate
                    ? formatDisplayDate(details.company.issueDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Expiry Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.company.expiryDate
                    ? formatDisplayDate(details.company.expiryDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  E-Channel Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.company.eChannelDate
                    ? formatDisplayDate(details.company.eChannelDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Trade Licence Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.company.tradeLicenceDate
                    ? formatDisplayDate(details.company.tradeLicenceDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Establishment Card Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.company.establishmentCardDate
                    ? formatDisplayDate(details.company.establishmentCardDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Tenancy Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.company.tenancyDate
                    ? formatDisplayDate(details.company.tenancyDate)
                    : "—"}
                </p>
              </div>
            </div>

            {/* Associated Documents by Category */}
            <div className="border-t border-slate-200 px-5 py-4 space-y-4">
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Company Documents
                </h3>
                <div className="divide-y divide-slate-200 rounded border border-slate-200">
                  {COMPANY_PRIMARY_DOC_CATEGORIES.map((cat) => {
                    const doc =
                      details.documents.find((d) => d.category === cat) ?? null;
                    return (
                      <div
                        key={cat}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-900">
                              {CATEGORY_LABELS[cat]}
                            </span>
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${
                                doc
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-slate-50 text-slate-600"
                              }`}
                            >
                              {doc ? "Uploaded" : "Missing"}
                            </span>
                          </div>
                          {doc && <DocumentMetaBadge doc={doc} />}
                        </div>

                        <div>
                          {doc ? (
                            <DocumentRowActions
                              doc={doc}
                              onPreview={setPreviewDoc}
                              onReplace={(d) => {
                                setDocDefaultCategory(d.category);
                                setReplacingDoc(d);
                                setDocUploadOpen(true);
                              }}
                              onDeleted={(docId) => {
                                setDetails((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        documents: removeDocumentFromList(
                                          prev.documents,
                                          docId
                                        ),
                                      }
                                    : prev
                                );
                                pushToast({
                                  type: "success",
                                  title: "Document deleted",
                                });
                                void loadDetails();
                              }}
                              onError={(msg) =>
                                pushToast({ type: "error", title: msg })
                              }
                            />
                          ) : canUploadDocs ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setReplacingDoc(null);
                                setDocDefaultCategory(cat);
                                setDocUploadOpen(true);
                              }}
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>Upload</span>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {(() => {
                const otherDocs = details.documents.filter(
                  (d) => !COMPANY_PRIMARY_DOC_CATEGORIES.includes(d.category)
                );
                if (otherDocs.length === 0) return null;
                return (
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Other Company Documents
                    </h4>
                    <div className="divide-y divide-slate-200 rounded border border-slate-200">
                      {otherDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-0.5">
                            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {CATEGORY_LABELS[doc.category]}
                            </span>
                            <DocumentMetaBadge doc={doc} />
                          </div>
                          <DocumentRowActions
                            doc={doc}
                            onPreview={setPreviewDoc}
                            onReplace={(d) => {
                              setDocDefaultCategory(d.category);
                              setReplacingDoc(d);
                              setDocUploadOpen(true);
                            }}
                            onDeleted={(docId) => {
                              setDetails((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      documents: removeDocumentFromList(
                                        prev.documents,
                                        docId
                                      ),
                                    }
                                  : prev
                              );
                              pushToast({
                                type: "success",
                                title: "Document deleted",
                              });
                              void loadDetails();
                            }}
                            onError={(msg) =>
                              pushToast({ type: "error", title: msg })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>

          {/* B. Company Owners & C. Additional Information */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  B. Company Owners
                </h2>
                {canManageOwners && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingOwner(null);
                      setOwnerName("");
                      setOwnerPhone("");
                      setOwnerEmail("");
                      setOwnerEmiratesId("");
                      setOwnerFieldErrors({});
                      setOwnerGeneralError(null);
                      setOwnerModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Owner</span>
                  </Button>
                )}
              </div>
              {details.owners.length === 0 ? (
                <p className="p-5 text-xs text-slate-500">
                  No owners recorded.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {details.owners.map((owner) => (
                    <div
                      key={owner.id}
                      className="flex items-start justify-between gap-2 px-5 py-3"
                    >
                      <div className="text-xs">
                        <p className="text-sm font-medium text-slate-900">
                          {owner.name}
                        </p>
                        <p className="text-slate-600">
                          {owner.phone || "—"} &middot; {owner.email || "—"}
                        </p>
                        {owner.emiratesId && (
                          <p className="text-slate-500">
                            Emirates ID: {owner.emiratesId}
                          </p>
                        )}
                      </div>
                      {canManageOwners && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingOwner(owner);
                              setOwnerName(owner.name);
                              setOwnerPhone(owner.phone);
                              setOwnerEmail(owner.email);
                              setOwnerEmiratesId(owner.emiratesId);
                              setOwnerFieldErrors({});
                              setOwnerGeneralError(null);
                              setOwnerModalOpen(true);
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-700 hover:bg-rose-50"
                            onClick={() => setDeletingOwner(owner)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  C. Additional Information
                </h2>
                {canManageFields && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingField(null);
                      setFieldName("");
                      setFieldValue("");
                      setFieldItemErrors({});
                      setFieldItemGeneralError(null);
                      setFieldModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Field</span>
                  </Button>
                )}
              </div>
              {details.additionalFields.length === 0 ? (
                <p className="p-5 text-xs text-slate-500">
                  No custom fields added.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {details.additionalFields.map((field) => (
                    <div
                      key={field.id}
                      className="flex items-center justify-between gap-2 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase text-slate-500">
                          {field.fieldName}
                        </p>
                        <p className="text-sm text-slate-900 break-words">
                          {field.fieldValue}
                        </p>
                      </div>
                      {canManageFields && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingField(field);
                              setFieldName(field.fieldName);
                              setFieldValue(field.fieldValue);
                              setFieldItemErrors({});
                              setFieldItemGeneralError(null);
                              setFieldModalOpen(true);
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-700 hover:bg-rose-50"
                            onClick={() => setDeletingField(field)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* D. Employees */}
          {canViewEmployees && (
            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#0f2440]" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    D. Employees
                  </h2>
                </div>
                {canCreateEmployee && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setEditingEmployee(null);
                      setEmpModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Employee</span>
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-b border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={empSearch}
                    onChange={(e) => {
                      setEmpSearch(e.target.value);
                      setEmpPage(1);
                    }}
                    placeholder="Search employee..."
                    className="block h-9 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-xs"
                  />
                </div>
                <select
                  value={empExpiry}
                  onChange={(e) => {
                    setEmpExpiry(e.target.value);
                    setEmpPage(1);
                  }}
                  className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="all">All Expiry States</option>
                  <option value="valid">Valid</option>
                  <option value="upcoming">Upcoming Expiry</option>
                  <option value="expired">Expired</option>
                </select>
                <select
                  value={empDocCat}
                  onChange={(e) => {
                    setEmpDocCat(e.target.value as DocumentCategory | "");
                    setEmpPage(1);
                  }}
                  className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                >
                  <option value="">All Document Categories</option>
                  <option value="LABOUR_CARD">Labour Card</option>
                  <option value="EMIRATES_ID">Emirates ID</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="RESIDENCY">Residency</option>
                  <option value="PHOTO">Photo</option>
                </select>
              </div>

              {employees.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  No employees found for this company.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-2.5">Employee Name</th>
                        <th className="px-4 py-2.5">Contact</th>
                        <th className="px-4 py-2.5">Expiry Date</th>
                        <th className="px-4 py-2.5">Document Status</th>
                        <th className="px-4 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {employees.map((emp) => (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <Link
                              href={`/employees/${emp.id}`}
                              className="hover:text-[#0284c7] hover:underline"
                            >
                              {emp.name}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <div>{emp.email || "—"}</div>
                            <div>{emp.phone || "—"}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            {emp.expiryDate
                              ? formatDisplayDate(emp.expiryDate)
                              : "—"}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <ExpiryStatusBadge
                                indicator={emp.expiryIndicator}
                              />
                              <span className="text-xs text-slate-500">
                                {emp.documentCount ?? 0}/5 docs
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <Link href={`/employees/${emp.id}`}>
                                <Button variant="ghost" size="sm">
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                              {canEditEmployee && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingEmployee(emp);
                                    setEmpModalOpen(true);
                                  }}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canDeleteEmployee && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-700 hover:bg-rose-50"
                                  onClick={() => setDeletingEmployee(emp)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="p-3">
                <Pagination meta={empMeta} onPageChange={setEmpPage} />
              </div>
            </section>
          )}

          {/* E. Notifications */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
              <Bell className="h-4 w-4 text-[#0f2440]" />
              <h2 className="text-sm font-semibold text-slate-900">
                E. Company &amp; Employee Expiry Alerts
              </h2>
            </div>
            {details.notifications.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">
                No active expiry notifications for this company.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200">
                {details.notifications.map((n) => (
                  <li
                    key={n.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {n.title}
                      </p>
                      <p className="text-slate-600">{n.message}</p>
                    </div>
                    {n.employeeId && (
                      <Link href={`/employees/${n.employeeId}`}>
                        <Button variant="secondary" size="sm">
                          View Employee
                        </Button>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Company Edit Modal */}
      <CompanyFormModal
        open={editCompanyOpen}
        editingCompany={details?.company}
        onClose={() => setEditCompanyOpen(false)}
        onSaved={() => {
          pushToast({ type: "success", title: "Company updated" });
          void loadDetails();
        }}
      />

      {/* Owner Add/Edit Modal */}
      {ownerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              {editingOwner ? "Edit Owner" : "Add Owner"}
            </h2>
            <form onSubmit={handleSaveOwner} noValidate className="space-y-3">
              {ownerGeneralError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {ownerGeneralError}
                </div>
              )}
              <Input
                label="Owner Name"
                required
                value={ownerName}
                error={ownerFieldErrors.name}
                onChange={(e) => {
                  setOwnerName(e.target.value);
                  setOwnerFieldErrors((p) => ({ ...p, name: "" }));
                }}
              />
              <Input
                label="Phone"
                value={ownerPhone}
                error={ownerFieldErrors.phone}
                onChange={(e) => {
                  setOwnerPhone(e.target.value);
                  setOwnerFieldErrors((p) => ({ ...p, phone: "" }));
                }}
              />
              <Input
                label="Email"
                type="email"
                value={ownerEmail}
                error={ownerFieldErrors.email}
                onChange={(e) => {
                  setOwnerEmail(e.target.value);
                  setOwnerFieldErrors((p) => ({ ...p, email: "" }));
                }}
              />
              <Input
                label="Emirates ID"
                value={ownerEmiratesId}
                error={ownerFieldErrors.emiratesId}
                onChange={(e) => {
                  setOwnerEmiratesId(e.target.value);
                  setOwnerFieldErrors((p) => ({ ...p, emiratesId: "" }));
                }}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setOwnerModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Owner</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Additional Field Modal */}
      {fieldModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              {editingField ? "Edit Field" : "Add Custom Field"}
            </h2>
            <form onSubmit={handleSaveField} noValidate className="space-y-3">
              {fieldItemGeneralError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {fieldItemGeneralError}
                </div>
              )}
              <Input
                label="Field Name"
                required
                value={fieldName}
                error={fieldItemErrors.fieldName}
                onChange={(e) => {
                  setFieldName(e.target.value);
                  setFieldItemErrors((p) => ({ ...p, fieldName: "" }));
                }}
              />
              <Input
                label="Field Value"
                required
                value={fieldValue}
                error={fieldItemErrors.fieldValue}
                onChange={(e) => {
                  setFieldValue(e.target.value);
                  setFieldItemErrors((p) => ({ ...p, fieldValue: "" }));
                }}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setFieldModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Field</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Form Modal */}
      <EmployeeFormModal
        open={empModalOpen}
        companyId={companyId}
        editingEmployee={editingEmployee}
        onClose={() => setEmpModalOpen(false)}
        onSaved={() => {
          pushToast({
            type: "success",
            title: editingEmployee ? "Employee updated" : "Employee added",
          });
          void loadEmployees();
          void loadDetails();
        }}
      />

      {/* Document Upload / Replace & Preview */}
      <DocumentUploadModal
        open={docUploadOpen}
        entityType="COMPANY"
        companyId={companyId}
        categories={COMPANY_DOC_CATEGORIES}
        defaultCategory={docDefaultCategory}
        replacingDocument={replacingDoc}
        onClose={() => {
          setDocUploadOpen(false);
          setReplacingDoc(null);
        }}
        onUploaded={(saved) => {
          setDetails((prev) =>
            prev
              ? {
                  ...prev,
                  documents: mergeSavedDocument(prev.documents, saved),
                }
              : prev
          );
          pushToast({ type: "success", title: "Document saved" });
          void loadDetails();
        }}
      />
      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {/* Confirm Dialogs */}
      <ConfirmDialog
        open={deleteCompanyOpen}
        title="Archive Company"
        description={`Are you sure you want to archive "${details?.company.name}"? Associated records and audit history will be preserved safely.`}
        confirmLabel="Archive Company"
        confirmVariant="danger"
        onConfirm={() => void handleDeleteCompany()}
        onCancel={() => setDeleteCompanyOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deletingOwner)}
        title="Delete Owner"
        description={`Remove owner "${deletingOwner?.name}" from this company?`}
        confirmLabel="Delete Owner"
        confirmVariant="danger"
        onConfirm={() => {
          if (!deletingOwner) return;
          void companyService
            .deleteOwner(companyId, deletingOwner.id)
            .then(() => {
              setDeletingOwner(null);
              pushToast({ type: "success", title: "Owner deleted" });
              return loadDetails();
            })
            .catch((err) =>
              pushToast({
                type: "error",
                title: "Failed",
                description: getApiErrorMessage(err),
              })
            );
        }}
        onCancel={() => setDeletingOwner(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingField)}
        title="Delete Custom Field"
        description={`Delete custom field "${deletingField?.fieldName}"?`}
        confirmLabel="Delete Field"
        confirmVariant="danger"
        onConfirm={() => {
          if (!deletingField) return;
          void companyService
            .deleteAdditionalField(companyId, deletingField.id)
            .then(() => {
              setDeletingField(null);
              pushToast({ type: "success", title: "Field deleted" });
              return loadDetails();
            })
            .catch((err) =>
              pushToast({
                type: "error",
                title: "Failed",
                description: getApiErrorMessage(err),
              })
            );
        }}
        onCancel={() => setDeletingField(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingEmployee)}
        title="Archive Employee"
        description={`Archive employee "${deletingEmployee?.name}"? Associated work and audit history will be preserved.`}
        confirmLabel="Archive Employee"
        confirmVariant="danger"
        onConfirm={() => {
          if (!deletingEmployee) return;
          void employeeService
            .remove(deletingEmployee.id)
            .then(() => {
              setDeletingEmployee(null);
              pushToast({ type: "success", title: "Employee archived" });
              void loadEmployees();
              return loadDetails();
            })
            .catch((err) =>
              pushToast({
                type: "error",
                title: "Failed",
                description: getApiErrorMessage(err),
              })
            );
        }}
        onCancel={() => setDeletingEmployee(null)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />
    </AppShell>
  );
}
