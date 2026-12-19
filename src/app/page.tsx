"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  CreateWorkInput,
  DateViewMode,
  ToastMessage,
  Work,
  WorkFilterState,
  WorkStatus,
} from "@/types/work";
import { useWorks } from "@/hooks/useWorks";
import { formatDisplayDate, getTodayLocalDate } from "@/lib/date-utils";
import {
  filterAndSortWorks,
  requiresTransitionConfirmation,
  WORK_STATUS_META,
} from "@/lib/work-utils";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { WorkFilters } from "@/components/works/WorkFilters";
import { WorkList } from "@/components/works/WorkList";
import { AddWorkModal } from "@/components/works/AddWorkModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { AlertTriangleIcon } from "@/components/ui/Icons";

const INITIAL_FILTERS: WorkFilterState = {
  search: "",
  companyName: "",
  dateFilter: "",
  completionStatus: "",
  status: "",
};

interface PendingStatusTransition {
  work: Work;
  nextStatus: WorkStatus;
}

export default function HomePage() {
  const {
    works,
    companies,
    todayDate,
    isLoaded,
    storageError,
    addWork,
    completeWork,
    updateWorkStatus,
  } = useWorks();

  // Layout state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Date & filter state (Today by default)
  const [viewMode, setViewMode] = useState<DateViewMode>("today");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [filters, setFilters] = useState<WorkFilterState>(INITIAL_FILTERS);

  // Modal & dialog state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pendingCompletionWork, setPendingCompletionWork] =
    useState<Work | null>(null);
  const [pendingTransition, setPendingTransition] =
    useState<PendingStatusTransition | null>(null);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const effectiveSelectedDate = selectedDate || todayDate;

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
        filters.companyName ||
        filters.dateFilter ||
        filters.completionStatus ||
        filters.status
    );
  }, [filters]);

  const visibleWorks = useMemo(() => {
    if (!isLoaded || !todayDate) {
      return [];
    }
    return filterAndSortWorks(works, {
      viewMode,
      todayDate,
      selectedDate: effectiveSelectedDate,
      filters,
    });
  }, [isLoaded, todayDate, works, viewMode, effectiveSelectedDate, filters]);

  const handleChangeViewMode = useCallback(
    (mode: DateViewMode) => {
      setViewMode(mode);
      if (mode === "today" || mode === "date") {
        // Clear explicit dateFilter so top view selector drives the active date cleanly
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

  const handleChangeSelectedDate = useCallback((date: string) => {
    setSelectedDate(date);
  }, []);

  const handleChangeFilters = useCallback(
    (next: Partial<WorkFilterState>) => {
      if (next.dateFilter && viewMode !== "all") {
        // Switch to All Works scope when filtering by a specific date from the filter bar
        setViewMode("all");
      }
      setFilters((prev) => ({ ...prev, ...next }));
    },
    [viewMode]
  );

  const handleClearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const handleCreateWork = useCallback(
    (input: CreateWorkInput) => {
      const result = addWork(input);
      if (result.ok && result.work) {
        const scheduledLabel =
          result.work.todoDate === todayDate
            ? "Today"
            : formatDisplayDate(result.work.todoDate);
        pushToast({
          type: result.error ? "error" : "success",
          title: result.error
            ? "Work added (storage warning)"
            : "Work added successfully",
          description: result.error
            ? result.error
            : `${result.work.companyName} scheduled for ${scheduledLabel}.`,
        });
      }
    },
    [addWork, pushToast, todayDate]
  );

  const handleRequestComplete = useCallback((work: Work) => {
    if (work.completionStatus === "complete") {
      return;
    }
    setPendingCompletionWork(work);
  }, []);

  const handleConfirmComplete = useCallback(() => {
    if (!pendingCompletionWork) return;
    const target = pendingCompletionWork;
    setPendingCompletionWork(null);

    const result = completeWork(target.id);
    if (!result.ok) {
      pushToast({
        type: "error",
        title: "Unable to mark work complete",
        description: result.error,
      });
      return;
    }

    pushToast({
      type: result.error ? "error" : "success",
      title: result.error
        ? "Work completed (storage warning)"
        : "Work marked as complete",
      description: result.error
        ? result.error
        : `${target.companyName} is now Complete. You can now update its status.`,
    });
  }, [completeWork, pendingCompletionWork, pushToast]);

  const executeStatusUpdate = useCallback(
    (work: Work, nextStatus: WorkStatus) => {
      const result = updateWorkStatus(work.id, nextStatus);
      if (!result.ok) {
        pushToast({
          type: "error",
          title: "Unable to update status",
          description: result.error,
        });
        return;
      }

      pushToast({
        type: "success",
        title: "Work status updated",
        description: `${work.companyName} is now ${WORK_STATUS_META[nextStatus].label}.`,
      });
    },
    [pushToast, updateWorkStatus]
  );

  const handleSelectNextStatus = useCallback(
    (work: Work, nextStatus: WorkStatus) => {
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
        setPendingTransition({ work, nextStatus });
        return;
      }
      executeStatusUpdate(work, nextStatus);
    },
    [executeStatusUpdate, pushToast]
  );

  const handleConfirmTransition = useCallback(() => {
    if (!pendingTransition) return;
    const { work, nextStatus } = pendingTransition;
    setPendingTransition(null);
    executeStatusUpdate(work, nextStatus);
  }, [executeStatusUpdate, pendingTransition]);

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
    <div className="flex min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddWork={() => setAddModalOpen(true)}
        />

        <main
          id="work-tracker"
          className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6 lg:px-8"
        >
          {storageError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{storageError}</span>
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
            onChangeSelectedDate={handleChangeSelectedDate}
            onChangeFilters={handleChangeFilters}
            onClearFilters={handleClearFilters}
          />

          <WorkList
            works={visibleWorks}
            totalWorksCount={works.length}
            isLoaded={isLoaded}
            viewMode={viewMode}
            selectedDate={effectiveSelectedDate}
            filters={filters}
            hasActiveFilters={hasActiveFilters}
            onRequestComplete={handleRequestComplete}
            onSelectNextStatus={handleSelectNextStatus}
            onOpenAddWork={() => setAddModalOpen(true)}
            onClearFilters={handleClearFilters}
          />
        </main>
      </div>

      <AddWorkModal
        open={addModalOpen}
        existingCompanies={companies}
        defaultTodoDate={defaultModalDate}
        onClose={() => setAddModalOpen(false)}
        onCreateWork={handleCreateWork}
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
        cancelLabel="Cancel"
        confirmVariant="primary"
        tone="confirm"
        onConfirm={handleConfirmComplete}
        onCancel={() => setPendingCompletionWork(null)}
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
        confirmVariant={
          pendingTransition?.nextStatus === "rejected" ? "danger" : "primary"
        }
        onConfirm={handleConfirmTransition}
        onCancel={() => setPendingTransition(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
