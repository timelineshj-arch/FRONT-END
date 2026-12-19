"use client";

import React from "react";
import { Work, WorkStatus } from "@/types/work";
import {
  formatCreatedDateTime,
  formatDisplayDate,
} from "@/lib/date-utils";
import { CalendarIcon } from "@/components/ui/Icons";
import { CompletionAction } from "@/components/works/CompletionAction";
import { StatusBadge } from "@/components/works/StatusBadge";
import { StatusUpdate } from "@/components/works/StatusUpdate";

interface WorkCardProps {
  work: Work;
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
}

export function WorkCard({
  work,
  onRequestComplete,
  onSelectNextStatus,
}: WorkCardProps) {
  return (
    <article className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          {work.companyName}
        </h3>
        <StatusBadge status={work.status} />
      </div>

      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
        {work.description}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <CalendarIcon className="h-3.5 w-3.5 text-[#0284c7]" />
          <span>To-do: {formatDisplayDate(work.todoDate)}</span>
        </span>
        <span>Added {formatCreatedDateTime(work.createdAt)}</span>
      </div>

      <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Completion
          </span>
          <div className="flex-1 flex justify-end">
            <CompletionAction
              work={work}
              onRequestComplete={onRequestComplete}
              compact={work.completionStatus === "pending"}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 shrink-0">
            Status
          </span>
          <div className="flex-1 flex justify-end">
            <StatusUpdate
              work={work}
              onSelectNextStatus={onSelectNextStatus}
              compact
            />
          </div>
        </div>
      </div>
    </article>
  );
}
