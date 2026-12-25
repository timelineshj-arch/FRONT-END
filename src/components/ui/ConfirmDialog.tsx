"use client";

import React, { useEffect } from "react";
import { Loader2 } from "lucide-react";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CloseIcon,
} from "@/components/ui/Icons";
import { Button, ButtonVariant } from "@/components/ui/Button";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: React.ReactNode;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonVariant;
  tone?: "warning" | "danger" | "confirm";
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel = "Confirm",
  loadingLabel = "Processing...",
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  tone,
  loading = false,
  error = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) {
    return null;
  }

  const effectiveTone =
    tone ?? (confirmVariant === "danger" ? "danger" : "warning");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!loading) onCancel();
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border ${
                effectiveTone === "danger"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : effectiveTone === "confirm"
                    ? "border-sky-200 bg-sky-50 text-[#0f2440]"
                    : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              {effectiveTone === "confirm" ? (
                <CheckCircleIcon className="h-4 w-4" />
              ) : (
                <AlertTriangleIcon className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="confirm-dialog-title"
                className="text-base font-semibold text-slate-900"
              >
                {title}
              </h2>
              <p
                id="confirm-dialog-description"
                className="mt-1.5 text-sm leading-relaxed text-slate-600"
              >
                {description}
              </p>
              {details && (
                <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  {details}
                </div>
              )}
              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {error}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer disabled:pointer-events-none disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" disabled={loading} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            disabled={loading}
            onClick={onConfirm}
            autoFocus
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{loading ? loadingLabel : confirmLabel}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
