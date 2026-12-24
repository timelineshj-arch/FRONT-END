"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Bell, Edit2, Trash2, Upload } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import {
  EmployeeDetailsResponse,
  employeeService,
} from "@/services/employee.service";
import { getApiErrorMessage } from "@/services/api";
import { DocumentCategory, DocumentRecord } from "@/types/system";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { EmployeeFormModal } from "@/components/employees/EmployeeFormModal";
import {
  CATEGORY_LABELS,
  DocumentMetaBadge,
  DocumentPreviewModal,
  DocumentRowActions,
  DocumentUploadModal,
  mergeSavedDocument,
} from "@/components/documents/DocumentManager";
import { ToastMessage } from "@/types/work";

const EMPLOYEE_DOC_CATEGORIES: DocumentCategory[] = [
  "LABOUR_CARD",
  "EMIRATES_ID",
  "PASSPORT",
  "RESIDENCY",
  "PHOTO",
];

export default function EmployeeDetailsPage() {
  const params = useParams<{ id: string }>();
  const employeeId = params.id;
  const router = useRouter();
  const { can } = useAuth();

  const [details, setDetails] = useState<EmployeeDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [defaultCat, setDefaultCat] =
    useState<DocumentCategory>("LABOUR_CARD");
  const [replacingDoc, setReplacingDoc] = useState<DocumentRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const canEdit = can("employees.edit");
  const canDelete = can("employees.delete");
  const canUpload = can("documents.upload");

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const loadDetails = useCallback(async () => {
    setLoading(true);
    try {
      const res = await employeeService.getById(employeeId);
      setDetails(res);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to load employee details",
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    let active = true;
    void employeeService
      .getById(employeeId)
      .then((res) => {
        if (active) setDetails(res);
      })
      .catch((err) => {
        if (!active) return;
        const id = `toast_${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          {
            id,
            type: "error",
            title: "Failed to load employee details",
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
  }, [employeeId]);

  const handleDelete = async () => {
    if (!details) return;
    try {
      await employeeService.remove(employeeId);
      router.replace(`/companies/${details.company.id}`);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Delete failed",
        description: getApiErrorMessage(err),
      });
    }
  };

  return (
    <AppShell
      title={details?.employee.name ?? "Employee Details"}
      description={
        details
          ? `Company: ${details.company.name}`
          : "Employee details, required documents, and expiry alerts."
      }
      requiredPermission="employees.view"
      actions={
        details ? (
          <div className="flex items-center gap-2">
            <Link href={`/companies/${details.company.id}`}>
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Company</span>
              </Button>
            </Link>
            {canEdit && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setEditOpen(true)}
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
            )}
            {canDelete && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {loading || !details ? (
        <div
          className="space-y-6"
          aria-busy="true"
          aria-label="Loading employee profile"
        >
          {/* Employee Info Skeleton */}
          <section className="rounded-md border border-slate-200 bg-white p-5 shadow-xs">
            <Skeleton className="mb-4 h-4 w-40" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-36" />
                </div>
              ))}
            </div>
          </section>

          {/* Employee Document Slots Skeleton */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-8 w-32 rounded-md" />
            </div>
            <div className="divide-y divide-slate-200">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-5 w-16 rounded" />
                    </div>
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="h-8 w-24 rounded-md" />
                </div>
              ))}
            </div>
          </section>

          {/* Related Notifications Skeleton */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <Skeleton className="h-4 w-44" />
            </div>
            <div className="divide-y divide-slate-200">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="px-5 py-3 space-y-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Employee Info */}
          <section className="rounded-md border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Employee Information
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Company
                </p>
                <Link
                  href={`/companies/${details.company.id}`}
                  className="mt-1 inline-block text-sm font-medium text-[#0284c7] hover:underline"
                >
                  {details.company.name}
                </Link>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Email
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.employee.email || "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Phone
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.employee.phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Issue Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.employee.issueDate
                    ? formatDisplayDate(details.employee.issueDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Expiry Date
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.employee.expiryDate
                    ? formatDisplayDate(details.employee.expiryDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Labour Card / Emirates ID
                </p>
                <p className="mt-1 text-sm text-slate-900">
                  {details.employee.labourCardNumber || "—"} /{" "}
                  {details.employee.emiratesIdNumber || "—"}
                </p>
              </div>
            </div>
          </section>

          {/* Required Document Categories */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Employee Documents
              </h2>
              {canUpload && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const nextMissing =
                      EMPLOYEE_DOC_CATEGORIES.find(
                        (cat) => !details.documents.some((d) => d.category === cat)
                      ) ?? "LABOUR_CARD";
                    setReplacingDoc(null);
                    setDefaultCat(nextMissing);
                    setUploadOpen(true);
                  }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Document</span>
                </Button>
              )}
            </div>

            <div className="divide-y divide-slate-200">
              {details.categoryStatus.map((slot) => (
                <div
                  key={slot.category}
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {CATEGORY_LABELS[slot.category]}
                      </span>
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${
                          slot.uploaded
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        {slot.uploaded ? "Uploaded" : "Missing"}
                      </span>
                    </div>
                    {slot.document && <DocumentMetaBadge doc={slot.document} />}
                  </div>

                  <div>
                    {slot.document ? (
                      <DocumentRowActions
                        doc={slot.document}
                        onPreview={setPreviewDoc}
                        onReplace={(d) => {
                          setReplacingDoc(d);
                          setUploadOpen(true);
                        }}
                        onDeleted={() => {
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
                    ) : canUpload ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setReplacingDoc(null);
                          setDefaultCat(slot.category);
                          setUploadOpen(true);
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
          </section>

          {/* Notifications */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
              <Bell className="h-4 w-4 text-[#0f2440]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Related Expiry Notifications
              </h2>
            </div>
            {details.notifications.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">
                No active expiry notifications for this employee.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200">
                {details.notifications.map((n) => (
                  <li key={n.id} className="px-5 py-3 text-xs">
                    <p className="text-sm font-medium text-slate-900">
                      {n.title}
                    </p>
                    <p className="text-slate-600">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {details && (
        <EmployeeFormModal
          open={editOpen}
          companyId={details.company.id}
          editingEmployee={details.employee}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            pushToast({ type: "success", title: "Employee updated" });
            void loadDetails();
          }}
        />
      )}

      <DocumentUploadModal
        open={uploadOpen}
        entityType="EMPLOYEE"
        employeeId={employeeId}
        categories={EMPLOYEE_DOC_CATEGORIES}
        defaultCategory={defaultCat}
        replacingDocument={replacingDoc}
        onClose={() => {
          setUploadOpen(false);
          setReplacingDoc(null);
        }}
        onUploaded={(saved) => {
          setDetails((prev) => {
            if (!prev) return prev;
            const nextDocs = mergeSavedDocument(prev.documents, saved);
            return {
              ...prev,
              documents: nextDocs,
              categoryStatus: prev.categoryStatus.map((slot) =>
                slot.category === saved.category
                  ? { ...slot, uploaded: true, document: saved }
                  : slot
              ),
            };
          });
          pushToast({ type: "success", title: "Document saved" });
          void loadDetails();
        }}
      />

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Archive Employee"
        description={`Are you sure you want to archive "${details?.employee.name}"?`}
        confirmLabel="Archive Employee"
        confirmVariant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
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
