"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";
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
  disabled?: boolean;
  onSelectNextStatus: (work: Work, nextStatus: WorkStatus) => void;
  compact?: boolean;
}

export function StatusUpdate({
  work,
  canUpdateStatus = true,
  disabled = false,
  onSelectNextStatus,
  compact = false,
}: StatusUpdateProps) {
  const completed = isWorkComplete(work);
  const terminal = isTerminalStatus(work.status);
  const allowedNext = getAllowedNextStatuses(
    work.status,
    work.completionStatus
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const close = () => setMenuOpen(false);
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menuOpen]);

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

  const handleToggleMenu = () => {
    if (disabled) return;
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const estimatedMenuHeight = allowedNext.length * 38 + 12;
      const openUpward =
        window.innerHeight - rect.bottom < estimatedMenuHeight &&
        rect.top > estimatedMenuHeight;
      setMenuCoords({
        top: openUpward ? rect.top - estimatedMenuHeight - 4 : rect.bottom + 4,
        left: Math.max(8, rect.right - Math.max(rect.width, 180)),
        width: Math.max(rect.width, 180),
      });
    }
    setMenuOpen(true);
  };

  return (
    <div className="relative inline-block w-full sm:w-auto">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Update status for ${work.companyName}`}
        onClick={handleToggleMenu}
        className={`flex items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#0f2440] focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] cursor-pointer disabled:pointer-events-none disabled:opacity-50 ${
          compact ? "h-9 w-full" : "h-8 min-w-[162px]"
        }`}
      >
        <span className="truncate">
          {disabled ? "Updating..." : "Update status..."}
        </span>
        {disabled ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-500" />
        ) : (
          <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        )}
      </button>

      {menuOpen &&
        menuCoords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Choose status for ${work.companyName}`}
            style={{
              position: "fixed",
              top: menuCoords.top,
              left: menuCoords.left,
              width: menuCoords.width,
            }}
            className="z-50 rounded-md border border-slate-200 bg-white p-1 shadow-lg"
          >
            {allowedNext.map((statusOption) => {
              const meta = WORK_STATUS_META[statusOption];
              return (
                <button
                  key={statusOption}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSelectNextStatus(work, statusOption);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
