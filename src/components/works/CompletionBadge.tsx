import React from "react";
import { CompletionStatus } from "@/types/work";
import { COMPLETION_STATUS_META } from "@/lib/work-utils";

interface CompletionBadgeProps {
  completionStatus: CompletionStatus;
  className?: string;
}

export function CompletionBadge({
  completionStatus,
  className = "",
}: CompletionBadgeProps) {
  const meta = COMPLETION_STATUS_META[completionStatus];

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
