"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { DateViewMode, Work, WorkFilterState, WorkStatus } from "@/types/work";
import { formatDisplayDate, getTodayLocalDate } from "@/lib/date-utils";
import {
  CalendarIcon,
  ClipboardListIcon,
  PlusIcon,
} from "@/components/ui/Icons";
import { Button } from "@/components/ui/Button";
import { Skeleton, TableSkeleton } from "@/components/ui/Skeleton";
import { WorkTable } from "@/components/works/WorkTable";
import { WorkCard } from "@/components/works/WorkCard";

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function getDayHeading(
  todoDate: string,
  todayDate: string,
  yesterdayDate: string,
  tomorrowDate: string
): { primary: string; secondary?: string } {
  const formatted = formatDisplayDate(todoDate);
  if (todoDate === todayDate) {
    return { primary: "Today", secondary: formatted };
  }
  if (todoDate === tomorrowDate) {
    return { primary: "Tomorrow", secondary: formatted };
  }
  if (todoDate === yesterdayDate) {
    return { primary: "Yesterday", secondary: formatted };
  }
  return { primary: formatted };
}

function groupWorksByDay(
  works: Work[],
  todayDate: string,
  yesterdayDate: string,
  tomorrowDate: string,
  dateDirection: "asc" | "desc"
) {
  const groups = new Map<string, Work[]>();
  for (const work of works) {
    const list = groups.get(work.todoDate) ?? [];
    list.push(work);
    groups.set(work.todoDate, list);
  }

  return Array.from(groups.entries())
    .sort(([dateA], [dateB]) =>
      dateDirection === "asc"
        ? dateA.localeCompare(dateB)
        : dateB.localeCompare(dateA)
    )
    .map(([date, dayWorks]) => {
      const sortedWorks = [...dayWorks].sort((a, b) => {
        if (a.completionStatus !== b.completionStatus) {
          return a.completionStatus === "pending" ? -1 : 1;
        }
        return b.created_date.localeCompare(a.created_date);
      });
      const pendingCount = sortedWorks.filter(
        (w) => w.completionStatus === "pending"
      ).length;
      const completedCount = sortedWorks.length - pendingCount;
      return {
        date,
        heading: getDayHeading(date, todayDate, yesterdayDate, tomorrowDate),
        works: sortedWorks,
        pendingCount,
        completedCount,
      };
    });
}

interface WorkDayGroupsProps {
  works: Work[];
  todayDate: string;
  yesterdayDate: string;
  tomorrowDate: string;
  dateDirection: "asc" | "desc";
  canComplete: boolean;
  canUpdateStatus: boolean;
  canEdit: boolean;
  canDelete: boolean;
  updatingWorkId: string | null;
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  onEditWork?: (work: Work) => void;
  onDeleteWork?: (work: Work) => void;
}

