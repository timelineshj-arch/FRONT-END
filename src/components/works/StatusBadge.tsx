import React from "react";
import { WorkStatus } from "@/types/work";
import { WORK_STATUS_META } from "@/lib/work-utils";

interface StatusBadgeProps {
  status: WorkStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const meta = WORK_STATUS_META[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.badgeClass} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
