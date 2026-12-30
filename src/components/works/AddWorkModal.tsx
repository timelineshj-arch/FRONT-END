"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Building2, ChevronDown, Plus, Search, User, X } from "lucide-react";
import { CreateWorkInput, ValidationErrors, Work } from "@/types/work";
import { CompanyOption } from "@/types/system";
import { validateCreateWorkInput } from "@/lib/work-utils";
import { getTodayLocalDate } from "@/lib/date-utils";
import { parseApiError, pickUnmappedErrors } from "@/services/api";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/works/StatusBadge";
import { CompletionBadge } from "@/components/works/CompletionBadge";

interface AddWorkModalProps {
  open: boolean;
  companies: CompanyOption[];
  canCreateCompany: boolean;
  defaultTodoDate: string;
  editingWork?: Work | null;
  onClose: () => void;
  onSaveWork: (input: CreateWorkInput, workId?: string) => Promise<void>;
}

export function AddWorkModal({
  open,
  companies,
  canCreateCompany,
  defaultTodoDate,
  editingWork,
  onClose,
  onSaveWork,
}: AddWorkModalProps) {
  if (!open) {
    return null;
  }

  return (
    <AddWorkModalContent
      companies={companies}
      canCreateCompany={canCreateCompany}
      defaultTodoDate={defaultTodoDate}
      editingWork={editingWork}
      onClose={onClose}
      onSaveWork={onSaveWork}
    />
  );
}

