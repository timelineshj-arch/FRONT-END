"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Calendar,
  Download,
  Edit2,
  Eye,
  EyeOff,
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
import { documentService } from "@/services/document.service";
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

const COMPANY_UPLOADABLE_DOC_CATEGORIES: DocumentCategory[] = [
  "TRADE_LICENCE",
  "ESTABLISHMENT_CARD",
  "TENANCY",
  "OTHER",
];

const COMPANY_OWNED_DOC_CATEGORIES: DocumentCategory[] = [
  "EMIRATES_ID_COPY",
  "PASSPORT_COPY",
];

const ALLOWED_OWNER_DOC_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "pdf",
  "doc",
  "docx",
]);

export default function CompanyDetailsPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const router = useRouter();
  const { admin, isLoading: authLoading, can } = useAuth();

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
  const [ownerEmiratesIdFile, setOwnerEmiratesIdFile] = useState<File | null>(
    null
  );
  const [ownerPassportFile, setOwnerPassportFile] = useState<File | null>(null);
  const [downloadingOwnerDocId, setDownloadingOwnerDocId] = useState<
    string | null
  >(null);

  // Additional fields / credentials modal
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [editingField, setEditingField] =
    useState<CompanyAdditionalField | null>(null);
  const [deletingField, setDeletingField] =
    useState<CompanyAdditionalField | null>(null);
  const [credTitle, setCredTitle] = useState("");
  const [credUsername, setCredUsername] = useState("");
  const [credPassword, setCredPassword] = useState("");
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [revealedPasswords, setRevealedPasswords] = useState<
    Record<string, string>
  >({});
  const [revealingIds, setRevealingIds] = useState<Record<string, boolean>>({});

  // Documents
  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [docUploadOwnerId, setDocUploadOwnerId] = useState<string | null>(null);
  const [docDefaultCategory, setDocDefaultCategory] =
    useState<DocumentCategory>("TRADE_LICENCE");
  const [replacingDoc, setReplacingDoc] = useState<DocumentRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);

  // E-Channel dates-only modal
  const [eChannelModalOpen, setEChannelModalOpen] = useState(false);
  const [eChannelIssueDate, setEChannelIssueDate] = useState("");
  const [eChannelExpiryDate, setEChannelExpiryDate] = useState("");
  const [eChannelFieldErrors, setEChannelFieldErrors] = useState<
    Record<string, string>
  >({});
  const [eChannelGeneralError, setEChannelGeneralError] = useState<
    string | null
  >(null);
  const [savingEChannel, setSavingEChannel] = useState(false);
  const eChannelLockRef = useRef(false);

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
  const [savingOwner, setSavingOwner] = useState(false);
  const [savingField, setSavingField] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const ownerLockRef = useRef(false);
  const fieldLockRef = useRef(false);
  const confirmLockRef = useRef(false);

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

  const loadDetails = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true);
      }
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
        if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    [companyId]
  );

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
    if (authLoading || !admin) return;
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
  }, [admin, authLoading, companyId]);

  useEffect(() => {
    if (authLoading || !admin || !canViewEmployees) return;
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
  }, [
    admin,
    authLoading,
    canViewEmployees,
    companyId,
    debouncedEmpSearch,
    empDocCat,
    empExpiry,
    empPage,
  ]);

  const validateOwnerFile = (file: File | null): string | null => {
    if (!file) return null;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_OWNER_DOC_EXTENSIONS.has(ext)) {
      return `Unsupported file ".${ext}". Please upload a valid PNG, JPG, JPEG, PDF, DOC, or DOCX file.`;
    }
    return null;
  };

  const handleSaveOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ownerLockRef.current || savingOwner) return;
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
    const eidFileErr = validateOwnerFile(ownerEmiratesIdFile);
    if (eidFileErr) {
      localErrors.emiratesIdCopy = eidFileErr;
    }
    const passportFileErr = validateOwnerFile(ownerPassportFile);
    if (passportFileErr) {
      localErrors.passportCopy = passportFileErr;
    }
    if (Object.keys(localErrors).length > 0) {
      setOwnerFieldErrors(localErrors);
      setOwnerGeneralError(null);
      return;
    }

    ownerLockRef.current = true;
    setSavingOwner(true);
    setOwnerFieldErrors({});
    setOwnerGeneralError(null);
    let savedOwnerRecord: CompanyOwner | null = editingOwner;
    try {
      if (editingOwner) {
        savedOwnerRecord = await companyService.updateOwner(
          companyId,
          editingOwner.id,
          {
            name: ownerName,
            phone: ownerPhone,
            email: ownerEmail,
            emiratesId: ownerEmiratesId,
          }
        );
      } else {
        savedOwnerRecord = await companyService.addOwner(companyId, {
          name: ownerName,
          phone: ownerPhone,
          email: ownerEmail,
          emiratesId: ownerEmiratesId,
        });
      }

      let latestOwner: CompanyOwner = {
        ...savedOwnerRecord,
        emiratesIdCopy:
          savedOwnerRecord.emiratesIdCopy ??
          editingOwner?.emiratesIdCopy ??
          null,
        passportCopy:
          savedOwnerRecord.passportCopy ?? editingOwner?.passportCopy ?? null,
      };

      const upsertOwnerInState = (nextOwner: CompanyOwner) => {
        setDetails((prev) => {
          if (!prev) return prev;
          const exists = prev.owners.some((o) => o.id === nextOwner.id);
          return {
            ...prev,
            owners: exists
              ? prev.owners.map((o) => (o.id === nextOwner.id ? nextOwner : o))
              : [...prev.owners, nextOwner],
          };
        });
      };

      upsertOwnerInState(latestOwner);

      if (canUploadDocs && ownerEmiratesIdFile) {
        try {
          const uploadedEid = await documentService.upload({
            file: ownerEmiratesIdFile,
            entityType: "COMPANY_OWNER",
            companyOwnerId: latestOwner.id,
            category: "EMIRATES_ID_COPY",
            replaceExisting: true,
          });
          latestOwner = { ...latestOwner, emiratesIdCopy: uploadedEid };
          upsertOwnerInState(latestOwner);
          setOwnerEmiratesIdFile(null);
        } catch (uploadErr) {
          setEditingOwner(latestOwner);
          const msg = parseApiError(
            uploadErr,
            "Failed to upload Emirates ID Copy."
          ).message;
          setOwnerFieldErrors((p) => ({ ...p, emiratesIdCopy: msg }));
          setOwnerGeneralError(
            "Owner details saved, but Emirates ID Copy upload failed. Please try again."
          );
          return;
        }
      }

      if (canUploadDocs && ownerPassportFile) {
        try {
          const uploadedPassport = await documentService.upload({
            file: ownerPassportFile,
            entityType: "COMPANY_OWNER",
            companyOwnerId: latestOwner.id,
            category: "PASSPORT_COPY",
            replaceExisting: true,
          });
          latestOwner = { ...latestOwner, passportCopy: uploadedPassport };
          upsertOwnerInState(latestOwner);
          setOwnerPassportFile(null);
        } catch (uploadErr) {
          setEditingOwner(latestOwner);
          const msg = parseApiError(
            uploadErr,
            "Failed to upload Passport Copy."
          ).message;
          setOwnerFieldErrors((p) => ({ ...p, passportCopy: msg }));
          setOwnerGeneralError(
            "Owner details saved, but Passport Copy upload failed. Please try again."
          );
          return;
        }
      }

      setOwnerModalOpen(false);
      pushToast({ type: "success", title: "Owner saved" });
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
    } finally {
      ownerLockRef.current = false;
      setSavingOwner(false);
    }
  };

  const handleSaveField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fieldLockRef.current || savingField) return;
    const localErrors: Record<string, string> = {};
    if (!credTitle.trim()) {
      localErrors.title = "Title is required.";
    }
    if (!credUsername.trim()) {
      localErrors.username = "Username is required.";
    }
    if (!editingField && !credPassword) {
      localErrors.password = "Password is required.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldItemErrors(localErrors);
      setFieldItemGeneralError(null);
      return;
    }

    fieldLockRef.current = true;
    setSavingField(true);
    setFieldItemErrors({});
    setFieldItemGeneralError(null);
    try {
      if (editingField) {
        const updated = await companyService.updateAdditionalField(
          companyId,
          editingField.id,
          {
            title: credTitle,
            username: credUsername,
            ...(credPassword ? { password: credPassword } : {}),
          }
        );
        if (credPassword) {
          setRevealedPasswords((prev) => {
            if (!(updated.id in prev)) return prev;
            const next = { ...prev };
            delete next[updated.id];
            return next;
          });
        }
        setDetails((prev) =>
          prev
            ? {
              ...prev,
              additionalFields: prev.additionalFields.map((f) =>
                f.id === updated.id ? updated : f
              ),
            }
            : prev
        );
      } else {
        const created = await companyService.addAdditionalField(companyId, {
          title: credTitle,
          username: credUsername,
          password: credPassword,
        });
        setDetails((prev) =>
          prev
            ? {
              ...prev,
              additionalFields: [...prev.additionalFields, created],
            }
            : prev
        );
      }
      setFieldModalOpen(false);
      pushToast({ type: "success", title: "Credential entry saved" });
    } catch (err) {
      const parsed = parseApiError(err, "Failed to save credential entry.");
      setFieldItemErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "title",
        "username",
        "password",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setFieldItemGeneralError(unmapped[0] ?? parsed.message);
      }
    } finally {
      fieldLockRef.current = false;
      setSavingField(false);
    }
  };

  const handleToggleRevealPassword = async (field: CompanyAdditionalField) => {
    if (field.id in revealedPasswords) {
      setRevealedPasswords((prev) => {
        const next = { ...prev };
        delete next[field.id];
        return next;
      });
      return;
    }

    setRevealingIds((prev) => ({ ...prev, [field.id]: true }));
    try {
      const res = await companyService.revealAdditionalFieldPassword(
        companyId,
        field.id
      );
      setRevealedPasswords((prev) => ({ ...prev, [field.id]: res.password }));
    } catch (err) {
      pushToast({
        type: "error",
        title: "Unable to view password",
        description: getApiErrorMessage(err),
      });
    } finally {
      setRevealingIds((prev) => ({ ...prev, [field.id]: false }));
    }
  };

  const handleDeleteCompany = async () => {
    if (confirmLockRef.current || confirmBusy) return;
    confirmLockRef.current = true;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await companyService.remove(companyId);
      router.replace("/companies");
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setConfirmError(msg);
      pushToast({
        type: "error",
        title: "Failed to archive company",
        description: msg,
      });
    } finally {
      confirmLockRef.current = false;
      setConfirmBusy(false);
    }
  };

  const openEChannelDatesModal = () => {
    const eChannelDoc =
      details?.documents.find((d) => d.category === "E_CHANNEL") ?? null;
    setEChannelIssueDate(
      eChannelDoc?.issueDate ?? details?.company.eChannelIssueDate ?? ""
    );
    setEChannelExpiryDate(
      eChannelDoc?.expiryDate ?? details?.company.eChannelDate ?? ""
    );
    setEChannelFieldErrors({});
    setEChannelGeneralError(null);
    setEChannelModalOpen(true);
  };

  const handleSaveEChannelDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (eChannelLockRef.current || savingEChannel) return;

    eChannelLockRef.current = true;
    setSavingEChannel(true);
    setEChannelFieldErrors({});
    setEChannelGeneralError(null);
    try {
      const updated = await companyService.updateEChannelDates(companyId, {
        issueDate: eChannelIssueDate || null,
        expiryDate: eChannelExpiryDate || null,
      });
      setDetails((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          company: updated.company,
          documents: updated.document
            ? mergeSavedDocument(prev.documents, updated.document)
            : prev.documents,
        };
      });
      setEChannelModalOpen(false);
      pushToast({ type: "success", title: "E-Channel dates saved" });
      void loadDetails({ silent: true });
    } catch (err) {
      const parsed = parseApiError(err, "Failed to update E-Channel dates.");
      setEChannelFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "issueDate",
        "expiryDate",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setEChannelGeneralError(unmapped[0] ?? parsed.message);
      }
    } finally {
      eChannelLockRef.current = false;
      setSavingEChannel(false);
    }
  };

  return (
    <AppShell
      title={details?.company.name ?? "Company Dashboard"}
      description={
        details
          ? `${details.company.email || "No email"} · ${details.company.phone || "No phone"}${details.company.alternativePhone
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

          {/* Section A Skeleton: Company Document Details */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <Skeleton className="h-4 w-52" />
            </div>
            <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
                >
                  <Skeleton className="h-4 w-28" />
                  <div className="space-y-1">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <div className="space-y-1">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section B Skeleton: Company Documents */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-8 w-32 rounded-md" />
            </div>
            <div className="px-5 py-4 space-y-3">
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

          {/* A. Company Document Details */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                A. Company Document Details
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {(() => {
                const getDoc = (cat: DocumentCategory) =>
                  details.documents.find((d) => d.category === cat) ?? null;
                const tradeDoc = getDoc("TRADE_LICENCE");
                const eChannelDoc = getDoc("E_CHANNEL");
                const estDoc = getDoc("ESTABLISHMENT_CARD");
                const tenancyDoc = getDoc("TENANCY");

                const summaryRows: Array<{
                  category: DocumentCategory;
                  label: string;
                  issueDate: string | null;
                  expiryDate: string | null;
                }> = [
                    {
                      category: "TRADE_LICENCE",
                      label: "Trade Licence",
                      issueDate: tradeDoc?.issueDate ?? null,
                      expiryDate:
                        tradeDoc?.expiryDate ??
                        details.company.tradeLicenceDate ??
                        null,
                    },
                    {
                      category: "E_CHANNEL",
                      label: "E-Channel",
                      issueDate:
                        eChannelDoc?.issueDate ??
                        details.company.eChannelIssueDate ??
                        null,
                      expiryDate:
                        eChannelDoc?.expiryDate ??
                        details.company.eChannelDate ??
                        null,
                    },
                    {
                      category: "ESTABLISHMENT_CARD",
                      label: "Establishment Card",
                      issueDate: estDoc?.issueDate ?? null,
                      expiryDate:
                        estDoc?.expiryDate ??
                        details.company.establishmentCardDate ??
                        null,
                    },
                    {
                      category: "TENANCY",
                      label: "Tenancy",
                      issueDate: tenancyDoc?.issueDate ?? null,
                      expiryDate:
                        tenancyDoc?.expiryDate ??
                        details.company.tenancyDate ??
                        null,
                    },
                  ];

                return summaryRows.map((item) => (
                  <div
                    key={item.category}
                    className="rounded border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {item.label}
                    </p>
                    <dl className="mt-2.5 space-y-2 text-xs">
                      <div>
                        <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          Issue Date
                        </dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {item.issueDate ? (
                            formatDisplayDate(item.issueDate)
                          ) : (
                            <span className="font-normal text-slate-400">
                              Not Added
                            </span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          Expiry Date
                        </dt>
                        <dd className="mt-0.5 font-medium text-slate-800">
                          {item.expiryDate ? (
                            formatDisplayDate(item.expiryDate)
                          ) : (
                            <span className="font-normal text-slate-400">
                              Not Added
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ));
              })()}
            </div>
          </section>

          {/* B. Company Documents */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                B. Company Documents
              </h2>
              {canUploadDocs && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const uploadablePrimary: DocumentCategory[] = [
                      "TRADE_LICENCE",
                      "ESTABLISHMENT_CARD",
                      "TENANCY",
                    ];
                    const nextMissing =
                      uploadablePrimary.find(
                        (cat) => !details.documents.some((d) => d.category === cat)
                      ) ?? "OTHER";
                    setDocUploadOwnerId(null);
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

            {/* Associated Documents by Category */}
            <div className="px-5 py-4 space-y-4">
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Company Documents
                </h3>
                <div className="divide-y divide-slate-200 rounded border border-slate-200">
                  {COMPANY_PRIMARY_DOC_CATEGORIES.map((cat) => {
                    const doc =
                      details.documents.find((d) => d.category === cat) ?? null;

                    if (cat === "E_CHANNEL") {
                      const eIssue =
                        doc?.issueDate ??
                        details.company.eChannelIssueDate ??
                        null;
                      const eExpiry =
                        doc?.expiryDate ?? details.company.eChannelDate ?? null;
                      const hasDates = Boolean(eIssue || eExpiry);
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
                                className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${hasDates
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border-slate-200 bg-slate-50 text-slate-600"
                                  }`}
                              >
                                {hasDates ? "Dates Added" : "Not Added"}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              Issued:{" "}
                              {eIssue ? formatDisplayDate(eIssue) : "Not Added"}{" "}
                              &middot; Expires:{" "}
                              {eExpiry
                                ? formatDisplayDate(eExpiry)
                                : "Not Added"}
                            </p>
                            {doc && <DocumentMetaBadge doc={doc} />}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {(canEditCompany || canUploadDocs) && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={openEChannelDatesModal}
                              >
                                <Calendar className="h-3.5 w-3.5" />
                                <span>
                                  {hasDates ? "Edit Dates" : "Set Dates"}
                                </span>
                              </Button>
                            )}
                            {doc && (
                              <DocumentRowActions
                                doc={doc}
                                onPreview={setPreviewDoc}
                                onReplace={() => openEChannelDatesModal()}
                                onEditDates={() => openEChannelDatesModal()}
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
                                  void loadDetails({ silent: true });
                                }}
                                onError={(msg) =>
                                  pushToast({ type: "error", title: msg })
                                }
                              />
                            )}
                          </div>
                        </div>
                      );
                    }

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
                              className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${doc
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
                                setDocUploadOwnerId(null);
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
                                void loadDetails({ silent: true });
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
                                setDocUploadOwnerId(null);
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
                              setDocUploadOwnerId(null);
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
                              void loadDetails({ silent: true });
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

          {/* C. Company Owners & D. Additional Information */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  C. Company Owners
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
                      setOwnerEmiratesIdFile(null);
                      setOwnerPassportFile(null);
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
                  {details.owners.map((owner) => {
                    const ownerDocs: Array<{
                      category: DocumentCategory;
                      doc: DocumentRecord | null;
                    }> = [
                      {
                        category: "EMIRATES_ID_COPY",
                        doc: owner.emiratesIdCopy ?? null,
                      },
                      {
                        category: "PASSPORT_COPY",
                        doc: owner.passportCopy ?? null,
                      },
                    ];

                    return (
                      <div key={owner.id} className="space-y-3 px-5 py-4">
                        <div className="flex items-start justify-between gap-2">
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
                                  setOwnerEmiratesIdFile(null);
                                  setOwnerPassportFile(null);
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

                        <div className="divide-y divide-slate-200 rounded border border-slate-200 bg-slate-50/50">
                          {ownerDocs.map(({ category: cat, doc }) => (
                            <div
                              key={cat}
                              className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-medium text-slate-800">
                                    {CATEGORY_LABELS[cat]}
                                  </span>
                                  <span
                                    className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                      doc
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                        : "border-slate-200 bg-white text-slate-500"
                                    }`}
                                  >
                                    {doc ? "Uploaded" : "Not Uploaded"}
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
                                      setDocUploadOwnerId(owner.id);
                                      setDocDefaultCategory(d.category);
                                      setReplacingDoc(d);
                                      setDocUploadOpen(true);
                                    }}
                                    onDeleted={(docId) => {
                                      setDetails((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              owners: prev.owners.map((o) =>
                                                o.id === owner.id
                                                  ? {
                                                      ...o,
                                                      emiratesIdCopy:
                                                        o.emiratesIdCopy?.id ===
                                                        docId
                                                          ? null
                                                          : o.emiratesIdCopy,
                                                      passportCopy:
                                                        o.passportCopy?.id ===
                                                        docId
                                                          ? null
                                                          : o.passportCopy,
                                                    }
                                                  : o
                                              ),
                                            }
                                          : prev
                                      );
                                      pushToast({
                                        type: "success",
                                        title: "Document deleted",
                                      });
                                      void loadDetails({ silent: true });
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
                                      setDocUploadOwnerId(owner.id);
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
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  D. Additional Information (Credentials)
                </h2>
                {canManageFields && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingField(null);
                      setCredTitle("");
                      setCredUsername("");
                      setCredPassword("");
                      setShowModalPassword(false);
                      setFieldItemErrors({});
                      setFieldItemGeneralError(null);
                      setFieldModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Credential</span>
                  </Button>
                )}
              </div>
              {details.additionalFields.length === 0 ? (
                <p className="p-5 text-xs text-slate-500">
                  No credentials added.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {details.additionalFields.map((field) => {
                    const isRevealed = field.id in revealedPasswords;
                    const isRevealing = Boolean(revealingIds[field.id]);
                    return (
                      <div
                        key={field.id}
                        className="flex items-start justify-between gap-2 px-5 py-3"
                      >
                        <div className="min-w-0 space-y-0.5 text-xs">
                          <p className="text-sm font-semibold text-slate-900 break-words">
                            {field.title}
                          </p>
                          <p className="text-slate-600 break-words">
                            <span className="font-medium text-slate-500">
                              Username:
                            </span>{" "}
                            {field.username || "—"}
                          </p>
                          <div className="flex items-center gap-2 text-slate-600">
                            <span className="font-medium text-slate-500">
                              Password:
                            </span>
                            <span className="font-mono text-slate-800">
                              {isRevealed
                                ? revealedPasswords[field.id] || "—"
                                : field.maskedPassword || "—"}
                            </span>
                            {field.hasPassword && (
                              <button
                                type="button"
                                disabled={isRevealing}
                                onClick={() =>
                                  void handleToggleRevealPassword(field)
                                }
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#0284c7] hover:bg-sky-50 cursor-pointer disabled:opacity-50"
                                title={
                                  isRevealed
                                    ? "Hide password"
                                    : "Show password"
                                }
                              >
                                {isRevealed ? (
                                  <>
                                    <EyeOff className="h-3 w-3" />
                                    <span>Hide</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3 w-3" />
                                    <span>
                                      {isRevealing ? "Loading..." : "Show"}
                                    </span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                        {canManageFields && (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingField(field);
                                setCredTitle(field.title);
                                setCredUsername(field.username);
                                setCredPassword("");
                                setShowModalPassword(false);
                                setFieldItemErrors({});
                                setFieldItemGeneralError(null);
                                setFieldModalOpen(true);
                              }}
                              title="Edit Credential"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-700 hover:bg-rose-50"
                              onClick={() => setDeletingField(field)}
                              title="Delete Credential"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* E. Employees */}
          {canViewEmployees && (
            <section className="rounded-md border border-slate-200 bg-white shadow-xs">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#0f2440]" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    E. Employees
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
                  <option value="EMIRATES_ID">Emirates ID</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="LABOUR_CARD">Labour Card</option>
                  <option value="RESIDENCY">Residency</option>
                  <option value="PHOTO">Photo</option>
                  <option value="CONTRACT">Contract</option>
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
                            {(() => {
                              const displayDate =
                                emp.emiratesIdExpiryDate ??
                                emp.labourCardDate ??
                                emp.expiryDate;
                              return displayDate
                                ? formatDisplayDate(displayDate)
                                : "—";
                            })()}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <ExpiryStatusBadge
                                indicator={emp.expiryIndicator}
                              />
                              <span className="text-xs text-slate-500">
                                {emp.documentCount ?? 0}/6 docs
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

          {/* F. Notifications */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
              <Bell className="h-4 w-4 text-[#0f2440]" />
              <h2 className="text-sm font-semibold text-slate-900">
                F. Company &amp; Employee Expiry Alerts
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
        onSaved={(updatedCompany) => {
          setDetails((prev) =>
            prev ? { ...prev, company: updatedCompany } : prev
          );
          pushToast({ type: "success", title: "Company updated" });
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

              {canUploadDocs && (
                <div className="space-y-3 border-t border-slate-200 pt-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Emirates ID Copy (Optional)
                    </label>
                    {editingOwner?.emiratesIdCopy && (
                      <div className="mb-1.5 flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                        <span className="truncate font-medium text-slate-800">
                          {editingOwner.emiratesIdCopy.originalFilename}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {can("documents.view") && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc(
                                  editingOwner.emiratesIdCopy ?? null
                                )
                              }
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>View</span>
                            </button>
                          )}
                          {can("documents.download") && (
                            <button
                              type="button"
                              disabled={
                                downloadingOwnerDocId ===
                                editingOwner.emiratesIdCopy.id
                              }
                              onClick={async () => {
                                const doc = editingOwner.emiratesIdCopy;
                                if (!doc) return;
                                setDownloadingOwnerDocId(doc.id);
                                try {
                                  await documentService.downloadFile(
                                    doc.id,
                                    doc.originalFilename
                                  );
                                } catch (err) {
                                  pushToast({
                                    type: "error",
                                    title: getApiErrorMessage(err),
                                  });
                                } finally {
                                  setDownloadingOwnerDocId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer disabled:opacity-50"
                            >
                              <Download className="h-3 w-3" />
                              <span>
                                {downloadingOwnerDocId ===
                                editingOwner.emiratesIdCopy.id
                                  ? "..."
                                  : "Download"}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                      onChange={(e) => {
                        setOwnerEmiratesIdFile(e.target.files?.[0] ?? null);
                        setOwnerFieldErrors((p) => ({
                          ...p,
                          emiratesIdCopy: "",
                        }));
                      }}
                      className={`block w-full rounded-md border bg-white px-3 py-1.5 text-xs text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-[#0f2440] file:px-3 file:py-1 file:text-xs file:font-medium file:text-white cursor-pointer ${
                        ownerFieldErrors.emiratesIdCopy
                          ? "border-rose-500"
                          : "border-slate-300"
                      }`}
                    />
                    {ownerEmiratesIdFile && (
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        Selected: {ownerEmiratesIdFile.name}
                      </p>
                    )}
                    {ownerFieldErrors.emiratesIdCopy && (
                      <p className="mt-1 text-xs text-rose-600">
                        {ownerFieldErrors.emiratesIdCopy}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Passport Copy (Optional)
                    </label>
                    {editingOwner?.passportCopy && (
                      <div className="mb-1.5 flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                        <span className="truncate font-medium text-slate-800">
                          {editingOwner.passportCopy.originalFilename}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {can("documents.view") && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc(
                                  editingOwner.passportCopy ?? null
                                )
                              }
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>View</span>
                            </button>
                          )}
                          {can("documents.download") && (
                            <button
                              type="button"
                              disabled={
                                downloadingOwnerDocId ===
                                editingOwner.passportCopy.id
                              }
                              onClick={async () => {
                                const doc = editingOwner.passportCopy;
                                if (!doc) return;
                                setDownloadingOwnerDocId(doc.id);
                                try {
                                  await documentService.downloadFile(
                                    doc.id,
                                    doc.originalFilename
                                  );
                                } catch (err) {
                                  pushToast({
                                    type: "error",
                                    title: getApiErrorMessage(err),
                                  });
                                } finally {
                                  setDownloadingOwnerDocId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer disabled:opacity-50"
                            >
                              <Download className="h-3 w-3" />
                              <span>
                                {downloadingOwnerDocId ===
                                editingOwner.passportCopy.id
                                  ? "..."
                                  : "Download"}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                      onChange={(e) => {
                        setOwnerPassportFile(e.target.files?.[0] ?? null);
                        setOwnerFieldErrors((p) => ({
                          ...p,
                          passportCopy: "",
                        }));
                      }}
                      className={`block w-full rounded-md border bg-white px-3 py-1.5 text-xs text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-[#0f2440] file:px-3 file:py-1 file:text-xs file:font-medium file:text-white cursor-pointer ${
                        ownerFieldErrors.passportCopy
                          ? "border-rose-500"
                          : "border-slate-300"
                      }`}
                    />
                    {ownerPassportFile && (
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        Selected: {ownerPassportFile.name}
                      </p>
                    )}
                    {ownerFieldErrors.passportCopy && (
                      <p className="mt-1 text-xs text-rose-600">
                        {ownerFieldErrors.passportCopy}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={savingOwner}
                  onClick={() => setOwnerModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingOwner}>
                  {savingOwner ? "Saving..." : "Save Owner"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Additional Field / Credential Modal */}
      {fieldModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              {editingField ? "Edit Credential" : "Add Credential"}
            </h2>
            <form onSubmit={handleSaveField} noValidate className="space-y-3">
              {fieldItemGeneralError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {fieldItemGeneralError}
                </div>
              )}
              <Input
                label="Title"
                required
                placeholder="e.g. Challan Pass"
                value={credTitle}
                error={fieldItemErrors.title}
                onChange={(e) => {
                  setCredTitle(e.target.value);
                  setFieldItemErrors((p) => ({ ...p, title: "" }));
                }}
              />
              <Input
                label="Username"
                required
                placeholder="e.g. admin123"
                value={credUsername}
                error={fieldItemErrors.username}
                onChange={(e) => {
                  setCredUsername(e.target.value);
                  setFieldItemErrors((p) => ({ ...p, username: "" }));
                }}
              />
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Password {!editingField && <span className="text-rose-600">*</span>}
                </label>
                <div className="relative">
                  <input
                    type={showModalPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={credPassword}
                    placeholder={
                      editingField
                        ? "Leave blank to keep existing password"
                        : "Enter password"
                    }
                    onChange={(e) => {
                      setCredPassword(e.target.value);
                      setFieldItemErrors((p) => ({ ...p, password: "" }));
                    }}
                    className={`block w-full rounded-md border bg-white py-2 pr-10 pl-3 text-sm text-slate-900 focus:outline-none focus:ring-2 ${fieldItemErrors.password
                      ? "border-rose-500 focus:border-rose-500 focus:ring-rose-200"
                      : "border-slate-300 focus:border-[#0f2440] focus:ring-[#0f2440]/15"
                      }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-2 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={
                      showModalPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showModalPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {fieldItemErrors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldItemErrors.password}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={savingField}
                  onClick={() => setFieldModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingField}>
                  {savingField ? "Saving..." : "Save Credential"}
                </Button>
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
          void loadDetails({ silent: true });
        }}
      />

      {/* Document Upload / Replace & Preview */}
      <DocumentUploadModal
        open={docUploadOpen}
        entityType={docUploadOwnerId ? "COMPANY_OWNER" : "COMPANY"}
        companyId={docUploadOwnerId ? undefined : companyId}
        companyOwnerId={docUploadOwnerId ?? undefined}
        categories={
          docUploadOwnerId
            ? COMPANY_OWNED_DOC_CATEGORIES
            : COMPANY_UPLOADABLE_DOC_CATEGORIES
        }
        defaultCategory={docDefaultCategory}
        replacingDocument={replacingDoc}
        onClose={() => {
          setDocUploadOpen(false);
          setDocUploadOwnerId(null);
          setReplacingDoc(null);
        }}
        onUploaded={(saved) => {
          if (saved.entityType === "COMPANY_OWNER" && saved.companyOwnerId) {
            setDetails((prev) =>
              prev
                ? {
                    ...prev,
                    owners: prev.owners.map((o) =>
                      o.id === saved.companyOwnerId
                        ? {
                            ...o,
                            emiratesIdCopy:
                              saved.category === "EMIRATES_ID_COPY"
                                ? saved
                                : o.emiratesIdCopy,
                            passportCopy:
                              saved.category === "PASSPORT_COPY"
                                ? saved
                                : o.passportCopy,
                          }
                        : o
                    ),
                  }
                : prev
            );
          } else {
            setDetails((prev) =>
              prev
                ? {
                    ...prev,
                    documents: mergeSavedDocument(prev.documents, saved),
                  }
                : prev
            );
          }
          pushToast({ type: "success", title: "Document saved" });
          void loadDetails({ silent: true });
        }}
      />
      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {/* E-Channel Dates Modal */}
      {eChannelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0"
            onClick={() => {
              if (!savingEChannel) setEChannelModalOpen(false);
            }}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <h2 className="mb-1 text-base font-semibold text-slate-900">
              E-Channel Dates
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Manage the issue date and expiry date for E-Channel.
            </p>
            <form
              onSubmit={handleSaveEChannelDates}
              noValidate
              className="space-y-4"
            >
              {eChannelGeneralError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {eChannelGeneralError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={eChannelIssueDate}
                    onChange={(e) => {
                      setEChannelIssueDate(e.target.value);
                      setEChannelFieldErrors((p) => ({ ...p, issueDate: "" }));
                    }}
                    className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 ${eChannelFieldErrors.issueDate
                        ? "border-rose-500"
                        : "border-slate-300"
                      }`}
                  />
                  {eChannelFieldErrors.issueDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {eChannelFieldErrors.issueDate}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={eChannelExpiryDate}
                    onChange={(e) => {
                      setEChannelExpiryDate(e.target.value);
                      setEChannelFieldErrors((p) => ({
                        ...p,
                        expiryDate: "",
                      }));
                    }}
                    className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 ${eChannelFieldErrors.expiryDate
                        ? "border-rose-500"
                        : "border-slate-300"
                      }`}
                  />
                  {eChannelFieldErrors.expiryDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {eChannelFieldErrors.expiryDate}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <Button
                  variant="secondary"
                  disabled={savingEChannel}
                  onClick={() => setEChannelModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingEChannel}>
                  {savingEChannel ? "Saving..." : "Save Dates"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Dialogs */}
      <ConfirmDialog
        open={deleteCompanyOpen}
        title="Archive Company"
        description={`Are you sure you want to archive "${details?.company.name}"? Associated records and audit history will be preserved safely.`}
        confirmLabel="Archive Company"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => void handleDeleteCompany()}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setDeleteCompanyOpen(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingOwner)}
        title="Delete Owner"
        description={`Remove owner "${deletingOwner?.name}" from this company?`}
        confirmLabel="Delete Owner"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => {
          if (!deletingOwner || confirmLockRef.current || confirmBusy) return;
          confirmLockRef.current = true;
          setConfirmBusy(true);
          setConfirmError(null);
          void companyService
            .deleteOwner(companyId, deletingOwner.id)
            .then(() => {
              const removedId = deletingOwner.id;
              setDeletingOwner(null);
              setDetails((prev) =>
                prev
                  ? {
                    ...prev,
                    owners: prev.owners.filter((o) => o.id !== removedId),
                  }
                  : prev
              );
              pushToast({ type: "success", title: "Owner deleted" });
            })
            .catch((err) => {
              const msg = getApiErrorMessage(err);
              setConfirmError(msg);
              pushToast({
                type: "error",
                title: "Failed",
                description: msg,
              });
            })
            .finally(() => {
              confirmLockRef.current = false;
              setConfirmBusy(false);
            });
        }}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setDeletingOwner(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingField)}
        title="Delete Credential"
        description={`Delete credential "${deletingField?.title}"?`}
        confirmLabel="Delete Credential"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => {
          if (!deletingField || confirmLockRef.current || confirmBusy) return;
          confirmLockRef.current = true;
          setConfirmBusy(true);
          setConfirmError(null);
          void companyService
            .deleteAdditionalField(companyId, deletingField.id)
            .then(() => {
              const removedId = deletingField.id;
              setDeletingField(null);
              setDetails((prev) =>
                prev
                  ? {
                    ...prev,
                    additionalFields: prev.additionalFields.filter(
                      (f) => f.id !== removedId
                    ),
                  }
                  : prev
              );
              pushToast({ type: "success", title: "Credential deleted" });
            })
            .catch((err) => {
              const msg = getApiErrorMessage(err);
              setConfirmError(msg);
              pushToast({
                type: "error",
                title: "Failed",
                description: msg,
              });
            })
            .finally(() => {
              confirmLockRef.current = false;
              setConfirmBusy(false);
            });
        }}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setDeletingField(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingEmployee)}
        title="Archive Employee"
        description={`Archive employee "${deletingEmployee?.name}"? Associated work and audit history will be preserved.`}
        confirmLabel="Archive Employee"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => {
          if (!deletingEmployee || confirmLockRef.current || confirmBusy) return;
          confirmLockRef.current = true;
          setConfirmBusy(true);
          setConfirmError(null);
          void employeeService
            .remove(deletingEmployee.id)
            .then(() => {
              setDeletingEmployee(null);
              pushToast({ type: "success", title: "Employee archived" });
              void loadEmployees();
              return loadDetails({ silent: true });
            })
            .catch((err) => {
              const msg = getApiErrorMessage(err);
              setConfirmError(msg);
              pushToast({
                type: "error",
                title: "Failed",
                description: msg,
              });
            })
            .finally(() => {
              confirmLockRef.current = false;
              setConfirmBusy(false);
            });
        }}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setDeletingEmployee(null);
          }
        }}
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
