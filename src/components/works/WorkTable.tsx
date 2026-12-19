"use client";

import React from "react";
import { Work, WorkStatus } from "@/types/work";
import {
  formatCreatedDateTime,
  formatDisplayDate,
} from "@/lib/date-utils";
import { CompletionAction } from "@/components/works/CompletionAction";
import { StatusBadge } from "@/components/works/StatusBadge";
import { StatusUpdate } from "@/components/works/StatusUpdate";

interface WorkTableProps {
  works: Work[];
  onRequestComplete: (work: Work) => void;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
}

export function WorkTable({
  works,
  onRequestComplete,
  onSelectNextStatus,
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
              <th scope="col" className="px-4 py-3 w-[28%]">
                Work Description
              </th>
              <th scope="col" className="px-4 py-3 whitespace-nowrap w-[13%]">
                To-do Date
              </th>
              <th scope="col" className="px-4 py-3 whitespace-nowrap w-[16%]">
                Completion
              </th>
              <th scope="col" className="px-4 py-3 whitespace-nowrap w-[13%]">
                Status
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-right whitespace-nowrap w-[12%]"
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
                  {work.companyName}
                </td>
                <td className="px-4 py-3.5 align-top text-slate-700">
                  <p className="whitespace-pre-line leading-relaxed">
                    {work.description}
                  </p>
                </td>
                <td className="px-4 py-3.5 align-top whitespace-nowrap">
                  <div className="font-medium text-slate-700">
                    {formatDisplayDate(work.todoDate)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {formatCreatedDateTime(work.createdAt)}
                  </div>
                </td>
                <td className="px-4 py-3.5 align-top whitespace-nowrap">
                  <CompletionAction
                    work={work}
                    onRequestComplete={onRequestComplete}
                  />
                </td>
                <td className="px-4 py-3.5 align-top whitespace-nowrap">
                  <StatusBadge status={work.status} />
                </td>
                <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                  <StatusUpdate
                    work={work}
                    onSelectNextStatus={onSelectNextStatus}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
