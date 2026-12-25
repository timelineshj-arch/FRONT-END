"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  Edit2,
  Eye,
  KeyRound,
  Plus,
  Power,
  Search,
  Shield,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { adminService } from "@/services/admin.service";
import { getApiErrorMessage, parseApiError, pickUnmappedErrors } from "@/services/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { AdminUser, PaginationMeta } from "@/types/system";
import { PERMISSION_SECTIONS, Permission } from "@/lib/permissions";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Pagination } from "@/components/ui/Pagination";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { ToastMessage } from "@/types/work";

function PermissionMatrix({
  selected,
  onChange,
  readOnly = false,
}: {
  selected: Permission[];
  onChange?: (next: Permission[]) => void;
  readOnly?: boolean;
}) {
  const togglePermission = (perm: Permission) => {
    if (readOnly || !onChange) return;
    if (selected.includes(perm)) {
      onChange(selected.filter((p) => p !== perm));
    } else {
      onChange([...selected, perm]);
    }
  };

  const toggleSection = (sectionPerms: Permission[]) => {
    if (readOnly || !onChange) return;
    const allChecked = sectionPerms.every((p) => selected.includes(p));
    if (allChecked) {
      onChange(selected.filter((p) => !sectionPerms.includes(p)));
    } else {
      const merged = new Set([...selected, ...sectionPerms]);
      onChange(Array.from(merged));
    }
  };

  return (
    <div className="space-y-3">
      {PERMISSION_SECTIONS.map((section) => {
        const sectionKeys = section.permissions.map((p) => p.key);
        const allChecked = sectionKeys.every((k) => selected.includes(k));
        return (
          <div
            key={section.id}
            className="rounded-md border border-slate-200 bg-slate-50/70 p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                {section.title}
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => toggleSection(sectionKeys)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0284c7] hover:underline cursor-pointer"
                >
                  {allChecked ? (
                    <>
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>Deselect All</span>
                    </>
                  ) : (
                    <>
                      <Square className="h-3.5 w-3.5" />
                      <span>Select All</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {section.permissions.map((perm) => {
                const checked = selected.includes(perm.key);
                return (
                  <label
                    key={perm.key}
                    className={`flex items-center gap-2 text-xs text-slate-700 ${
                      readOnly ? "opacity-85" : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={readOnly}
                      onChange={() => togglePermission(perm.key)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0f2440]"
                    />
                    <span>{perm.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminManagementPage() {
  const { admin: currentAdmin } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Modal states
  const [createOpen, setCreateOpen] = useState(false);
  const [viewingAdmin, setViewingAdmin] = useState<AdminUser | null>(null);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [permissionsAdmin, setPermissionsAdmin] = useState<AdminUser | null>(
    null
  );
  const [resetPwdAdmin, setResetPwdAdmin] = useState<AdminUser | null>(null);
  const [deletingAdmin, setDeletingAdmin] = useState<AdminUser | null>(null);

  // Form states & field-level errors
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formConfirmPassword, setFormConfirmPassword] = useState("");
  const [formPermissions, setFormPermissions] = useState<Permission[]>([
    "dashboard.view",
  ]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingAdminId, setTogglingAdminId] = useState<string | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deletingError, setDeletingError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const resetFormErrors = () => {
    setFieldErrors({});
    setGeneralError(null);
  };

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.list({
        search: debouncedSearch,
        status: statusFilter,
        page,
        limit: 20,
      });
      setAdmins(res.items);
      setMeta(res.meta);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to load admins",
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, statusFilter]);

  useEffect(() => {
    if (currentAdmin?.role !== "SUPER_ADMIN") return;
    let active = true;
    void adminService
      .list({
        search: debouncedSearch,
        status: statusFilter,
        page,
        limit: 20,
      })
      .then((res) => {
        if (!active) return;
        setAdmins(res.items);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (!active) return;
        const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        setToasts((prev) => [
          ...prev,
          {
            id,
            type: "error",
            title: "Failed to load admins",
            description: getApiErrorMessage(err),
          },
        ]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentAdmin, debouncedSearch, page, statusFilter]);

  const openCreateModal = () => {
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormConfirmPassword("");
    setFormPermissions(["dashboard.view"]);
    resetFormErrors();
    setCreateOpen(true);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;
    const local: Record<string, string> = {};
    if (formName.trim().length < 2) {
      local.name = "Name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formEmail.trim())) {
      local.email = "Please enter a valid email address.";
    }
    if (formPassword.length < 8) {
      local.password = "Password must be at least 8 characters.";
    }
    if (formPassword !== formConfirmPassword) {
      local.confirmPassword = "Passwords do not match.";
    }
    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      setGeneralError(null);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    resetFormErrors();
    try {
      await adminService.create({
        name: formName,
        email: formEmail,
        password: formPassword,
        confirmPassword: formConfirmPassword,
        permissions: formPermissions,
      });
      setCreateOpen(false);
      pushToast({ type: "success", title: "Admin created successfully" });
      await fetchAdmins();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to create admin.");
      setFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "name",
        "email",
        "password",
        "confirmPassword",
        "permissions",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setGeneralError(unmapped[0] ?? parsed.message);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleUpdateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin || submitLockRef.current || submitting) return;
    const local: Record<string, string> = {};
    if (formName.trim().length < 2) {
      local.name = "Name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formEmail.trim())) {
      local.email = "Please enter a valid email address.";
    }
    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      setGeneralError(null);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    resetFormErrors();
    try {
      await adminService.update(editingAdmin.id, {
        name: formName,
        email: formEmail,
      });
      setEditingAdmin(null);
      pushToast({ type: "success", title: "Admin updated successfully" });
      await fetchAdmins();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to update admin.");
      setFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "name",
        "email",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setGeneralError(unmapped[0] ?? parsed.message);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissionsAdmin || submitLockRef.current || submitting) return;
    submitLockRef.current = true;
    setSubmitting(true);
    resetFormErrors();
    try {
      await adminService.updatePermissions(permissionsAdmin.id, formPermissions);
      setPermissionsAdmin(null);
      pushToast({ type: "success", title: "Permissions updated" });
      await fetchAdmins();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to update permissions.");
      setGeneralError(parsed.message);
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (target: AdminUser) => {
    if (togglingAdminId === target.id) return;
    setTogglingAdminId(target.id);
    try {
      await adminService.updateStatus(target.id, !target.isActive);
      pushToast({
        type: "success",
        title: target.isActive ? "Admin deactivated" : "Admin activated",
      });
      await fetchAdmins();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to change status",
        description: getApiErrorMessage(err),
      });
    } finally {
      setTogglingAdminId(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwdAdmin || submitLockRef.current || submitting) return;
    const local: Record<string, string> = {};
    if (formPassword.length < 8) {
      local.newPassword = "Password must be at least 8 characters.";
    }
    if (formPassword !== formConfirmPassword) {
      local.confirmPassword = "Passwords do not match.";
    }
    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      setGeneralError(null);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    resetFormErrors();
    try {
      await adminService.resetPassword(resetPwdAdmin.id, {
        newPassword: formPassword,
        confirmPassword: formConfirmPassword,
      });
      setResetPwdAdmin(null);
      pushToast({ type: "success", title: "Password reset successfully" });
    } catch (err) {
      const parsed = parseApiError(err, "Failed to reset password.");
      setFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "newPassword",
        "confirmPassword",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        setGeneralError(unmapped[0] ?? parsed.message);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!deletingAdmin || deletingBusy) return;
    setDeletingBusy(true);
    setDeletingError(null);
    try {
      await adminService.remove(deletingAdmin.id);
      setDeletingAdmin(null);
      pushToast({ type: "success", title: "Admin deleted successfully" });
      await fetchAdmins();
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setDeletingError(msg);
      pushToast({
        type: "error",
        title: "Failed to delete admin",
        description: msg,
      });
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <AppShell
      title="Admin Management"
      description="Create normal administrators and assign granular role-based permissions."
      superAdminOnly
      actions={
        <Button variant="primary" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>Add Admin</span>
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search admin by name or email..."
              className="block h-9.5 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <TableSkeleton
              rows={5}
              columns={[
                { header: "Name", widthClass: "w-36" },
                { header: "Email", widthClass: "w-48" },
                {
                  header: "Role / Status",
                  pill: true,
                  secondPill: true,
                  widthClass: "w-24",
                },
                { header: "Permissions", widthClass: "w-24" },
                { header: "Created", widthClass: "w-20" },
                { header: "Actions", align: "right", actionsCount: 4 },
              ]}
            />
          ) : admins.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No administrators found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role / Status</th>
                    <th className="px-4 py-3">Permissions</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {admins.map((item) => {
                    const isSuper = item.role === "SUPER_ADMIN";
                    const isSelf = item.id === currentAdmin?.id;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {item.name}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {item.email}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${
                                isSuper
                                  ? "border-sky-200 bg-sky-50 text-[#0f2440]"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {isSuper ? "Super Admin" : "Normal Admin"}
                            </span>
                            <span
                              className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${
                                item.isActive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-rose-200 bg-rose-50 text-rose-700"
                              }`}
                            >
                              {item.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {isSuper
                            ? "Unrestricted (All)"
                            : `${item.permissions.length} assigned`}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                          {formatDisplayDate(item.created_date.slice(0, 10))}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="View Admin"
                              onClick={() => setViewingAdmin(item)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {(!isSuper || isSelf) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Edit Admin"
                                onClick={() => {
                                  setFormName(item.name);
                                  setFormEmail(item.email);
                                  resetFormErrors();
                                  setEditingAdmin(item);
                                }}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {!isSuper && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Change Permissions"
                                  onClick={() => {
                                    setFormPermissions(item.permissions);
                                    resetFormErrors();
                                    setPermissionsAdmin(item);
                                  }}
                                >
                                  <Shield className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={togglingAdminId === item.id}
                                  title={
                                    item.isActive ? "Deactivate" : "Activate"
                                  }
                                  onClick={() => void handleToggleStatus(item)}
                                >
                                  <Power className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Reset Password"
                                  onClick={() => {
                                    setFormPassword("");
                                    setFormConfirmPassword("");
                                    resetFormErrors();
                                    setResetPwdAdmin(item);
                                  }}
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Delete Admin"
                                  className="text-rose-700 hover:bg-rose-50"
                                  onClick={() => {
                                    setDeletingError(null);
                                    setDeletingAdmin(item);
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Add Admin Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Add Normal Admin
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleCreateAdmin}
              noValidate
              className="overflow-y-auto space-y-4 p-5"
            >
              {generalError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {generalError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  required
                  value={formName}
                  error={fieldErrors.name}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    clearFieldError("name");
                  }}
                />
                <Input
                  label="Email"
                  type="email"
                  required
                  value={formEmail}
                  error={fieldErrors.email}
                  onChange={(e) => {
                    setFormEmail(e.target.value);
                    clearFieldError("email");
                  }}
                />
                <Input
                  label="Password"
                  type="password"
                  required
                  minLength={8}
                  value={formPassword}
                  error={fieldErrors.password}
                  onChange={(e) => {
                    setFormPassword(e.target.value);
                    clearFieldError("password");
                  }}
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  required
                  minLength={8}
                  value={formConfirmPassword}
                  error={fieldErrors.confirmPassword}
                  onChange={(e) => {
                    setFormConfirmPassword(e.target.value);
                    clearFieldError("confirmPassword");
                  }}
                />
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Permissions
                </h3>
                <PermissionMatrix
                  selected={formPermissions}
                  onChange={(next) => {
                    setFormPermissions(next);
                    clearFieldError("permissions");
                  }}
                />
                {fieldErrors.permissions && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.permissions}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <Button
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Admin"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Admin Modal */}
      {viewingAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {viewingAdmin.name}
                </h2>
                <p className="text-xs text-slate-500">{viewingAdmin.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingAdmin(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Created By: </span>
                  <strong className="text-slate-800">
                    {viewingAdmin.created_by}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Updated By: </span>
                  <strong className="text-slate-800">
                    {viewingAdmin.latest_updated_by}
                  </strong>
                </div>
              </div>
              <PermissionMatrix
                selected={viewingAdmin.permissions}
                readOnly
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Admin Modal */}
      {editingAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Edit Admin
              </h2>
              <button
                type="button"
                onClick={() => setEditingAdmin(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateAdmin} noValidate className="space-y-4">
              {generalError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {generalError}
                </div>
              )}
              <Input
                label="Full Name"
                required
                value={formName}
                error={fieldErrors.name}
                onChange={(e) => {
                  setFormName(e.target.value);
                  clearFieldError("name");
                }}
              />
              <Input
                label="Email"
                type="email"
                required
                value={formEmail}
                error={fieldErrors.email}
                onChange={(e) => {
                  setFormEmail(e.target.value);
                  clearFieldError("email");
                }}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => setEditingAdmin(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Permissions Modal */}
      {permissionsAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Manage Permissions
                </h2>
                <p className="text-xs text-slate-500">
                  {permissionsAdmin.name} ({permissionsAdmin.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermissionsAdmin(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSavePermissions}
              className="overflow-y-auto space-y-4 p-5"
            >
              {generalError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {generalError}
                </div>
              )}
              <PermissionMatrix
                selected={formPermissions}
                onChange={setFormPermissions}
              />
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <Button
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => setPermissionsAdmin(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Permissions"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetPwdAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Reset Password: {resetPwdAdmin.name}
              </h2>
              <button
                type="button"
                onClick={() => setResetPwdAdmin(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} noValidate className="space-y-4">
              {generalError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {generalError}
                </div>
              )}
              <Input
                label="New Password"
                type="password"
                required
                minLength={8}
                value={formPassword}
                error={fieldErrors.newPassword}
                onChange={(e) => {
                  setFormPassword(e.target.value);
                  clearFieldError("newPassword");
                }}
              />
              <Input
                label="Confirm Password"
                type="password"
                required
                minLength={8}
                value={formConfirmPassword}
                error={fieldErrors.confirmPassword}
                onChange={(e) => {
                  setFormConfirmPassword(e.target.value);
                  clearFieldError("confirmPassword");
                }}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => setResetPwdAdmin(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Resetting..." : "Reset Password"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingAdmin)}
        title="Delete Administrator"
        description={
          deletingAdmin
            ? `Are you sure you want to delete "${deletingAdmin.name}" (${deletingAdmin.email})? Historical audit logs will be preserved.`
            : ""
        }
        confirmLabel="Delete Admin"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={deletingBusy}
        error={deletingError}
        onConfirm={() => void handleDeleteAdmin()}
        onCancel={() => {
          if (!deletingBusy) {
            setDeletingError(null);
            setDeletingAdmin(null);
          }
        }}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />
    </AppShell>
  );
}
