"use client";

import React, { useRef, useState } from "react";
import { Eye, EyeOff, Plus, Trash2, Upload, X } from "lucide-react";
import { Company } from "@/types/system";
import { CompanyFormInput, companyService } from "@/services/company.service";
import { documentService } from "@/services/document.service";
import { parseApiError, pickUnmappedErrors } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const ALLOWED_OWNER_DOC_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "pdf",
  "doc",
  "docx",
]);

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
  const { can } = useAuth();
  const canUploadDocs = can("documents.upload");

  const [name, setName] = useState(editingCompany?.name ?? "");
  const [email, setEmail] = useState(editingCompany?.email ?? "");
  const [phone, setPhone] = useState(editingCompany?.phone ?? "");
  const [alternativePhone, setAlternativePhone] = useState(
    editingCompany?.alternativePhone ?? ""
  );

  const [owners, setOwners] = useState<
    Array<{
      name: string;
      phone: string;
      email: string;
      emiratesId: string;
      emiratesIdCopyFile: File | null;
      passportCopyFile: File | null;
    }>
  >([]);
  const [additionalFields, setAdditionalFields] = useState<
    Array<{
      title: string;
      username: string;
      password: string;
      showPassword: boolean;
    }>
  >([]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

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
    if (submitLockRef.current || submitting) return;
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
          owner.emiratesId.trim() ||
          owner.emiratesIdCopyFile ||
          owner.passportCopyFile;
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
        if (owner.emiratesIdCopyFile) {
          const ext =
            owner.emiratesIdCopyFile.name.split(".").pop()?.toLowerCase() ?? "";
          if (!ALLOWED_OWNER_DOC_EXTENSIONS.has(ext)) {
            localErrors[`owners.${idx}.emiratesIdCopyFile`] =
              `Unsupported file ".${ext}". Allowed: PNG, JPG, JPEG, PDF, DOC, DOCX.`;
          }
        }
        if (owner.passportCopyFile) {
          const ext =
            owner.passportCopyFile.name.split(".").pop()?.toLowerCase() ?? "";
          if (!ALLOWED_OWNER_DOC_EXTENSIONS.has(ext)) {
            localErrors[`owners.${idx}.passportCopyFile`] =
              `Unsupported file ".${ext}". Allowed: PNG, JPG, JPEG, PDF, DOC, DOCX.`;
          }
        }
      });

      additionalFields.forEach((field, idx) => {
        const hasAny =
          field.title.trim() || field.username.trim() || field.password;
        if (hasAny && !field.title.trim()) {
          localErrors[`additionalFields.${idx}.title`] = "Title is required.";
        }
        if (hasAny && !field.username.trim()) {
          localErrors[`additionalFields.${idx}.username`] =
            "Username is required.";
        }
        if (hasAny && !field.password) {
          localErrors[`additionalFields.${idx}.password`] =
            "Password is required.";
        }
      });
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setGeneralError(null);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setGeneralError(null);
    try {
      const payload: CompanyFormInput = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        alternativePhone: alternativePhone.trim(),
      };

      const validOwners = !isEdit
        ? owners.filter((o) => o.name.trim().length > 0)
        : [];

      if (!isEdit) {
        if (validOwners.length > 0) {
          payload.owners = validOwners.map((o) => ({
            name: o.name.trim(),
            phone: o.phone.trim(),
            email: o.email.trim(),
            emiratesId: o.emiratesId.trim(),
          }));
        }
        const validFields = additionalFields
          .filter(
            (f) =>
              f.title.trim().length > 0 &&
              f.username.trim().length > 0 &&
              f.password.length > 0
          )
          .map((f) => ({
            title: f.title.trim(),
            username: f.username.trim(),
            password: f.password,
          }));
        if (validFields.length > 0) {
          payload.additionalFields = validFields;
        }
      }

      if (editingCompany) {
        const saved = await companyService.update(editingCompany.id, payload);
        onSaved(saved);
        onClose();
      } else {
        const created = await companyService.create(payload);

        if (canUploadDocs && created.owners && created.owners.length > 0) {
          const uploadErrors: string[] = [];
          for (let idx = 0; idx < validOwners.length; idx += 1) {
            const draftOwner = validOwners[idx];
            const createdOwner = created.owners[idx];
            if (!createdOwner) continue;

            if (draftOwner.emiratesIdCopyFile) {
              try {
                await documentService.upload({
                  file: draftOwner.emiratesIdCopyFile,
                  entityType: "COMPANY_OWNER",
                  companyOwnerId: createdOwner.id,
                  category: "EMIRATES_ID_COPY",
                  replaceExisting: true,
                });
              } catch (uploadErr) {
                uploadErrors.push(
                  `${createdOwner.name} (Emirates ID Copy): ${parseApiError(uploadErr, "Upload failed.").message}`
                );
              }
            }

            if (draftOwner.passportCopyFile) {
              try {
                await documentService.upload({
                  file: draftOwner.passportCopyFile,
                  entityType: "COMPANY_OWNER",
                  companyOwnerId: createdOwner.id,
                  category: "PASSPORT_COPY",
                  replaceExisting: true,
                });
              } catch (uploadErr) {
                uploadErrors.push(
                  `${createdOwner.name} (Passport Copy): ${parseApiError(uploadErr, "Upload failed.").message}`
                );
              }
            }
          }

          if (uploadErrors.length > 0 && onErrorToast) {
            onErrorToast(
              `Company created, but some owner documents failed to upload: ${uploadErrors.join("; ")}`
            );
          }
        }

        onSaved(created);
        onClose();
      }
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
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col rounded-md border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {isEdit ? "Edit Company" : "Add New Company"}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer disabled:pointer-events-none disabled:opacity-50"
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
                      {
                        name: "",
                        phone: "",
                        email: "",
                        emiratesId: "",
                        emiratesIdCopyFile: null,
                        passportCopyFile: null,
                      },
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
                      className="space-y-2.5 rounded border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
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
                              next[idx] = {
                                ...next[idx],
                                email: e.target.value,
                              };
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

                      {canUploadDocs && (
                        <div className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
                              <Upload className="h-3 w-3" />
                              <span>Emirates ID Copy (Optional)</span>
                            </label>
                            <input
                              type="file"
                              accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                              onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;
                                const next = [...owners];
                                next[idx] = {
                                  ...next[idx],
                                  emiratesIdCopyFile: file,
                                };
                                setOwners(next);
                                clearFieldError(
                                  `owners.${idx}.emiratesIdCopyFile`
                                );
                              }}
                              className={`block w-full rounded border bg-white px-2 py-1 text-[11px] text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-[#0f2440] file:px-2 py-0.5 file:text-[11px] file:text-white cursor-pointer ${
                                fieldErrors[`owners.${idx}.emiratesIdCopyFile`]
                                  ? "border-rose-500"
                                  : "border-slate-300"
                              }`}
                            />
                            {owner.emiratesIdCopyFile && (
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                {owner.emiratesIdCopyFile.name}
                              </p>
                            )}
                            {fieldErrors[`owners.${idx}.emiratesIdCopyFile`] && (
                              <p className="mt-0.5 text-[11px] text-rose-600">
                                {
                                  fieldErrors[
                                    `owners.${idx}.emiratesIdCopyFile`
                                  ]
                                }
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
                              <Upload className="h-3 w-3" />
                              <span>Passport Copy (Optional)</span>
                            </label>
                            <input
                              type="file"
                              accept=".png,.jpg,.jpeg,.pdf,.doc,.docx"
                              onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;
                                const next = [...owners];
                                next[idx] = {
                                  ...next[idx],
                                  passportCopyFile: file,
                                };
                                setOwners(next);
                                clearFieldError(
                                  `owners.${idx}.passportCopyFile`
                                );
                              }}
                              className={`block w-full rounded border bg-white px-2 py-1 text-[11px] text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-[#0f2440] file:px-2 py-0.5 file:text-[11px] file:text-white cursor-pointer ${
                                fieldErrors[`owners.${idx}.passportCopyFile`]
                                  ? "border-rose-500"
                                  : "border-slate-300"
                              }`}
                            />
                            {owner.passportCopyFile && (
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                {owner.passportCopyFile.name}
                              </p>
                            )}
                            {fieldErrors[`owners.${idx}.passportCopyFile`] && (
                              <p className="mt-0.5 text-[11px] text-rose-600">
                                {fieldErrors[`owners.${idx}.passportCopyFile`]}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dynamic Additional Fields / Credentials (on creation) */}
          {!isEdit && canManageAdditional && (
            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Additional Information (Credentials)
                </h3>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setAdditionalFields((prev) => [
                      ...prev,
                      {
                        title: "",
                        username: "",
                        password: "",
                        showPassword: false,
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Credential</span>
                </Button>
              </div>
              {additionalFields.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Store company portal credentials such as Challan Pass or
                  Company Portal login details.
                </p>
              ) : (
                <div className="space-y-2">
                  {additionalFields.map((field, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start"
                    >
                      <div>
                        <input
                          type="text"
                          placeholder="Title (e.g. Challan Pass) *"
                          value={field.title}
                          onChange={(e) => {
                            const next = [...additionalFields];
                            next[idx] = {
                              ...next[idx],
                              title: e.target.value,
                            };
                            setAdditionalFields(next);
                            clearFieldError(`additionalFields.${idx}.title`);
                          }}
                          className={`w-full rounded border bg-white px-2.5 py-1.5 text-xs ${
                            fieldErrors[`additionalFields.${idx}.title`]
                              ? "border-rose-500"
                              : "border-slate-300"
                          }`}
                        />
                        {fieldErrors[`additionalFields.${idx}.title`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`additionalFields.${idx}.title`]}
                          </p>
                        )}
                      </div>
                      <div>
                        <input
                          type="text"
                          placeholder="Username *"
                          value={field.username}
                          onChange={(e) => {
                            const next = [...additionalFields];
                            next[idx] = {
                              ...next[idx],
                              username: e.target.value,
                            };
                            setAdditionalFields(next);
                            clearFieldError(
                              `additionalFields.${idx}.username`
                            );
                          }}
                          className={`w-full rounded border bg-white px-2.5 py-1.5 text-xs ${
                            fieldErrors[`additionalFields.${idx}.username`]
                              ? "border-rose-500"
                              : "border-slate-300"
                          }`}
                        />
                        {fieldErrors[`additionalFields.${idx}.username`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`additionalFields.${idx}.username`]}
                          </p>
                        )}
                      </div>
                      <div>
                        <div className="relative">
                          <input
                            type={field.showPassword ? "text" : "password"}
                            placeholder="Password *"
                            autoComplete="new-password"
                            value={field.password}
                            onChange={(e) => {
                              const next = [...additionalFields];
                              next[idx] = {
                                ...next[idx],
                                password: e.target.value,
                              };
                              setAdditionalFields(next);
                              clearFieldError(
                                `additionalFields.${idx}.password`
                              );
                            }}
                            className={`w-full rounded border bg-white py-1.5 pr-8 pl-2.5 text-xs ${
                              fieldErrors[`additionalFields.${idx}.password`]
                                ? "border-rose-500"
                                : "border-slate-300"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...additionalFields];
                              next[idx] = {
                                ...next[idx],
                                showPassword: !next[idx].showPassword,
                              };
                              setAdditionalFields(next);
                            }}
                            className="absolute inset-y-0 right-1.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                            aria-label={
                              field.showPassword
                                ? "Hide password"
                                : "Show password"
                            }
                          >
                            {field.showPassword ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        {fieldErrors[`additionalFields.${idx}.password`] && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {fieldErrors[`additionalFields.${idx}.password`]}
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
                        className="rounded p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer justify-self-end sm:justify-self-auto"
                        aria-label="Remove credential"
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
