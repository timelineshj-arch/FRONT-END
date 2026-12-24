"use client";

import React from "react";
import { Work, WorkStatus } from "@/types/work";
import {
  getAllowedNextStatuses,
  isTerminalStatus,
  isWorkComplete,
  WORK_STATUS_META,
} from "@/lib/work-utils";
import { ChevronDownIcon, LockIcon } from "@/components/ui/Icons";

interface StatusUpdateProps {
  work: Work;
  canUpdateStatus?: boolean;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  compact?: boolean;
}

export function StatusUpdate({
  work,
  canUpdateStatus = true,
  onSelectNextStatus,
  compact = false,
}: StatusUpdateProps) {
  const completed = isWorkComplete(work);
  const terminal = isTerminalStatus(work.status);
  const allowedNext = getAllowedNextStatuses(
    work.status,
    work.completionStatus
  );

  if (terminal) {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 select-none"
        title="This status is final and cannot be changed"
      >
        <LockIcon className="h-3.5 w-3.5" />
        <span>Locked</span>
      </span>
    );
  }

  if (!completed || allowedNext.length === 0) {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs text-slate-400 select-none"
        title="Mark this work as Complete before updating status"
      >
        <LockIcon className="h-3.5 w-3.5" />
        <span>Complete work first</span>
      </span>
    );
  }

  if (!canUpdateStatus) {
    return (
      <span className="text-xs text-slate-400 select-none">No permission</span>
    );
  }

  return (
    <div className="relative inline-block w-full sm:w-auto">
      <select
        aria-label={`Update status for ${work.companyName}`}
        value=""
        onChange={(event) => {
          const next = event.target.value as WorkStatus | "";
          if (next) {
            onSelectNextStatus(work, next);
          }
        }}
        className={`appearance-none rounded-md border border-slate-300 bg-white pr-8 pl-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#0f2440] focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] cursor-pointer ${
          compact ? "h-9 w-full" : "h-8 min-w-[162px]"
        }`}
      >
        <option value="" disabled>
          Update status...
        </option>
        {allowedNext.map((statusOption) => (
          <option key={statusOption} value={statusOption}>
            {WORK_STATUS_META[statusOption].label}
          </option>
        ))}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-slate-500">
        <ChevronDownIcon className="h-3.5 w-3.5" />
      </div>
    </div>
  );
}
