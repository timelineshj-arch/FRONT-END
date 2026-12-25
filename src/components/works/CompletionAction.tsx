"use client";

import React from "react";
import { Work } from "@/types/work";
import { CompletionBadge } from "@/components/works/CompletionBadge";
import { Button } from "@/components/ui/Button";
import { CheckCircleIcon } from "@/components/ui/Icons";

interface CompletionActionProps {
  work: Work;
  canComplete?: boolean;
  disabled?: boolean;
  onRequestComplete: (work: Work) => void;
  compact?: boolean;
}

export function CompletionAction({
  work,
  canComplete = true,
  disabled = false,
  onRequestComplete,
  compact = false,
}: CompletionActionProps) {
  if (work.completionStatus === "complete") {
    return <CompletionBadge completionStatus="complete" />;
  }

  return (
    <div
      className={`flex items-center gap-2 ${
        compact ? "justify-between w-full" : "flex-wrap"
      }`}
    >
      <CompletionBadge completionStatus="pending" />
      {canComplete && (
        <Button
          variant="primary"
          size="sm"
          disabled={disabled}
          onClick={() => onRequestComplete(work)}
          aria-label={`Mark ${work.companyName} work as complete`}
          className="h-7 px-2.5 text-xs"
        >
          <CheckCircleIcon className="h-3.5 w-3.5" />
          <span>{disabled ? "Processing..." : "Complete"}</span>
        </Button>
      )}
    </div>
  );
}
