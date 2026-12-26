"use client";

import React from "react";
import Link from "next/link";
import { Edit2, Eye, Trash2 } from "lucide-react";
import { Work, WorkStatus } from "@/types/work";
import {
  formatCreatedDateTime,
  formatDisplayDate,
} from "@/lib/date-utils";
import { CompletionAction } from "@/components/works/CompletionAction";
import { StatusBadge } from "@/components/works/StatusBadge";
import { StatusUpdate } from "@/components/works/StatusUpdate";
import { Button } from "@/components/ui/Button";

interface WorkTableProps {
  works: Work[];
  canComplete?: boolean;
  canUpdateStatus?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  updatingWorkId?: string | null;
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  onEditWork?: (work: Work) => void;
  onDeleteWork?: (work: Work) => void;
}

export function WorkTable({
  works,
  canComplete = true,
  canUpdateStatus = true,
  canEdit = false,
  canDelete = false,
  updatingWorkId = null,
  onRequestComplete,
  onSelectNextStatus,
  onEditWork,
  onDeleteWork,
}: WorkTableProps) {
  return (
    <div className="hidden md:block overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th scope="col" className="px-4 py-3 w-[18%]">
                Company Name
              </th>
              <th scope="col" className="px-4 py-3 w-[27%]">
                Work Title
              </th>
              <th scope="col" className="px-4 py-3 whitespace-nowrap w-[13%]">
                To-do Date
              </th>
              <th scope="col" className="px-4 py-3 whitespace-nowrap w-[15%]">
                Completion
              </th>
              <th scope="col" className="px-4 py-3 whitespace-nowrap w-[13%]">
                Status
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right whitespace-nowrap w-[14%]"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {works.map((work) => (
              <tr
                key={work.id}
                className="transition-colors hover:bg-slate-50/70"
              >
                <td className="px-4 py-3.5 align-top font-medium text-slate-900">
                  <div>{work.companyName}</div>
                  {work.created_by && (
                    <div className="mt-0.5 text-[11px] font-normal text-slate-400 truncate max-w-[180px]">
                      By {work.created_by}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3.5 align-top text-slate-800">
                  <Link
                    href={`/works/${work.id}`}
                    className="block font-medium text-slate-900 hover:text-[#0284c7] line-clamp-2 leading-snug"
                    title={work.title || work.description}
                  >
                    {work.title ? (
                      work.title
                    ) : (
                      <span className="text-slate-600 font-normal">
                        {work.description}
                      </span>
                    )}
                  </Link>
                  {!work.title && (
                    <span className="mt-0.5 inline-block text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      Legacy record (no title)
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 align-top whitespace-nowrap">
                  <div className="font-medium text-slate-700">
                    {formatDisplayDate(work.todoDate)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {formatCreatedDateTime(
                      work.created_date || work.createdAt || ""
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5 align-top whitespace-nowrap">
                  <CompletionAction
                    work={work}
                    canComplete={canComplete}
                    disabled={updatingWorkId === work.id}
                    onRequestComplete={onRequestComplete}
                  />
                </td>
                <td className="px-4 py-3.5 align-top whitespace-nowrap">
                  <StatusBadge status={work.status} />
                </td>
                <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                  <div className="flex flex-col items-end gap-1.5">
                    <StatusUpdate
                      work={work}
                      canUpdateStatus={canUpdateStatus}
                      disabled={updatingWorkId === work.id}
                      onSelectNextStatus={onSelectNextStatus}
                    />
                    <div className="inline-flex items-center gap-1">
                      <Link href={`/works/${work.id}`}>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="View Work Details & History"
                          className="h-6 px-1.5 text-[11px] text-[#0284c7] hover:bg-sky-50"
                        >
                          <Eye className="h-3 w-3" />
                          <span>View Work</span>
                        </Button>
                      </Link>
                      {canEdit && onEditWork && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEditWork(work)}
                          title="Edit Work"
                          className="h-6 px-1.5"
                        >
                          <Edit2 className="h-3 w-3" />
                        </Button>
                      )}
                      {canDelete && onDeleteWork && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeleteWork(work)}
                          title="Delete Work"
                          className="h-6 px-1.5 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
