"use client";

import React from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded bg-slate-200/80 ${className}`}
      aria-hidden="true"
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div
      className="rounded-md border border-slate-200 bg-white p-4 shadow-xs"
      aria-hidden="true"
    >
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-2.5 h-7 w-14" />
    </div>
  );
}

export interface TableSkeletonColumn {
  header: string;
  widthClass?: string;
  align?: "left" | "right";
  twoLine?: boolean;
  pill?: boolean;
  secondPill?: boolean;
  actionsCount?: number;
}

export function TableSkeleton({
  columns,
  rows = 6,
  compactHeader = false,
}: {
  columns: TableSkeletonColumn[];
  rows?: number;
  compactHeader?: boolean;
}) {
  return (
    <div className="overflow-x-auto" aria-busy="true" aria-label="Loading data">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {columns.map((col) => (
              <th
                key={col.header}
                className={`px-4 ${compactHeader ? "py-2.5" : "py-3"} whitespace-nowrap ${
                  col.align === "right" ? "text-right" : ""
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {columns.map((col) => (
                <td
                  key={col.header}
                  className={`px-4 py-3 ${
                    col.align === "right" ? "text-right" : ""
                  }`}
                >
                  {col.actionsCount ? (
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {Array.from({ length: col.actionsCount }).map((__, i) => (
                        <Skeleton key={i} className="h-7 w-7 rounded-md" />
                      ))}
                    </div>
                  ) : col.pill ? (
                    <div className="flex items-center gap-2">
                      <Skeleton
                        className={`h-5 rounded ${col.widthClass ?? "w-20"}`}
                      />
                      {col.secondPill && <Skeleton className="h-5 w-16 rounded" />}
                    </div>
                  ) : col.twoLine ? (
                    <div className="space-y-1.5">
                      <Skeleton className={`h-3.5 ${col.widthClass ?? "w-36"}`} />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  ) : (
                    <Skeleton className={`h-4 ${col.widthClass ?? "w-28"}`} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
