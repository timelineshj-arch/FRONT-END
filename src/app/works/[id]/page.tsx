"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  History,
  Trash2,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { workService } from "@/services/work.service";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/services/api";
import {
  CreateWorkInput,
  ToastMessage,
  Work,
  WorkHistoryItem,
  WorkStatus,
} from "@/types/work";
import { CompanyOption } from "@/types/system";
import {
  requiresTransitionConfirmation,
  WORK_STATUS_META,
} from "@/lib/work-utils";
import { formatCreatedDateTime, formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { CompletionAction } from "@/components/works/CompletionAction";
import { CompletionBadge } from "@/components/works/CompletionBadge";
import { StatusBadge } from "@/components/works/StatusBadge";
import { StatusUpdate } from "@/components/works/StatusUpdate";
import { AddWorkModal } from "@/components/works/AddWorkModal";

type WorkDetailsPayload = Work & { history: WorkHistoryItem[] };

function formatHistoryDiffValue(
  action: WorkHistoryItem["action"],
  obj: Record<string, unknown> | null
): string | null {
  if (!obj) return null;
  if (action === "STATUS_CHANGED") {
    if (typeof obj.label === "string") return obj.label;
    if (typeof obj.status === "string") {
      return (
        WORK_STATUS_META[obj.status as WorkStatus]?.label ?? obj.status
      );
    }
  }
  if (action === "TITLE_UPDATED") {
    return typeof obj.title === "string" && obj.title.trim()
      ? obj.title
      : "Not set";
  }
  if (action === "DESCRIPTION_UPDATED") {
    return typeof obj.description === "string" ? obj.description : null;
  }
  if (action === "COMPANY_CHANGED") {
    return typeof obj.companyName === "string" ? obj.companyName : null;
  }
  if (action === "DATE_CHANGED") {
    return typeof obj.todoDate === "string"
      ? formatDisplayDate(obj.todoDate)
      : null;
  }
  if (action === "COMPLETED") {
    return typeof obj.completionStatus === "string"
      ? obj.completionStatus === "complete"
        ? "Complete"
        : "Pending"
      : null;
  }
  return null;
}

export default function WorkDetailsPage() {
  const params = useParams<{ id: string }>();
  const workId = params.id;
  const router = useRouter();
  const { admin, isLoading: authLoading, can } = useAuth();

  const [work, setWork] = useState<WorkDetailsPayload | null>(null);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pendingComplete, setPendingComplete] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<WorkStatus | null>(null);

  const [busyAction, setBusyAction] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const actionLockRef = useRef(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const canEdit = can("works.edit");
  const canDelete = can("works.delete");
  const canComplete = can("works.complete");
  const canUpdateStatus = can("works.update_status");
  const canCreateCompany = can("companies.create");

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const loadWork = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true);
      }
      setError(null);
      try {
        const data = await workService.getById(workId);
        setWork(data);
      } catch (err) {
        const msg = getApiErrorMessage(err, "Unable to load work details.");
        setError(msg);
      } finally {
        if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    [workId]
  );

  useEffect(() => {
    if (authLoading || !admin) return;
    let active = true;
    void workService
      .getById(workId)
      .then((data) => {
        if (active) {
          setWork(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Unable to load work details."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    if (canEdit) {
      void companyService
        .getDropdown()
        .then((list) => {
          if (active) setCompanies(list);
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [admin, authLoading, canEdit, workId]);

  const handleSaveEdit = async (input: CreateWorkInput) => {
    await workService.update(workId, input);
    pushToast({
      type: "success",
      title: "Work updated",
      description: "Work details and audit history have been updated.",
    });
    await loadWork({ silent: true });
  };

  const handleConfirmComplete = async () => {
    if (!work || actionLockRef.current) return;
    actionLockRef.current = true;
    setConfirmBusy(true);
    setBusyAction(true);
    setConfirmError(null);
    try {
      await workService.complete(work.id);
      setPendingComplete(false);
      pushToast({
        type: "success",
        title: "Work marked as complete",
        description: "You can now update the work status.",
      });
      await loadWork({ silent: true });
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setConfirmError(msg);
      pushToast({
        type: "error",
        title: "Unable to mark work complete",
        description: msg,
      });
    } finally {
      actionLockRef.current = false;
      setConfirmBusy(false);
      setBusyAction(false);
    }
  };

  const executeStatusTransition = async (nextStatus: WorkStatus) => {
    if (!work || actionLockRef.current) return false;
    actionLockRef.current = true;
    setBusyAction(true);
    try {
      await workService.updateStatus(work.id, nextStatus);
      pushToast({
        type: "success",
        title: "Work status updated",
        description: `${work.title || work.companyName} is now ${WORK_STATUS_META[nextStatus].label}.`,
      });
      await loadWork({ silent: true });
      return true;
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setConfirmError(msg);
      pushToast({
        type: "error",
        title: "Unable to update status",
        description: msg,
      });
      return false;
    } finally {
      actionLockRef.current = false;
      setBusyAction(false);
    }
  };

  const handleSelectStatus = (_target: Work, nextStatus: WorkStatus) => {
    if (!work || actionLockRef.current) return;
    if (work.completionStatus !== "complete") {
      pushToast({
        type: "error",
        title: "Completion required",
        description:
          "Please mark this work as Complete before updating its status.",
      });
      return;
    }
    if (requiresTransitionConfirmation(nextStatus)) {
      setConfirmError(null);
      setPendingStatus(nextStatus);
      return;
    }
    void executeStatusTransition(nextStatus);
  };

  const handleConfirmStatus = async () => {
    if (!pendingStatus || confirmBusy) return;
    setConfirmBusy(true);
    setConfirmError(null);
    const ok = await executeStatusTransition(pendingStatus);
    setConfirmBusy(false);
    if (ok) {
      setPendingStatus(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!work || actionLockRef.current) return;
    actionLockRef.current = true;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await workService.remove(work.id);
      router.replace("/works");
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setConfirmError(msg);
      pushToast({
        type: "error",
        title: "Delete failed",
        description: msg,
      });
    } finally {
      actionLockRef.current = false;
      setConfirmBusy(false);
    }
  };

  return (
    <AppShell
      title={work ? work.title || "Work Details" : "Work Details"}
      description={
        work
          ? `${work.companyName} · Scheduled ${formatDisplayDate(work.todoDate)}`
          : "Work details and permanent audit timeline."
      }
      requiredPermission="works.view"
      actions={
        <div className="flex items-center gap-2">
          <Link href="/works">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Works</span>
            </Button>
          </Link>
          {canEdit && work && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit Work</span>
            </Button>
          )}
          {canDelete && work && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirmError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Archive</span>
            </Button>
          )}
        </div>
      }
    >
      {loading ? (
        <div
          className="space-y-6"
          aria-busy="true"
          aria-label="Loading work details"
        >
          <section className="rounded-md border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-20 w-full" />
            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-36" />
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-md border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <Skeleton className="h-4 w-56" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-2 border-l-2 border-slate-200 pl-4">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3.5 w-64 max-w-full" />
                <Skeleton className="h-3 w-36" />
              </div>
            ))}
          </section>
        </div>
      ) : error || !work ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-medium text-rose-800">
            {error || "Work not found."}
          </p>
          <div className="mt-4">
            <Link href="/works">
              <Button variant="secondary" size="sm">
                Return to Work Tracker
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* A. Work Information */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                A. Work Information
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <CompletionBadge completionStatus={work.completionStatus} />
                <StatusBadge status={work.status} />
              </div>
            </div>

            <div className="p-5 space-y-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Work Title
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  {work.title || (
                    <span className="font-normal italic text-slate-500">
                      Not set (Legacy work record)
                    </span>
                  )}
                </h3>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Full Description
                </p>
                <div className="mt-1.5 rounded-md border border-slate-200 bg-slate-50/60 p-3.5 text-sm whitespace-pre-line leading-relaxed text-slate-800">
                  {work.description}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Company Name
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    {work.companyId && can("companies.view") ? (
                      <Link
                        href={`/companies/${work.companyId}`}
                        className="text-[#0284c7] hover:underline"
                      >
                        {work.companyName}
                      </Link>
                    ) : (
                      <span>{work.companyName}</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Work Date
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-900">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    <span>{formatDisplayDate(work.todoDate)}</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Current Status
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={work.status} />
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Completion Status
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <CompletionBadge completionStatus={work.completionStatus} />
                    {work.completed_by && (
                      <span className="text-xs text-slate-500">
                        by {work.completed_by}
                        {work.completedAt
                          ? ` on ${formatCreatedDateTime(work.completedAt)}`
                          : ""}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Created By
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-900">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>{work.created_by}</span>
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Created Date
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-900">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span>{formatCreatedDateTime(work.created_date)}</span>
                  </p>
                </div>
              </div>

              {(canComplete || canUpdateStatus) && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {work.completionStatus === "pending" && canComplete && (
                      <CompletionAction
                        work={work}
                        canComplete={canComplete}
                        disabled={busyAction}
                        onRequestComplete={() => {
                          if (!actionLockRef.current) {
                            setConfirmError(null);
                            setPendingComplete(true);
                          }
                        }}
                      />
                    )}
                    <StatusUpdate
                      work={work}
                      canUpdateStatus={canUpdateStatus}
                      disabled={busyAction}
                      onSelectNextStatus={handleSelectStatus}
                    />
                  </div>
                  <p className="text-xs text-slate-400">
                    Last updated {formatCreatedDateTime(work.updated_date)}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* B. Complete Work History Timeline */}
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#0f2440]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  B. Complete Work History Timeline
                </h2>
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {work.history.length}{" "}
                {work.history.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            <div className="p-5">
              {work.history.length === 0 ? (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-600">
                  No audit history recorded for this legacy work record. Future
                  updates will appear here chronologically.
                </div>
              ) : (
                <ol className="relative border-l border-slate-200 ml-2.5 space-y-5">
                  {work.history.map((item) => {
                    const prevDisplay = formatHistoryDiffValue(
                      item.action,
                      item.oldValues
                    );
                    const nextDisplay = formatHistoryDiffValue(
                      item.action,
                      item.newValues
                    );
                    const showDiff = Boolean(prevDisplay || nextDisplay);

                    return (
                      <li key={item.id} className="ml-5">
                        <span
                          className={`absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full border bg-white ${
                            item.action === "COMPLETED"
                              ? "border-emerald-500 text-emerald-600"
                              : item.action === "STATUS_CHANGED"
                                ? "border-[#0284c7] text-[#0284c7]"
                                : "border-[#0f2440] text-[#0f2440]"
                          }`}
                        >
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        </span>

                        <div className="rounded-md border border-slate-200 bg-white p-3.5 shadow-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0f2440] break-all">
                              {item.performedByEmail}
                            </span>
                            <time className="text-[11px] text-slate-500 whitespace-nowrap">
                              {formatCreatedDateTime(item.created_date)}
                            </time>
                          </div>

                          <p className="mt-1 text-sm font-medium text-slate-800">
                            {item.actionDescription}
                          </p>

                          {showDiff && item.action !== "CREATED" && (
                            <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 text-xs sm:grid-cols-2">
                              {prevDisplay !== null && (
                                <div className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                    Previous Value
                                  </span>
                                  <span className="mt-0.5 block whitespace-pre-line break-words text-slate-600">
                                    {prevDisplay}
                                  </span>
                                </div>
                              )}
                              {nextDisplay !== null && (
                                <div className="rounded border border-sky-200 bg-sky-50/50 px-2.5 py-1.5">
                                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-sky-700">
                                    New Value
                                  </span>
                                  <span className="mt-0.5 block whitespace-pre-line break-words text-slate-900">
                                    {nextDisplay}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>
        </div>
      )}

      {work && (
        <AddWorkModal
          open={editOpen}
          companies={companies}
          canCreateCompany={canCreateCompany}
          defaultTodoDate={work.todoDate}
          editingWork={work}
          onClose={() => setEditOpen(false)}
          onSaveWork={handleSaveEdit}
        />
      )}

      <ConfirmDialog
        open={pendingComplete}
        title="Confirm Work Completion"
        description="Are you sure you want to mark this work as complete?"
        details={
          work ? (
            <div className="space-y-1.5">
              <div>
                <span className="font-semibold text-slate-900">Work: </span>
                <span>{work.title || work.companyName}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Company: </span>
                <span>{work.companyName}</span>
              </div>
            </div>
          ) : undefined
        }
        confirmLabel="Confirm Complete"
        loadingLabel="Processing..."
        cancelLabel="Cancel"
        confirmVariant="primary"
        tone="confirm"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => void handleConfirmComplete()}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setPendingComplete(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        title={
          pendingStatus
            ? `Confirm ${WORK_STATUS_META[pendingStatus].label} Status`
            : "Confirm Status Change"
        }
        description={
          pendingStatus && work
            ? `Are you sure you want to mark "${work.title || work.companyName}" as ${WORK_STATUS_META[pendingStatus].label}? Once changed to ${WORK_STATUS_META[pendingStatus].label}, the status will be permanently locked and cannot be modified again.`
            : ""
        }
        confirmLabel={
          pendingStatus
            ? `Mark as ${WORK_STATUS_META[pendingStatus].label}`
            : "Confirm"
        }
        loadingLabel="Updating..."
        confirmVariant={pendingStatus === "rejected" ? "danger" : "primary"}
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => void handleConfirmStatus()}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setPendingStatus(null);
          }
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Archive Work"
        description={
          work
            ? `Are you sure you want to archive "${work.title || work.companyName}"? Audit history will be preserved.`
            : ""
        }
        confirmLabel="Archive Work"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setDeleteOpen(false);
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
