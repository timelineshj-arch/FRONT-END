"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CreateWorkInput, ValidationErrors } from "@/types/work";
import { validateCreateWorkInput } from "@/lib/work-utils";
import { getTodayLocalDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { BuildingIcon, CloseIcon } from "@/components/ui/Icons";
import { StatusBadge } from "@/components/works/StatusBadge";
import { CompletionBadge } from "@/components/works/CompletionBadge";

interface AddWorkModalProps {
  open: boolean;
  existingCompanies: string[];
  defaultTodoDate: string;
  onClose: () => void;
  onCreateWork: (input: CreateWorkInput) => void;
}

export function AddWorkModal({
  open,
  existingCompanies,
  defaultTodoDate,
  onClose,
  onCreateWork,
}: AddWorkModalProps) {
  if (!open) {
    return null;
  }

  return (
    <AddWorkModalContent
      existingCompanies={existingCompanies}
      defaultTodoDate={defaultTodoDate}
      onClose={onClose}
      onCreateWork={onCreateWork}
    />
  );
}

interface AddWorkModalContentProps {
  existingCompanies: string[];
  defaultTodoDate: string;
  onClose: () => void;
  onCreateWork: (input: CreateWorkInput) => void;
}

function AddWorkModalContent({
  existingCompanies,
  defaultTodoDate,
  onClose,
  onCreateWork,
}: AddWorkModalContentProps) {
  const [companyName, setCompanyName] = useState("");
  const [description, setDescription] = useState("");
  const [todoDate, setTodoDate] = useState(
    () => defaultTodoDate || getTodayLocalDate()
  );
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLockRef = useRef(false);
  const companyInputRef = useRef<HTMLInputElement>(null);
  const comboboxContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      companyInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (showSuggestions) {
          setShowSuggestions(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSuggestions, onClose]);

  useEffect(() => {
    if (!showSuggestions) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        comboboxContainerRef.current &&
        !comboboxContainerRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSuggestions]);

  const filteredSuggestions = useMemo(() => {
    const query = companyName.trim().toLowerCase();
    if (!query) {
      return existingCompanies;
    }
    return existingCompanies.filter((company) =>
      company.toLowerCase().includes(query)
    );
  }, [companyName, existingCompanies]);

  const selectCompanySuggestion = (company: string) => {
    setCompanyName(company);
    setShowSuggestions(false);
    setHighlightedIndex(-1);
    if (errors.companyName) {
      setErrors((prev) => ({ ...prev, companyName: undefined }));
    }
  };

  const handleCompanyKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (!showSuggestions || filteredSuggestions.length === 0) {
      if (event.key === "ArrowDown" && existingCompanies.length > 0) {
        setShowSuggestions(true);
        setHighlightedIndex(0);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev < filteredSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredSuggestions.length - 1
      );
    } else if (event.key === "Enter" && highlightedIndex >= 0) {
      event.preventDefault();
      const chosen = filteredSuggestions[highlightedIndex];
      if (chosen) {
        selectCompanySuggestion(chosen);
      }
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (submitLockRef.current || isSubmitting) {
      return;
    }

    const input: CreateWorkInput = {
      companyName,
      description,
      todoDate,
    };

    const validationErrors = validateCreateWorkInput(input);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      onCreateWork(input);
      onClose();
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-work-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col rounded-md border border-slate-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="add-work-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Add New Work
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Record a company task and assign a target to-do date.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            aria-label="Close Add Work dialog"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto p-5">
          <div className="space-y-4">
            {/* 1. Company Name with suggestions */}
            <div ref={comboboxContainerRef} className="relative">
              <label
                htmlFor="work-company-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Company Name
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <BuildingIcon className="h-4 w-4" />
                </div>
                <input
                  ref={companyInputRef}
                  id="work-company-name"
                  type="text"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    setShowSuggestions(true);
                    setHighlightedIndex(-1);
                    if (errors.companyName) {
                      setErrors((prev) => ({
                        ...prev,
                        companyName: undefined,
                      }));
                    }
                  }}
                  onFocus={() => {
                    if (existingCompanies.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                  onKeyDown={handleCompanyKeyDown}
                  placeholder="Enter or select company name"
                  autoComplete="off"
                  role="combobox"
                  aria-expanded={
                    showSuggestions && filteredSuggestions.length > 0
                  }
                  aria-autocomplete="list"
                  aria-controls="company-suggestions-listbox"
                  aria-invalid={Boolean(errors.companyName)}
                  className={`block w-full rounded-md border bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                    errors.companyName
                      ? "border-rose-500 focus:outline-rose-500"
                      : "border-slate-300 hover:border-slate-400"
                  }`}
                />
              </div>

              {showSuggestions && filteredSuggestions.length > 0 && (
                <ul
                  id="company-suggestions-listbox"
                  role="listbox"
                  className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
                >
                  <li className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Previously Entered Companies
                  </li>
                  {filteredSuggestions.map((company, index) => (
                    <li
                      key={company}
                      role="option"
                      aria-selected={highlightedIndex === index}
                    >
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectCompanySuggestion(company);
                        }}
                        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm cursor-pointer ${
                          highlightedIndex === index
                            ? "bg-slate-100 text-[#0f2440] font-medium"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <BuildingIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{company}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {errors.companyName ? (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.companyName}
                </p>
              ) : existingCompanies.length > 0 ? (
                <p className="mt-1 text-xs text-slate-500">
                  Type a new company name or select from previously entered
                  companies.
                </p>
              ) : null}
            </div>

            {/* 2. Work Description */}
            <div>
              <label
                htmlFor="work-description"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Work Description
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </label>
              <textarea
                id="work-description"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) {
                    setErrors((prev) => ({ ...prev, description: undefined }));
                  }
                }}
                placeholder="Describe the task, license renewal, visa processing, or service required..."
                aria-invalid={Boolean(errors.description)}
                className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                  errors.description
                    ? "border-rose-500 focus:outline-rose-500"
                    : "border-slate-300 hover:border-slate-400"
                }`}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.description}
                </p>
              )}
            </div>

            {/* 3. To-do Date & 4. Initial Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="work-todo-date"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  To-do Date
                  <span className="ml-0.5 text-rose-600" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="work-todo-date"
                  type="date"
                  value={todoDate}
                  onChange={(e) => {
                    setTodoDate(e.target.value);
                    if (errors.todoDate) {
                      setErrors((prev) => ({ ...prev, todoDate: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.todoDate)}
                  className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                    errors.todoDate
                      ? "border-rose-500 focus:outline-rose-500"
                      : "border-slate-300 hover:border-slate-400"
                  }`}
                />
                {errors.todoDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.todoDate}
                  </p>
                )}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Initial State
                </span>
                <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <CompletionBadge completionStatus="pending" />
                  <StatusBadge status="under_process" />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Starts as Pending and Under Process automatically.
                </p>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? "Adding..." : "Add Work"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
