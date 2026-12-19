"use client";

import React, { useRef, useState } from "react";
import {
  CompletionStatus,
  DateViewMode,
  WorkFilterState,
  WorkStatus,
} from "@/types/work";
import {
  ALL_COMPLETION_STATUSES,
  ALL_WORK_STATUSES,
  COMPLETION_STATUS_META,
  WORK_STATUS_META,
} from "@/lib/work-utils";
import { formatDisplayDate } from "@/lib/date-utils";
import {
  CalendarIcon,
  CloseIcon,
  FilterIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";

interface WorkFiltersProps {
  viewMode: DateViewMode;
  todayDate: string;
  selectedDate: string;
  filters: WorkFilterState;
  companies: string[];
  hasActiveFilters: boolean;
  onChangeViewMode: (mode: DateViewMode) => void;
  onChangeSelectedDate: (date: string) => void;
  onChangeFilters: (next: Partial<WorkFilterState>) => void;
  onClearFilters: () => void;
}

export function WorkFilters({
  viewMode,
  todayDate,
  selectedDate,
  filters,
  companies,
  hasActiveFilters,
  onChangeViewMode,
  onChangeSelectedDate,
  onChangeFilters,
  onClearFilters,
}: WorkFiltersProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const datePickerRef = useRef<HTMLInputElement>(null);

  const activeFilterCount = [
    filters.companyName,
    filters.dateFilter,
    filters.completionStatus,
    filters.status,
  ].filter(Boolean).length;

  const companyOptions = companies.map((company) => ({
    value: company,
    label: company,
  }));

  const completionOptions = ALL_COMPLETION_STATUSES.map((completion) => ({
    value: completion,
    label: COMPLETION_STATUS_META[completion].label,
  }));

  const statusOptions = ALL_WORK_STATUSES.map((status) => ({
    value: status,
    label: WORK_STATUS_META[status].label,
  }));

  const handleSelectDateTab = () => {
    onChangeViewMode("date");
    window.setTimeout(() => {
      datePickerRef.current?.focus();
    }, 20);
  };

  const renderFilterControls = () => (
    <>
      {/* Company Filter */}
      <div className="min-w-0">
        <Select
          aria-label="Filter by company"
          value={filters.companyName}
          onChange={(e) => onChangeFilters({ companyName: e.target.value })}
          options={companyOptions}
          placeholder="All Companies"
          className="h-9.5 py-1.5"
        />
      </div>

      {/* Date Filter */}
      <div className="min-w-0">
        <div className="relative">
          <input
            type="date"
            aria-label="Filter by date"
            value={filters.dateFilter}
            onChange={(e) => onChangeFilters({ dateFilter: e.target.value })}
            className="block h-9.5 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7]"
          />
        </div>
      </div>

      {/* Completion Status Filter */}
      <div className="min-w-0">
        <Select
          aria-label="Filter by completion status"
          value={filters.completionStatus}
          onChange={(e) =>
            onChangeFilters({
              completionStatus: e.target.value as CompletionStatus | "",
            })
          }
          options={completionOptions}
          placeholder="Completion: All"
          className="h-9.5 py-1.5"
        />
      </div>

      {/* Status Filter */}
      <div className="min-w-0">
        <Select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) =>
            onChangeFilters({ status: e.target.value as WorkStatus | "" })
          }
          options={statusOptions}
          placeholder="All Statuses"
          className="h-9.5 py-1.5"
        />
      </div>
    </>
  );

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
      {/* Row 1: Date / All Works View Selector */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="Work date view mode"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode("today")}
              className={`rounded-[5px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-sm ${
                viewMode === "today"
                  ? "bg-[#0f2440] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              aria-pressed={viewMode === "today"}
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleSelectDateTab}
              className={`rounded-[5px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-sm ${
                viewMode === "date"
                  ? "bg-[#0f2440] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              aria-pressed={viewMode === "date"}
            >
              Select Date
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("all")}
              className={`rounded-[5px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-sm ${
                viewMode === "all"
                  ? "bg-[#0f2440] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              aria-pressed={viewMode === "all"}
            >
              All Works
            </button>
          </div>

          {viewMode === "date" && (
            <div className="flex items-center gap-1.5">
              <input
                ref={datePickerRef}
                type="date"
                aria-label="Select work date"
                value={selectedDate}
                onChange={(e) => onChangeSelectedDate(e.target.value)}
                className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 hover:border-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] sm:text-sm"
              />
            </div>
          )}
        </div>

        {/* Active View Context Label */}
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <CalendarIcon className="h-3.5 w-3.5 text-[#0284c7]" />
          {viewMode === "today" && (
            <span>
              Today{todayDate ? ` · ${formatDisplayDate(todayDate)}` : ""}
            </span>
          )}
          {viewMode === "date" && (
            <span>
              Selected Date &middot;{" "}
              {selectedDate ? formatDisplayDate(selectedDate) : "Pick a date"}
            </span>
          )}
          {viewMode === "all" && (
            <span>
              {filters.dateFilter
                ? `Filtered Date · ${formatDisplayDate(filters.dateFilter)}`
                : "All Dates · Latest First"}
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Search & Filter Controls */}
      <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center">
        {/* Search Input + Mobile Filter Toggle */}
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <SearchIcon className="h-4 w-4" />
            </div>
            <input
              type="search"
              aria-label="Search works by company name or description"
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              placeholder="Search company or work description..."
              className="block h-9.5 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7]"
            />
          </div>

          {/* Mobile Filter Drawer Trigger */}
          <Button
            variant="secondary"
            size="md"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="md:hidden shrink-0"
            aria-expanded={mobileFiltersOpen}
            aria-controls="mobile-filter-drawer"
          >
            <FilterIcon className="h-4 w-4 text-slate-600" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0f2440] px-1 text-[10px] font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Desktop Inline Filters */}
        <div className="hidden md:grid md:grid-cols-4 md:gap-2.5 xl:w-[620px] shrink-0">
          {renderFilterControls()}
        </div>

        {/* Desktop Clear Filters */}
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearFilters}
            className="hidden md:inline-flex self-end xl:self-auto shrink-0 text-slate-600 hover:text-slate-900"
          >
            <CloseIcon className="h-3.5 w-3.5" />
            <span>Clear Filters</span>
          </Button>
        )}
      </div>

      {/* Mobile Compact Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          id="mobile-filter-drawer"
          className="mt-3 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3 md:hidden"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {renderFilterControls()}
          </div>
          {hasActiveFilters && (
            <div className="flex justify-end border-t border-slate-200 pt-2">
              <Button variant="ghost" size="sm" onClick={onClearFilters}>
                <CloseIcon className="h-3.5 w-3.5" />
                <span>Clear Filters</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