function WorkDayGroups({
  works,
  todayDate,
  yesterdayDate,
  tomorrowDate,
  dateDirection,
  canComplete,
  canUpdateStatus,
  canEdit,
  canDelete,
  updatingWorkId,
  onRequestComplete,
  onSelectNextStatus,
  onEditWork,
  onDeleteWork,
}: WorkDayGroupsProps) {
  const groupedByDay = useMemo(
    () =>
      groupWorksByDay(
        works,
        todayDate,
        yesterdayDate,
        tomorrowDate,
        dateDirection
      ),
    [works, todayDate, yesterdayDate, tomorrowDate, dateDirection]
  );

  return (
    <div className="space-y-4">
      {groupedByDay.map((group) => (
        <section key={group.date} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/90 px-3.5 py-2">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-3.5 w-3.5 text-[#0f2440]" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#0f2440] sm:text-sm sm:normal-case sm:tracking-normal">
                {group.heading.primary}
              </h3>
              {group.heading.secondary && (
                <span className="text-xs text-slate-500">
                  &middot; {group.heading.secondary}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                {group.pendingCount} Pending
              </span>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                {group.completedCount} Complete
              </span>
            </div>
          </div>

          <WorkTable
            works={group.works}
            canComplete={canComplete}
            canUpdateStatus={canUpdateStatus}
            canEdit={canEdit}
            canDelete={canDelete}
            updatingWorkId={updatingWorkId}
            onRequestComplete={onRequestComplete}
            onSelectNextStatus={onSelectNextStatus}
            onEditWork={onEditWork}
            onDeleteWork={onDeleteWork}
          />

          <div className="grid grid-cols-1 gap-3 md:hidden">
            {group.works.map((work) => (
              <WorkCard
                key={work.id}
                work={work}
                canComplete={canComplete}
                canUpdateStatus={canUpdateStatus}
                canEdit={canEdit}
                canDelete={canDelete}
                updatingWorkId={updatingWorkId}
                onRequestComplete={onRequestComplete}
                onSelectNextStatus={onSelectNextStatus}
                onEditWork={onEditWork}
                onDeleteWork={onDeleteWork}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

interface WorkListProps {
  works: Work[];
  totalWorksCount: number;
  upcomingWorks?: Work[];
  upcomingTotal?: number;
  previousWorks?: Work[];
  previousTotal?: number;
  loadingMoreSection?: "upcoming" | "previous" | null;
  onLoadMoreUpcoming?: () => void;
  onLoadMorePrevious?: () => void;
  isLoaded: boolean;
  isLoadingMore?: boolean;
  hasMore?: boolean;
  viewMode: DateViewMode;
  todayDate?: string;
  selectedDate: string;
  filters: WorkFilterState;
  hasActiveFilters: boolean;
  canCreate?: boolean;
  canComplete?: boolean;
  canUpdateStatus?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  updatingWorkId?: string | null;
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  onEditWork?: (work: Work) => void;
  onDeleteWork?: (work: Work) => void;
  onOpenAddWork: () => void;
  onClearFilters: () => void;
  onLoadMore?: () => void;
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
        "There are no tasks assigned to today's date. Add a work item or check Upcoming and Previous sections below.",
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
  upcomingWorks = [],
  upcomingTotal = 0,
  previousWorks = [],
  previousTotal = 0,
  loadingMoreSection = null,
  onLoadMoreUpcoming,
  onLoadMorePrevious,
  isLoaded,
  isLoadingMore = false,
  hasMore = false,
  viewMode,
  todayDate,
  selectedDate,
  filters,
  hasActiveFilters,
  canCreate = true,
  canComplete = true,
  canUpdateStatus = true,
  canEdit = false,
  canDelete = false,
  updatingWorkId = null,
  onRequestComplete,
  onSelectNextStatus,
  onEditWork,
  onDeleteWork,
  onOpenAddWork,
  onClearFilters,
  onLoadMore,
}: WorkListProps) {
  const [upcomingExpanded, setUpcomingExpanded] = useState(false);
  const [previousExpanded, setPreviousExpanded] = useState(false);

  const effectiveToday = todayDate || getTodayLocalDate();
  const yesterdayDate = shiftIsoDate(effectiveToday, -1);
  const tomorrowDate = shiftIsoDate(effectiveToday, 1);

  if (!isLoaded) {
    return (
      <>
        <div className="hidden overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs md:block">
          <TableSkeleton
            rows={5}
            columns={[
              { header: "Company Name", widthClass: "w-36" },
              { header: "Work Title", widthClass: "w-64" },
              { header: "To-do Date", widthClass: "w-24" },
              { header: "Completion", pill: true, widthClass: "w-20" },
              { header: "Status", pill: true, widthClass: "w-28" },
              { header: "Actions", align: "right", actionsCount: 3 },
            ]}
          />
        </div>
        <div
          className="space-y-3 md:hidden"
          aria-busy="true"
          aria-label="Loading works"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-md border border-slate-200 bg-white p-4 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-5 w-24 rounded" />
              </div>
              <Skeleton className="h-4 w-full" />
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <Skeleton className="h-6 w-20 rounded" />
                <Skeleton className="h-7 w-28 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  const sharedGroupProps = {
    todayDate: effectiveToday,
    yesterdayDate,
    tomorrowDate,
    canComplete,
    canUpdateStatus,
    canEdit,
    canDelete,
    updatingWorkId,
    onRequestComplete,
    onSelectNextStatus,
    onEditWork,
    onDeleteWork,
  };

  const renderPrimaryListing = () => {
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
      <div className="space-y-4">
        <div className="flex items-center justify-between px-0.5 text-xs text-slate-500">
          <span>
            Showing{" "}
            <strong className="font-semibold text-slate-700">
              {works.length}
            </strong>{" "}
            {totalWorksCount > works.length ? `of ${totalWorksCount} ` : ""}
            {works.length === 1 ? "work" : "works"}
          </span>
          <span className="text-[11px] text-slate-400">
            Incomplete tasks shown first per day
          </span>
        </div>

        <WorkDayGroups
          works={works}
          dateDirection="desc"
          {...sharedGroupProps}
        />

        {isLoadingMore && (
          <div
            className="space-y-3"
            aria-busy="true"
            aria-label="Loading older works"
          >
            <div className="hidden overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs md:block">
              <TableSkeleton
                rows={2}
                compactHeader
                columns={[
                  { header: "Company Name", widthClass: "w-36" },
                  { header: "Work Title", widthClass: "w-64" },
                  { header: "To-do Date", widthClass: "w-24" },
                  { header: "Completion", pill: true, widthClass: "w-20" },
                  { header: "Status", pill: true, widthClass: "w-28" },
                  { header: "Actions", align: "right", actionsCount: 3 },
                ]}
              />
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs space-y-2.5 md:hidden">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-6 w-24" />
            </div>
          </div>
        )}

        {hasMore && !isLoadingMore && onLoadMore && (
          <div className="flex justify-center pt-1">
            <Button variant="secondary" size="sm" onClick={onLoadMore}>
              Load Previous Dates
            </Button>
          </div>
        )}
      </div>
    );
  };

  if (viewMode !== "today") {
    return renderPrimaryListing();
  }

  return (
    <div className="space-y-6">
      {/* 1. Today Work Listing */}
      <section aria-label="Today Work Listing" className="space-y-3">
        {renderPrimaryListing()}
      </section>

      {/* 2. Upcoming Works (Collapsible, Ascending Date Order) */}
      <section
        aria-label="Upcoming Works"
        className="rounded-md border border-slate-200 bg-white shadow-xs"
      >
        <button
          type="button"
          onClick={() => setUpcomingExpanded((prev) => !prev)}
          aria-expanded={upcomingExpanded}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50/80 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {upcomingExpanded ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#0f2440]" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Upcoming Works
                </h2>
                <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">
                  {upcomingTotal}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Scheduled after today &middot; Earliest dates first
              </p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-medium text-[#0284c7]">
            {upcomingExpanded ? "Collapse" : "Expand"}
          </span>
        </button>

        {upcomingExpanded && (
          <div className="border-t border-slate-200 p-4 space-y-4">
            {upcomingWorks.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                {hasActiveFilters
                  ? "No upcoming works match selected filters."
                  : "No upcoming works"}
              </p>
            ) : (
              <>
                <WorkDayGroups
                  works={upcomingWorks}
                  dateDirection="asc"
                  {...sharedGroupProps}
                />
                {upcomingTotal > upcomingWorks.length &&
                  onLoadMoreUpcoming && (
                    <div className="flex justify-center pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={loadingMoreSection === "upcoming"}
                        onClick={onLoadMoreUpcoming}
                      >
                        {loadingMoreSection === "upcoming"
                          ? "Loading..."
                          : `Load More Upcoming Works (${upcomingWorks.length} of ${upcomingTotal})`}
                      </Button>
                    </div>
                  )}
              </>
            )}
          </div>
        )}
      </section>

      {/* 3. Previous Works (Collapsible, Descending Date Order) */}
      <section
        aria-label="Previous Works"
        className="rounded-md border border-slate-200 bg-white shadow-xs"
      >
        <button
          type="button"
          onClick={() => setPreviousExpanded((prev) => !prev)}
          aria-expanded={previousExpanded}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50/80 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {previousExpanded ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#0f2440]" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Previous Works
                </h2>
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {previousTotal}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Scheduled before today &middot; Most recent dates first
              </p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-medium text-[#0284c7]">
            {previousExpanded ? "Collapse" : "Expand"}
          </span>
        </button>

        {previousExpanded && (
          <div className="border-t border-slate-200 p-4 space-y-4">
            {previousWorks.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                {hasActiveFilters
                  ? "No previous works match selected filters."
                  : "No previous works"}
              </p>
            ) : (
              <>
                <WorkDayGroups
                  works={previousWorks}
                  dateDirection="desc"
                  {...sharedGroupProps}
                />
                {previousTotal > previousWorks.length &&
                  onLoadMorePrevious && (
                    <div className="flex justify-center pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={loadingMoreSection === "previous"}
                        onClick={onLoadMorePrevious}
                      >
                        {loadingMoreSection === "previous"
                          ? "Loading..."
                          : `Load More Previous Works (${previousWorks.length} of ${previousTotal})`}
                      </Button>
                    </div>
                  )}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