function AddWorkModalContent({
  companies,
  canCreateCompany,
  defaultTodoDate,
  editingWork,
  onClose,
  onSaveWork,
}: Omit<AddWorkModalProps, "open">) {
  const isEdit = Boolean(editingWork);
  const initialIsOther = Boolean(editingWork && !editingWork.companyId);
  const [companyId, setCompanyId] = useState(editingWork?.companyId ?? "");
  const [isOther, setIsOther] = useState(initialIsOther);
  const [customCompanyName, setCustomCompanyName] = useState(
    initialIsOther
      ? (editingWork?.customCompanyName ?? editingWork?.companyName ?? "")
      : ""
  );
  const [companySearch, setCompanySearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [title, setTitle] = useState(editingWork?.title ?? "");
  const [description, setDescription] = useState(
    editingWork?.description ?? ""
  );
  const [todoDate, setTodoDate] = useState(
    () => editingWork?.todoDate || defaultTodoDate || getTodayLocalDate()
  );
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLockRef = useRef(false);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (dropdownOpen) {
          setDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dropdownOpen, onClose]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [dropdownOpen]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === companyId) ?? null,
    [companies, companyId]
  );

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) => c.name.toLowerCase().includes(q));
  }, [companies, companySearch]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    const input: CreateWorkInput = {
      companyId: isOther ? null : companyId,
      customCompanyName: isOther ? customCompanyName.trim() : null,
      title,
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
    setSubmitError(null);
    try {
      await onSaveWork(input, editingWork?.id);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to save work.");
      const mappedErrors: ValidationErrors = {};
      if (parsed.fieldErrors.companyId) {
        mappedErrors.companyId = parsed.fieldErrors.companyId;
      }
      if (parsed.fieldErrors.customCompanyName) {
        mappedErrors.customCompanyName = parsed.fieldErrors.customCompanyName;
      }
      if (parsed.fieldErrors.title) {
        mappedErrors.title = parsed.fieldErrors.title;
      }
      if (parsed.fieldErrors.description) {
        mappedErrors.description = parsed.fieldErrors.description;
      }
      if (parsed.fieldErrors.todoDate) {
        mappedErrors.todoDate = parsed.fieldErrors.todoDate;
      }
      setErrors(mappedErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "companyId",
        "customCompanyName",
        "title",
        "description",
        "todoDate",
      ]);
      if (
        unmapped.length > 0 ||
        Object.keys(mappedErrors).length === 0
      ) {
        setSubmitError(unmapped[0] ?? parsed.message);
      }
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
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="add-work-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {isEdit ? "Edit Work" : "Add New Work"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a registered company or choose Other, and assign a target
              to-do date.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            aria-label="Close Work dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto p-5">
          <div className="space-y-4">
            {submitError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {submitError}
              </div>
            )}

            {/* 1. Searchable Registered Company Selector */}
            <div ref={dropdownContainerRef} className="relative">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Company Name
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </label>

              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                className={`flex w-full items-center justify-between rounded-md border bg-white px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                  errors.companyId
                    ? "border-rose-500"
                    : "border-slate-300 hover:border-slate-400"
                }`}
                aria-expanded={dropdownOpen}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {isOther ? (
                    <User className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span
                    className={`truncate ${
                      isOther || selectedCompany
                        ? "text-slate-900"
                        : "text-slate-400"
                    }`}
                  >
                    {isOther
                      ? "Other"
                      : selectedCompany
                        ? selectedCompany.name
                        : "Select a company or Other..."}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              {dropdownOpen && (
                <div className="absolute z-20 mt-1 w-full rounded-md border border-slate-200 bg-white shadow-lg">
                  <div className="border-b border-slate-200 p-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        autoFocus
                        value={companySearch}
                        onChange={(e) => setCompanySearch(e.target.value)}
                        placeholder="Search registered companies..."
                        className="block w-full rounded border border-slate-300 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-900 focus:bg-white focus:outline-2 focus:outline-[#0284c7]"
                      />
                    </div>
                  </div>

                  {filteredCompanies.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-600 space-y-2">
                      <p>
                        No matching registered company found. Add it in Company
                        Management or select Other below.
                      </p>
                      {canCreateCompany && (
                        <Link href="/companies" onClick={onClose}>
                          <Button variant="secondary" size="sm">
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add Company</span>
                          </Button>
                        </Link>
                      )}
                    </div>
                  ) : (
                    <ul className="max-h-48 overflow-y-auto py-1">
                      {filteredCompanies.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setIsOther(false);
                              setCompanyId(c.id);
                              setDropdownOpen(false);
                              setCompanySearch("");
                              if (errors.companyId || errors.customCompanyName) {
                                setErrors((prev) => ({
                                  ...prev,
                                  companyId: undefined,
                                  customCompanyName: undefined,
                                }));
                              }
                            }}
                            className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm cursor-pointer ${
                              !isOther && c.id === companyId
                                ? "bg-slate-100 font-medium text-[#0f2440]"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{c.name}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="border-t border-slate-200 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsOther(true);
                        setCompanyId("");
                        setDropdownOpen(false);
                        setCompanySearch("");
                        if (errors.companyId) {
                          setErrors((prev) => ({
                            ...prev,
                            companyId: undefined,
                          }));
                        }
                      }}
                      className={`flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm cursor-pointer ${
                        isOther
                          ? "bg-slate-100 font-medium text-[#0f2440]"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>Other</span>
                      <span className="truncate text-xs text-slate-400">
                        (Unregistered company or individual)
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {errors.companyId && (
                <p className="mt-1 text-xs text-rose-600">{errors.companyId}</p>
              )}
            </div>

            {isOther && (
              <div>
                <label
                  htmlFor="work-custom-company-name"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Company or Individual Name
                  <span className="ml-0.5 text-rose-600" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="work-custom-company-name"
                  type="text"
                  maxLength={250}
                  value={customCompanyName}
                  onChange={(e) => {
                    setCustomCompanyName(e.target.value);
                    if (errors.customCompanyName) {
                      setErrors((prev) => ({
                        ...prev,
                        customCompanyName: undefined,
                      }));
                    }
                  }}
                  placeholder="Enter company name or individual's name..."
                  aria-invalid={Boolean(errors.customCompanyName)}
                  className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                    errors.customCompanyName
                      ? "border-rose-500 focus:outline-rose-500"
                      : "border-slate-300 hover:border-slate-400"
                  }`}
                />
                {errors.customCompanyName && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.customCompanyName}
                  </p>
                )}
              </div>
            )}

            {/* 2. Work Title */}
            <div>
              <label
                htmlFor="work-title"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Work Title
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="work-title"
                type="text"
                maxLength={250}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) {
                    setErrors((prev) => ({ ...prev, title: undefined }));
                  }
                }}
                placeholder="e.g. Trade Licence Renewal Submission"
                aria-invalid={Boolean(errors.title)}
                className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                  errors.title
                    ? "border-rose-500 focus:outline-rose-500"
                    : "border-slate-300 hover:border-slate-400"
                }`}
              />
              {errors.title && (
                <p className="mt-1 text-xs text-rose-600">{errors.title}</p>
              )}
            </div>

            {/* 3. Work Description */}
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

            {/* 3. To-do Date & 4. Initial State */}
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

              {!isEdit && (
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
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Add Work"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
