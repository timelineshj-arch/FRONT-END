"use client";

import React from "react";
import { Edit2, History, Trash2 } from "lucide-react";
import { Work, WorkStatus } from "@/types/work";
import {
  formatCreatedDateTime,
  formatDisplayDate,
} from "@/lib/date-utils";
import { CalendarIcon } from "@/components/ui/Icons";
import { CompletionAction } from "@/components/works/CompletionAction";
import { StatusBadge } from "@/components/works/StatusBadge";
import { StatusUpdate } from "@/components/works/StatusUpdate";
import { Button } from "@/components/ui/Button";

interface WorkCardProps {
  work: Work;
  canComplete?: boolean;
  canUpdateStatus?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  updatingWorkId?: string | null;
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  onViewHistory?: (work: Work) => void;
  onEditWork?: (work: Work) => void;
  onDeleteWork?: (work: Work) => void;
}

export function WorkCard({
  work,
  canComplete = true,
  canUpdateStatus = true,
  canEdit = false,
  canDelete = false,
  updatingWorkId = null,
  onRequestComplete,
  onSelectNextStatus,
  onViewHistory,
  onEditWork,
  onDeleteWork,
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
        <span>
          Added{" "}
          {formatCreatedDateTime(work.created_date || work.createdAt || "")}
        </span>
      </div>

      <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Completion
          </span>
          <div className="flex-1 flex justify-end">
            <CompletionAction
              work={work}
              canComplete={canComplete}
              disabled={updatingWorkId === work.id}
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
              canUpdateStatus={canUpdateStatus}
              disabled={updatingWorkId === work.id}
              onSelectNextStatus={onSelectNextStatus}
              compact
            />
          </div>
        </div>

        {(onViewHistory ||
          (canEdit && onEditWork) ||
          (canDelete && onDeleteWork)) && (
          <div className="flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
            {onViewHistory && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onViewHistory(work)}
              >
                <History className="h-3.5 w-3.5" />
                <span>History</span>
              </Button>
            )}
            {canEdit && onEditWork && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEditWork(work)}
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
            )}
            {canDelete && onDeleteWork && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDeleteWork(work)}
                className="text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
