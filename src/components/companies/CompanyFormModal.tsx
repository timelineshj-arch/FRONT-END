"use client";

import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Company } from "@/types/system";
import { CompanyFormInput, companyService } from "@/services/company.service";
import { parseApiError, pickUnmappedErrors } from "@/services/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface CompanyFormModalProps {
  open: boolean;
  editingCompany?: Company | null;
  canManageOwners?: boolean;
  canManageAdditional?: boolean;
  onClose: () => void;
  onSaved: (company: Company) => void;
  onErrorToast?: (message: string) => void;
}

const KNOWN_COMPANY_FIELDS = [
  "name",
  "companyName",
  "email",
  "phone",
  "alternativePhone",
  "issueDate",
  "expiryDate",
  "tradeLicenceDate",
  "eChannelDate",
  "establishmentCardDate",
  "tenancyDate",
] as const;

export function CompanyFormModal({
  open,
  editingCompany,
  canManageOwners = true,
  canManageAdditional = true,
  onClose,
  onSaved,
  onErrorToast,
}: CompanyFormModalProps) {
  if (!open) return null;
  return (
    <CompanyFormModalContent
      editingCompany={editingCompany}
      canManageOwners={canManageOwners}
      canManageAdditional={canManageAdditional}
      onClose={onClose}
      onSaved={onSaved}
      onErrorToast={onErrorToast}
    />
  );
}

