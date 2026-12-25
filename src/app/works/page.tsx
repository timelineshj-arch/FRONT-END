"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AlertTriangle, History, Plus, UploadCloud, X } from "lucide-react";
import {
  CreateWorkInput,
  DateViewMode,
  ToastMessage,
  Work,
  WorkFilterState,
  WorkHistoryItem,
  WorkStatus,
} from "@/types/work";
import { useAuth } from "@/context/AuthContext";
import { useWorks } from "@/hooks/useWorks";
import { formatCreatedDateTime, formatDisplayDate, getTodayLocalDate } from "@/lib/date-utils";
import {
  requiresTransitionConfirmation,
  WORK_STATUS_META,
} from "@/lib/work-utils";
import {
  clearLegacyWorksFromStorage,
  LegacyLocalWork,
  loadLegacyWorksFromStorage,
} from "@/lib/storage";
import { workService } from "@/services/work.service";
import { getApiErrorMessage } from "@/services/api";
import { AppShell } from "@/components/layout/AppShell";
import { WorkFilters } from "@/components/works/WorkFilters";
import { WorkList } from "@/components/works/WorkList";
import { AddWorkModal } from "@/components/works/AddWorkModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

const INITIAL_FILTERS: WorkFilterState = {
  search: "",
  companyId: "",
  companyName: "",
  dateFilter: "",
  completionStatus: "",
  status: "",
};

interface PendingStatusTransition {
  work: Work;
  nextStatus: WorkStatus;
}

const emptySubscribe = () => () => {};

