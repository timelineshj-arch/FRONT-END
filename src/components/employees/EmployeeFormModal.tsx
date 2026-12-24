"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { Employee } from "@/types/system";
import {
  EmployeeFormInput,
  employeeService,
} from "@/services/employee.service";
import { parseApiError, pickUnmappedErrors } from "@/services/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface EmployeeFormModalProps {
  open: boolean;
  companyId: string;
  editingEmployee?: Employee | null;
  onClose: () => void;
  onSaved: (employee: Employee) => void;
  onErrorToast?: (message: string) => void;
}

const KNOWN_EMPLOYEE_FIELDS = [
  "name",
  "email",
  "phone",
  "issueDate",
  "expiryDate",
  "labourCardNumber",
  "emiratesIdNumber",
] as const;

export function EmployeeFormModal({
  open,
  companyId,
  editingEmployee,
  onClose,
  onSaved,
  onErrorToast,
}: EmployeeFormModalProps) {
  if (!open) return null;
  return (
    <EmployeeFormModalContent
      companyId={companyId}
      editingEmployee={editingEmployee}
      onClose={onClose}
      onSaved={onSaved}
      onErrorToast={onErrorToast}
    />
  );
}

function EmployeeFormModalContent({
  companyId,
  editingEmployee,
  onClose,
  onSaved,
  onErrorToast,
}: Omit<EmployeeFormModalProps, "open">) {
  const isEdit = Boolean(editingEmployee);
  const [name, setName] = useState(editingEmployee?.name ?? "");
  const [email, setEmail] = useState(editingEmployee?.email ?? "");
  const [phone, setPhone] = useState(editingEmployee?.phone ?? "");
  const [issueDate, setIssueDate] = useState(editingEmployee?.issueDate ?? "");
  const [expiryDate, setExpiryDate] = useState(
    editingEmployee?.expiryDate ?? ""
  );
  const [labourCardNumber, setLabourCardNumber] = useState(
    editingEmployee?.labourCardNumber ?? ""
  );
  const [emiratesIdNumber, setEmiratesIdNumber] = useState(
    editingEmployee?.emiratesIdNumber ?? ""
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const localErrors: Record<string, string> = {};
    if (!name.trim()) {
      localErrors.name = "Employee name is required.";
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      localErrors.email = "Please enter a valid email address.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setGeneralError(null);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setGeneralError(null);
    try {
      const payload: EmployeeFormInput = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        issueDate: issueDate || null,
        expiryDate: expiryDate || null,
        labourCardNumber: labourCardNumber.trim(),
        emiratesIdNumber: emiratesIdNumber.trim(),
      };

      const saved = editingEmployee
        ? await employeeService.update(editingEmployee.id, payload)
        : await employeeService.createForCompany(companyId, payload);

      onSaved(saved);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to save employee.");
      setFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(
        parsed.fieldErrors,
        KNOWN_EMPLOYEE_FIELDS
      );
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        const msg = unmapped[0] ?? parsed.message;
        setGeneralError(msg);
        if (parsed.kind !== "validation" && onErrorToast) {
          onErrorToast(msg);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col rounded-md border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {isEdit ? "Edit Employee" : "Add Employee"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto space-y-4 p-5">
          {generalError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {generalError}
            </div>
          )}

          <Input
            label="Employee Name"
            required
            value={name}
            error={fieldErrors.name}
            onChange={(e) => {
              setName(e.target.value);
              clearFieldError("name");
            }}
            placeholder="Full name"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              value={email}
              error={fieldErrors.email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
            />
            <Input
              label="Phone"
              value={phone}
              error={fieldErrors.phone}
              onChange={(e) => {
                setPhone(e.target.value);
                clearFieldError("phone");
              }}
            />
            <Input
              label="Issue Date"
              type="date"
              value={issueDate}
              error={fieldErrors.issueDate}
              onChange={(e) => {
                setIssueDate(e.target.value);
                clearFieldError("issueDate");
              }}
            />
            <Input
              label="Expiry Date"
              type="date"
              value={expiryDate}
              error={fieldErrors.expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value);
                clearFieldError("expiryDate");
              }}
            />
            <Input
              label="Labour Card Number"
              value={labourCardNumber}
              error={fieldErrors.labourCardNumber}
              onChange={(e) => {
                setLabourCardNumber(e.target.value);
                clearFieldError("labourCardNumber");
              }}
            />
            <Input
              label="Emirates ID Number"
              value={emiratesIdNumber}
              error={fieldErrors.emiratesIdNumber}
              onChange={(e) => {
                setEmiratesIdNumber(e.target.value);
                clearFieldError("emiratesIdNumber");
              }}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Add Employee"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