function CompanyFormModalContent({
  editingCompany,
  canManageOwners,
  canManageAdditional,
  onClose,
  onSaved,
  onErrorToast,
}: Omit<CompanyFormModalProps, "open">) {
  const isEdit = Boolean(editingCompany);

  const [name, setName] = useState(editingCompany?.name ?? "");
  const [email, setEmail] = useState(editingCompany?.email ?? "");
  const [phone, setPhone] = useState(editingCompany?.phone ?? "");
  const [alternativePhone, setAlternativePhone] = useState(
    editingCompany?.alternativePhone ?? ""
  );
  const [issueDate, setIssueDate] = useState(editingCompany?.issueDate ?? "");
  const [expiryDate, setExpiryDate] = useState(
    editingCompany?.expiryDate ?? ""
  );
  const [tradeLicenceDate, setTradeLicenceDate] = useState(
    editingCompany?.tradeLicenceDate ?? ""
  );
  const [eChannelDate, setEChannelDate] = useState(
    editingCompany?.eChannelDate ?? ""
  );
  const [establishmentCardDate, setEstablishmentCardDate] = useState(
    editingCompany?.establishmentCardDate ?? ""
  );
  const [tenancyDate, setTenancyDate] = useState(
    editingCompany?.tenancyDate ?? ""
  );

  const [owners, setOwners] = useState<
    Array<{ name: string; phone: string; email: string; emiratesId: string }>
  >([]);
  const [additionalFields, setAdditionalFields] = useState<
    Array<{ fieldName: string; fieldValue: string }>
  >([]);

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
      localErrors.name = "Company name is required.";
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      localErrors.email = "Please enter a valid email address.";
    }

    if (!isEdit) {
      owners.forEach((owner, idx) => {
        const hasAny =
          owner.name.trim() ||
          owner.phone.trim() ||
          owner.email.trim() ||
          owner.emiratesId.trim();
        if (hasAny && !owner.name.trim()) {
          localErrors[`owners.${idx}.name`] = "Owner name is required.";
        }
        if (
          owner.email.trim() &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner.email.trim())
        ) {
          localErrors[`owners.${idx}.email`] =
            "Please enter a valid email address.";
        }
      });

      additionalFields.forEach((field, idx) => {
        const hasAny = field.fieldName.trim() || field.fieldValue.trim();
        if (hasAny && !field.fieldName.trim()) {
          localErrors[`additionalFields.${idx}.fieldName`] =
            "Field name is required.";
        }
        if (hasAny && !field.fieldValue.trim()) {
          localErrors[`additionalFields.${idx}.fieldValue`] =
            "Field value is required.";
        }
      });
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
      const payload: CompanyFormInput = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        alternativePhone: alternativePhone.trim(),
        issueDate: issueDate || null,
        expiryDate: expiryDate || null,
        tradeLicenceDate: tradeLicenceDate || null,
        eChannelDate: eChannelDate || null,
        establishmentCardDate: establishmentCardDate || null,
        tenancyDate: tenancyDate || null,
      };

      if (!isEdit) {
        const validOwners = owners.filter((o) => o.name.trim().length > 0);
        if (validOwners.length > 0) {
          payload.owners = validOwners;
        }
        const validFields = additionalFields.filter(
          (f) => f.fieldName.trim().length > 0 && f.fieldValue.trim().length > 0
        );
        if (validFields.length > 0) {
          payload.additionalFields = validFields;
        }
      }

      const saved = editingCompany
        ? await companyService.update(editingCompany.id, payload)
        : await companyService.create(payload);

      onSaved(saved);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to save company.");
      const mapped = { ...parsed.fieldErrors };
      if (mapped.companyName && !mapped.name) {
        mapped.name = mapped.companyName;
      }
      setFieldErrors(mapped);

      const dynamicKeys = [
        ...KNOWN_COMPANY_FIELDS,
        ...Object.keys(mapped).filter(
          (k) =>
            k.startsWith("owners.") || k.startsWith("additionalFields.")
        ),
      ];
      const unmapped = pickUnmappedErrors(mapped, dynamicKeys);
      if (unmapped.length > 0 || Object.keys(mapped).length === 0) {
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
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col rounded-md border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {isEdit ? "Edit Company" : "Add New Company"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto space-y-5 p-5">
          {generalError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {generalError}
            </div>
          )}

          {/* Basic Details */}
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Basic Details
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Company Name"
                required
                value={name}
                error={fieldErrors.name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearFieldError("name");
                }}
                placeholder="e.g. Horizon General Trading LLC"
              />
              <Input
                label="Company Email"
                type="email"
                value={email}
                error={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
                placeholder="info@company.ae"
              />
              <Input
                label="Phone"
                value={phone}
                error={fieldErrors.phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearFieldError("phone");
                }}
                placeholder="+971 50 000 0000"
              />
              <Input
                label="Alternative Phone"
                value={alternativePhone}
                error={fieldErrors.alternativePhone}
                onChange={(e) => {
                  setAlternativePhone(e.target.value);
                  clearFieldError("alternativePhone");
                }}
                placeholder="+971 4 000 0000"
              />
            </div>
          </div>

          {/* Document Dates */}
          <div className="border-t border-slate-200 pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company Documents &amp; Dates
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                label="Trade Licence Date"
                type="date"
                value={tradeLicenceDate}
                error={fieldErrors.tradeLicenceDate}
                onChange={(e) => {
                  setTradeLicenceDate(e.target.value);
                  clearFieldError("tradeLicenceDate");
                }}
              />
              <Input
                label="E-Channel Date"
                type="date"
                value={eChannelDate}
                error={fieldErrors.eChannelDate}
                onChange={(e) => {
                  setEChannelDate(e.target.value);
                  clearFieldError("eChannelDate");
                }}
              />
              <Input
                label="Establishment Card Date"
                type="date"
                value={establishmentCardDate}
                error={fieldErrors.establishmentCardDate}
                onChange={(e) => {
                  setEstablishmentCardDate(e.target.value);
                  clearFieldError("establishmentCardDate");
                }}
              />
              <Input
                label="Tenancy Date"
                type="date"
                value={tenancyDate}
                error={fieldErrors.tenancyDate}
                onChange={(e) => {
                  setTenancyDate(e.target.value);
                  clearFieldError("tenancyDate");
                }}
              />
            </div>
          </div>

          {/* Dynamic Owners (on creation) */}
          {!isEdit && canManageOwners && (
            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Company Owners
                </h3>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setOwners((prev) => [
                      ...prev,
                      { name: "", phone: "", email: "", emiratesId: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Owner</span>
                </Button>
              </div>
              {owners.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No owners added yet. You can add owners now or later from the
                  Company Dashboard.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {owners.map((owner, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4"
                    >
                      <div>
                        <input
                          type="text"
                          placeholder="Owner Name *"
                          value={owner.name}
                          onChange={(e) => {
                            const next = [...owners];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setOwners(next);
                            clearFieldError(`owners.${idx}.name`);
                          }}
                          className={`w-full rounded border bg-white px-2.5 py-1.5 text-xs ${
                            fieldErrors[`owners.${idx}.name`]
                              ? "border-rose-500"
                              : "border-slate-300"
                          }`}
                        />
                        {fieldErrors[`owners.${idx}.name`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`owners.${idx}.name`]}
                          </p>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="Phone"
                        value={owner.phone}
                        onChange={(e) => {
                          const next = [...owners];
                          next[idx] = { ...next[idx], phone: e.target.value };
                          setOwners(next);
                        }}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs self-start"
                      />
                      <div>
                        <input
                          type="email"
                          placeholder="Email"
                          value={owner.email}
                          onChange={(e) => {
                            const next = [...owners];
                            next[idx] = { ...next[idx], email: e.target.value };
                            setOwners(next);
                            clearFieldError(`owners.${idx}.email`);
                          }}
                          className={`w-full rounded border bg-white px-2.5 py-1.5 text-xs ${
                            fieldErrors[`owners.${idx}.email`]
                              ? "border-rose-500"
                              : "border-slate-300"
                          }`}
                        />
                        {fieldErrors[`owners.${idx}.email`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`owners.${idx}.email`]}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-1.5 self-start">
                        <input
                          type="text"
                          placeholder="Emirates ID"
                          value={owner.emiratesId}
                          onChange={(e) => {
                            const next = [...owners];
                            next[idx] = {
                              ...next[idx],
                              emiratesId: e.target.value,
                            };
                            setOwners(next);
                          }}
                          className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOwners((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dynamic Additional Fields (on creation) */}
          {!isEdit && canManageAdditional && (
            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Additional Information
                </h3>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setAdditionalFields((prev) => [
                      ...prev,
                      { fieldName: "", fieldValue: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Custom Field</span>
                </Button>
              </div>
              {additionalFields.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Add custom key-value details such as Challan Pass or Company
                  Code.
                </p>
              ) : (
                <div className="space-y-2">
                  {additionalFields.map((field, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2 rounded border border-slate-200 bg-slate-50 p-2.5 sm:flex-row sm:items-start"
                    >
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder="Field Name (e.g. Company Code)"
                          value={field.fieldName}
                          onChange={(e) => {
                            const next = [...additionalFields];
                            next[idx] = {
                              ...next[idx],
                              fieldName: e.target.value,
                            };
                            setAdditionalFields(next);
                            clearFieldError(`additionalFields.${idx}.fieldName`);
                          }}
                          className={`w-full rounded border bg-white px-2.5 py-1.5 text-xs ${
                            fieldErrors[`additionalFields.${idx}.fieldName`]
                              ? "border-rose-500"
                              : "border-slate-300"
                          }`}
                        />
                        {fieldErrors[`additionalFields.${idx}.fieldName`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`additionalFields.${idx}.fieldName`]}
                          </p>
                        )}
                      </div>
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder="Field Value"
                          value={field.fieldValue}
                          onChange={(e) => {
                            const next = [...additionalFields];
                            next[idx] = {
                              ...next[idx],
                              fieldValue: e.target.value,
                            };
                            setAdditionalFields(next);
                            clearFieldError(
                              `additionalFields.${idx}.fieldValue`
                            );
                          }}
                          className={`w-full rounded border bg-white px-2.5 py-1.5 text-xs ${
                            fieldErrors[`additionalFields.${idx}.fieldValue`]
                              ? "border-rose-500"
                              : "border-slate-300"
                          }`}
                        />
                        {fieldErrors[`additionalFields.${idx}.fieldValue`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`additionalFields.${idx}.fieldValue`]}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAdditionalFields((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer self-end sm:self-auto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Create Company"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
