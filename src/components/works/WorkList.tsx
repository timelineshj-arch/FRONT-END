"use client";

import React from "react";
import { DateViewMode, Work, WorkFilterState, WorkStatus } from "@/types/work";
import { formatDisplayDate } from "@/lib/date-utils";
import { ClipboardListIcon, PlusIcon } from "@/components/ui/Icons";
import { Button } from "@/components/ui/Button";
import { WorkTable } from "@/components/works/WorkTable";
import { WorkCard } from "@/components/works/WorkCard";

interface WorkListProps {
  works: Work[];
  totalWorksCount: number;
  isLoaded: boolean;
  viewMode: DateViewMode;
  selectedDate: string;
  filters: WorkFilterState;
  hasActiveFilters: boolean;
  canCreate?: boolean;
  canComplete?: boolean;
  canUpdateStatus?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  onViewHistory?: (work: Work) => void;
  onEditWork?: (work: Work) => void;
  onDeleteWork?: (work: Work) => void;
  onOpenAddWork: () => void;
  onClearFilters: () => void;
}

function getEmptyStateCopy(params: {
  totalWorksCount: number;
  viewMode: DateViewMode;
  selectedDate: string;
  filters: WorkFilterState;
  hasActiveFilters: boolean;
}) {
  const { totalWorksCount, viewMode, selectedDate, filters, hasActiveFilters } =
    params;

  if (filters.search.trim().length > 0) {
    return {
      title: "No search results found",
      description: `No works matched "${filters.search.trim()}" in the current view.`,
      action: "clear" as const,
    };
  }

  if (hasActiveFilters) {
    return {
      title: "No works match selected filters",
      description:
        "Try adjusting or clearing your active company, date, completion, or status filters.",
      action: "clear" as const,
    };
  }

  if (viewMode === "today") {
    return {
      title: "No works scheduled for today",
      description:
        "There are no tasks assigned to today's date. Add a work item or switch to All Works.",
      action: "add" as const,
    };
  }

  if (viewMode === "date") {
    return {
      title: "No works scheduled for this date",
      description: selectedDate
        ? `No tasks were found for ${formatDisplayDate(selectedDate)}.`
        : "Select a date to view scheduled works.",
      action: "add" as const,
    };
  }

  if (totalWorksCount === 0) {
    return {
      title: "No works added yet",
      description:
        "Add your first company work item to start tracking daily tasks and statuses.",
      action: "add" as const,
    };
  }

  return {
    title: "No works found",
    description: "No work records are available for the current selection.",
    action: "add" as const,
  };
}

export function WorkList({
  works,
  totalWorksCount,
  isLoaded,
  viewMode,
  selectedDate,
  filters,
  hasActiveFilters,
  canCreate = true,
  canComplete = true,
  canUpdateStatus = true,
  canEdit = false,
  canDelete = false,
  onRequestComplete,
  onSelectNextStatus,
  onViewHistory,
  onEditWork,
  onDeleteWork,
  onOpenAddWork,
  onClearFilters,
}: WorkListProps) {
  if (!isLoaded) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-6 shadow-xs">
        <div className="space-y-3 animate-pulse">
          <div className="h-4 w-48 rounded bg-slate-200" />
          <div className="h-10 w-full rounded bg-slate-100" />
          <div className="h-10 w-full rounded bg-slate-100" />
          <div className="h-10 w-full rounded bg-slate-100" />
        </div>
      </div>
    );
  }

  if (works.length === 0) {
    const empty = getEmptyStateCopy({
      totalWorksCount,
      viewMode,
      selectedDate,
      filters,
      hasActiveFilters,
    });

    return (
      <div className="flex flex-col items-center justify-center rounded-md border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
        <div className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-500">
          <ClipboardListIcon className="h-5 w-5" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-slate-900">
          {empty.title}
        </h3>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          {empty.description}
        </p>
        <div className="mt-5">
          {empty.action === "clear" ? (
            <Button variant="secondary" onClick={onClearFilters}>
              Clear Filters
            </Button>
          ) : canCreate ? (
            <Button variant="primary" onClick={onOpenAddWork}>
              <PlusIcon className="h-4 w-4" />
              <span>Add Work</span>
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-0.5 text-xs text-slate-500">
        <span>
          Showing{" "}
          <strong className="font-semibold text-slate-700">
            {works.length}
          </strong>{" "}
          {works.length === 1 ? "work" : "works"}
        </span>
      </div>

      <WorkTable
        works={works}
        canComplete={canComplete}
        canUpdateStatus={canUpdateStatus}
        canEdit={canEdit}
        canDelete={canDelete}
        onRequestComplete={onRequestComplete}
        onSelectNextStatus={onSelectNextStatus}
        onViewHistory={onViewHistory}
        onEditWork={onEditWork}
        onDeleteWork={onDeleteWork}
      />

      <div className="grid grid-cols-1 gap-3 md:hidden">
        {works.map((work) => (
          <WorkCard
            key={work.id}
            work={work}
            canComplete={canComplete}
            canUpdateStatus={canUpdateStatus}
            canEdit={canEdit}
            canDelete={canDelete}
            onRequestComplete={onRequestComplete}
            onSelectNextStatus={onSelectNextStatus}
            onViewHistory={onViewHistory}
            onEditWork={onEditWork}
            onDeleteWork={onDeleteWork}
          />
        ))}
      </div>
    </div>
  );
}