export default function WorksPage() {
  const { admin, can } = useAuth();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const canViewWorks = can("works.view");
  const canCreateWork = can("works.create");
  const canEditWork = can("works.edit");
  const canCompleteWork = can("works.complete");
  const canUpdateStatus = can("works.update_status");
  const canDeleteWork = can("works.delete");
  const canCreateCompany = can("companies.create");

  const [viewMode, setViewMode] = useState<DateViewMode>("all");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [filters, setFilters] = useState<WorkFilterState>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const todayDate = useMemo(
    () => (isClient ? getTodayLocalDate() : ""),
    [isClient]
  );
  const effectiveSelectedDate = selectedDate || todayDate;

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<Work | null>(null);
  const [deletingWork, setDeletingWork] = useState<Work | null>(null);
  const [pendingCompletionWork, setPendingCompletionWork] =
    useState<Work | null>(null);
  const [pendingTransition, setPendingTransition] =
    useState<PendingStatusTransition | null>(null);
  const [updatingWorkId, setUpdatingWorkId] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const actionLockRef = useRef(false);

  const [historyWork, setHistoryWork] = useState<Work | null>(null);
  const [historyItems, setHistoryItems] = useState<WorkHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [legacyDismissed, setLegacyDismissed] = useState(false);
  const [migratingLegacy, setMigratingLegacy] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const legacyWorks: LegacyLocalWork[] = useMemo(() => {
    if (!isClient || legacyDismissed) return [];
    return loadLegacyWorksFromStorage();
  }, [isClient, legacyDismissed]);

  const {
    works,
    companies,
    meta,
    isLoaded,
    isLoadingMore,
    setIsLoadingMore,
    hasMore,
    error,
    reloadWorks,
    reloadCompanies,
    addWork,
    updateWork,
    completeWork,
    updateWorkStatus,
    deleteWork,
  } = useWorks({
    viewMode,
    selectedDate: effectiveSelectedDate,
    filters,
    page,
    enabled: Boolean(admin) && canViewWorks,
  });

  const handleLoadMore = useCallback(() => {
    if (!hasMore || isLoadingMore || !isLoaded) return;
    setIsLoadingMore(true);
    setPage((prev) => prev + 1);
  }, [hasMore, isLoaded, isLoadingMore, setIsLoadingMore]);

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || !hasMore || isLoadingMore || !isLoaded) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          handleLoadMore();
        }
      },
      { rootMargin: "240px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [handleLoadMore, hasMore, isLoaded, isLoadingMore]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  const hasActiveFilters = useMemo(() => {
    return Boolean(
      filters.search.trim() ||
        filters.companyId ||
        filters.dateFilter ||
        filters.completionStatus ||
        filters.status
    );
  }, [filters]);

  const handleChangeViewMode = useCallback(
    (mode: DateViewMode) => {
      setViewMode(mode);
      setPage(1);
      if (mode === "today" || mode === "date") {
        setFilters((prev) =>
          prev.dateFilter ? { ...prev, dateFilter: "" } : prev
        );
      }
      if (mode === "date" && !selectedDate) {
        setSelectedDate(todayDate || getTodayLocalDate());
      }
    },
    [selectedDate, todayDate]
  );

  const handleChangeFilters = useCallback(
    (next: Partial<WorkFilterState>) => {
      setPage(1);
      if (next.dateFilter && viewMode !== "all") {
        setViewMode("all");
      }
      setFilters((prev) => ({ ...prev, ...next }));
    },
    [viewMode]
  );

  const handleClearFilters = useCallback(() => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  }, []);

  const handleSaveWork = useCallback(
    async (input: CreateWorkInput, workId?: string) => {
      if (workId) {
        const updated = await updateWork(workId, input);
        pushToast({
          type: "success",
          title: "Work updated",
          description: `${updated.companyName} updated for ${formatDisplayDate(updated.todoDate)}.`,
        });
      } else {
        const created = await addWork(input);
        const scheduledLabel =
          created.todoDate === todayDate
            ? "Today"
            : formatDisplayDate(created.todoDate);
        pushToast({
          type: "success",
          title: "Work added successfully",
          description: `${created.companyName} scheduled for ${scheduledLabel}.`,
        });
      }
    },
    [addWork, pushToast, todayDate, updateWork]
  );

  const handleConfirmComplete = useCallback(async () => {
    if (!pendingCompletionWork || actionLockRef.current) return;
    const target = pendingCompletionWork;
    actionLockRef.current = true;
    setConfirmBusy(true);
    setConfirmError(null);
    setUpdatingWorkId(target.id);
    try {
      await completeWork(target.id);
      setPendingCompletionWork(null);
      pushToast({
        type: "success",
        title: "Work marked as complete",
        description: `${target.companyName} is now Complete. You can now update its status.`,
      });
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
      setUpdatingWorkId(null);
    }
  }, [completeWork, pendingCompletionWork, pushToast]);

  const executeStatusUpdate = useCallback(
    async (work: Work, nextStatus: WorkStatus): Promise<boolean> => {
      if (actionLockRef.current) return false;
      actionLockRef.current = true;
      setUpdatingWorkId(work.id);
      try {
        await updateWorkStatus(work.id, nextStatus);
        pushToast({
          type: "success",
          title: "Work status updated",
          description: `${work.companyName} is now ${WORK_STATUS_META[nextStatus].label}.`,
        });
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
        setUpdatingWorkId(null);
      }
    },
    [pushToast, updateWorkStatus]
  );

  const handleSelectNextStatus = useCallback(
    (work: Work, nextStatus: WorkStatus) => {
      if (actionLockRef.current) return;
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
        setPendingTransition({ work, nextStatus });
        return;
      }
      void executeStatusUpdate(work, nextStatus);
    },
    [executeStatusUpdate, pushToast]
  );

  const handleConfirmStatusTransition = useCallback(async () => {
    if (!pendingTransition || confirmBusy) return;
    const { work, nextStatus } = pendingTransition;
    setConfirmBusy(true);
    setConfirmError(null);
    const ok = await executeStatusUpdate(work, nextStatus);
    setConfirmBusy(false);
    if (ok) {
      setPendingTransition(null);
    }
  }, [confirmBusy, executeStatusUpdate, pendingTransition]);

  const handleConfirmDeleteWork = useCallback(async () => {
    if (!deletingWork || actionLockRef.current) return;
    const target = deletingWork;
    actionLockRef.current = true;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await deleteWork(target.id);
      setDeletingWork(null);
      pushToast({ type: "success", title: "Work archived" });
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
  }, [deleteWork, deletingWork, pushToast]);

  const handleOpenHistory = useCallback(
    async (work: Work) => {
      setHistoryWork(work);
      setHistoryLoading(true);
      try {
        const items = await workService.getHistory(work.id);
        setHistoryItems(items);
      } catch (err) {
        pushToast({
          type: "error",
          title: "Failed to load work history",
          description: getApiErrorMessage(err),
        });
      } finally {
        setHistoryLoading(false);
      }
    },
    [pushToast]
  );

  const handleMigrateLegacy = async () => {
    if (legacyWorks.length === 0) return;
    setMigratingLegacy(true);
    try {
      const res = await workService.migrateLocal(legacyWorks);
      clearLegacyWorksFromStorage();
      setLegacyDismissed(true);
      pushToast({
        type: "success",
        title: "Local works migrated to PostgreSQL",
        description: `Imported ${res.importedCount} works (${res.skippedCount} skipped, ${res.createdCompaniesCount} companies created).`,
      });
      await Promise.all([reloadWorks(), reloadCompanies()]);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Migration failed",
        description: getApiErrorMessage(err),
      });
    } finally {
      setMigratingLegacy(false);
    }
  };

  const defaultModalDate = useMemo(() => {
    if (viewMode === "date" && effectiveSelectedDate) {
      return effectiveSelectedDate;
    }
    if (viewMode === "all" && filters.dateFilter) {
      return filters.dateFilter;
    }
    return todayDate;
  }, [viewMode, effectiveSelectedDate, filters.dateFilter, todayDate]);

  return (
    <AppShell
      title="Work Tracker"
      description="Manage and track company works."
      requiredPermission="works.view"
      actions={
        canCreateWork ? (
          <Button
            variant="primary"
            onClick={() => {
              setEditingWork(null);
              setAddModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Work</span>
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {legacyWorks.length > 0 && canCreateWork && (
          <div className="flex flex-col gap-3 rounded-md border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <UploadCloud className="mt-0.5 h-4 w-4 shrink-0 text-[#0284c7]" />
              <div>
                <p className="font-semibold">
                  {legacyWorks.length} local browser{" "}
                  {legacyWorks.length === 1 ? "work" : "works"} detected
                </p>
                <p className="text-sky-800">
                  Import your previous Phase 1 localStorage works safely into
                  PostgreSQL while preserving dates, completion, and statuses.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              disabled={migratingLegacy}
              onClick={() => void handleMigrateLegacy()}
              className="shrink-0"
            >
              {migratingLegacy ? "Importing..." : "Import to Database"}
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
        )}

        <WorkFilters
          viewMode={viewMode}
          todayDate={todayDate}
          selectedDate={effectiveSelectedDate}
          filters={filters}
          companies={companies}
          hasActiveFilters={hasActiveFilters}
          onChangeViewMode={handleChangeViewMode}
          onChangeSelectedDate={(d) => {
            setSelectedDate(d);
            setPage(1);
          }}
          onChangeFilters={handleChangeFilters}
          onClearFilters={handleClearFilters}
        />

        <WorkList
          works={works}
          totalWorksCount={meta.total}
          isLoaded={isLoaded}
          isLoadingMore={isLoadingMore}
          hasMore={hasMore}
          viewMode={viewMode}
          todayDate={todayDate}
          selectedDate={effectiveSelectedDate}
          filters={filters}
          hasActiveFilters={hasActiveFilters}
          canCreate={canCreateWork}
          canComplete={canCompleteWork}
          canUpdateStatus={canUpdateStatus}
          canEdit={canEditWork}
          canDelete={canDeleteWork}
          updatingWorkId={updatingWorkId}
          onRequestComplete={(work) => {
            if (work.completionStatus !== "complete" && !actionLockRef.current) {
              setConfirmError(null);
              setPendingCompletionWork(work);
            }
          }}
          onSelectNextStatus={handleSelectNextStatus}
          onViewHistory={(work) => void handleOpenHistory(work)}
          onEditWork={(work) => {
            setEditingWork(work);
            setAddModalOpen(true);
          }}
          onDeleteWork={(work) => {
            setConfirmError(null);
            setDeletingWork(work);
          }}
          onOpenAddWork={() => {
            setEditingWork(null);
            setAddModalOpen(true);
          }}
          onClearFilters={handleClearFilters}
          onLoadMore={handleLoadMore}
        />

        <div ref={loadMoreSentinelRef} className="h-2" aria-hidden="true" />
      </div>

      <AddWorkModal
        open={addModalOpen}
        companies={companies}
        canCreateCompany={canCreateCompany}
        defaultTodoDate={defaultModalDate}
        editingWork={editingWork}
        onClose={() => {
          setAddModalOpen(false);
          setEditingWork(null);
        }}
        onSaveWork={handleSaveWork}
      />

      <ConfirmDialog
        open={Boolean(pendingCompletionWork)}
        title="Confirm Work Completion"
        description="Are you sure you want to mark this work as complete?"
        details={
          pendingCompletionWork ? (
            <div className="space-y-1.5">
              <div>
                <span className="font-semibold text-slate-900">Company: </span>
                <span>{pendingCompletionWork.companyName}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900">
                  Description:{" "}
                </span>
                <span className="whitespace-pre-line">
                  {pendingCompletionWork.description}
                </span>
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
            setPendingCompletionWork(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingTransition)}
        title={
          pendingTransition
            ? `Confirm ${WORK_STATUS_META[pendingTransition.nextStatus].label} Status`
            : "Confirm Status Change"
        }
        description={
          pendingTransition
            ? `Are you sure you want to mark "${pendingTransition.work.companyName}" as ${WORK_STATUS_META[pendingTransition.nextStatus].label}? Once changed to ${WORK_STATUS_META[pendingTransition.nextStatus].label}, the status will be permanently locked and cannot be modified again.`
            : ""
        }
        confirmLabel={
          pendingTransition
            ? `Mark as ${WORK_STATUS_META[pendingTransition.nextStatus].label}`
            : "Confirm"
        }
        loadingLabel="Updating..."
        confirmVariant={
          pendingTransition?.nextStatus === "rejected" ? "danger" : "primary"
        }
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => void handleConfirmStatusTransition()}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setPendingTransition(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingWork)}
        title="Archive Work"
        description={
          deletingWork
            ? `Are you sure you want to archive this work for "${deletingWork.companyName}"? Audit history will be preserved.`
            : ""
        }
        confirmLabel="Archive Work"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={confirmBusy}
        error={confirmError}
        onConfirm={() => void handleConfirmDeleteWork()}
        onCancel={() => {
          if (!confirmBusy) {
            setConfirmError(null);
            setDeletingWork(null);
          }
        }}
      />

      {/* Work History Modal */}
      {historyWork && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0"
            onClick={() => setHistoryWork(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#0f2440]" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Work Audit History
                  </h2>
                  <p className="text-xs text-slate-500">
                    {historyWork.companyName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryWork(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-3">
              <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                <div>
                  <strong>Created By:</strong> {historyWork.created_by} (
                  {formatCreatedDateTime(historyWork.created_date)})
                </div>
                <div>
                  <strong>Latest Updated By:</strong>{" "}
                  {historyWork.latest_updated_by} (
                  {formatCreatedDateTime(historyWork.updated_date)})
                </div>
                {historyWork.completed_by && (
                  <div>
                    <strong>Completed By:</strong> {historyWork.completed_by}{" "}
                    {historyWork.completedAt
                      ? `(${formatCreatedDateTime(historyWork.completedAt)})`
                      : ""}
                  </div>
                )}
              </div>

              {historyLoading ? (
                <ul
                  className="space-y-2"
                  aria-busy="true"
                  aria-label="Loading work history"
                >
                  {Array.from({ length: 3 }).map((_, i) => (
                    <li
                      key={i}
                      className="rounded border border-slate-200 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-3 w-44" />
                      <Skeleton className="h-3 w-64 max-w-full" />
                    </li>
                  ))}
                </ul>
              ) : historyItems.length === 0 ? (
                <p className="text-xs text-slate-500">No history events yet.</p>
              ) : (
                <ul className="space-y-2">
                  {historyItems.map((h) => (
                    <li
                      key={h.id}
                      className="rounded border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0f2440]">
                          {h.action}
                        </span>
                        <span className="text-slate-400">
                          {formatCreatedDateTime(h.created_date)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        By {h.performedByEmail}
                      </p>
                      {h.oldValues && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Previous: {JSON.stringify(h.oldValues)}
                        </p>
                      )}
                      {h.newValues && (
                        <p className="mt-0.5 text-[11px] text-slate-700">
                          Updated: {JSON.stringify(h.newValues)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppShell>
  );
}
