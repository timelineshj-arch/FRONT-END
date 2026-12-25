"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Edit2, Eye, Plus, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/services/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { Company, ExpiryIndicator, PaginationMeta } from "@/types/system";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Pagination } from "@/components/ui/Pagination";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { CompanyFormModal } from "@/components/companies/CompanyFormModal";
import { ToastMessage } from "@/types/work";

export function ExpiryStatusBadge({
  indicator,
}: {
  indicator?: ExpiryIndicator;
}) {
  switch (indicator) {
    case "EXPIRED":
      return (
        <span className="inline-flex rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
          Expired Docs
        </span>
      );
    case "UPCOMING":
      return (
        <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
          Upcoming Expiry
        </span>
      );
    case "VALID":
      return (
        <span className="inline-flex rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
          Active
        </span>
      );
    default:
      return (
        <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
          No Expiry Set
        </span>
      );
  }
}

export default function CompaniesPage() {
  const { admin, isLoading: authLoading, can } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [expiryStatus, setExpiryStatus] = useState("all");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [sortBy, setSortBy] = useState("createdDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deletingError, setDeletingError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const canCreate = can("companies.create");
  const canEdit = can("companies.edit");
  const canDelete = can("companies.delete");

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const fetchCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await companyService.list({
        search: debouncedSearch,
        expiryStatus,
        issueDate,
        expiryDate,
        sortBy,
        sortOrder,
        page,
        limit: 15,
      });
      setCompanies(res.items);
      setMeta(res.meta);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to load companies",
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, expiryDate, expiryStatus, issueDate, page, sortBy, sortOrder]);

  useEffect(() => {
    if (authLoading || !admin) return;
    let active = true;
    void companyService
      .list({
        search: debouncedSearch,
        expiryStatus,
        issueDate,
        expiryDate,
        sortBy,
        sortOrder,
        page,
        limit: 15,
      })
      .then((res) => {
        if (!active) return;
        setCompanies(res.items);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (!active) return;
        const id = `toast_${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          {
            id,
            type: "error",
            title: "Failed to load companies",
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
  }, [
    admin,
    authLoading,
    debouncedSearch,
    expiryDate,
    expiryStatus,
    issueDate,
    page,
    sortBy,
    sortOrder,
  ]);

  const handleConfirmDelete = async () => {
    if (!deletingCompany || deletingBusy) return;
    setDeletingBusy(true);
    setDeletingError(null);
    try {
      await companyService.remove(deletingCompany.id);
      setDeletingCompany(null);
      pushToast({ type: "success", title: "Company archived successfully" });
      await fetchCompanies();
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setDeletingError(msg);
      pushToast({
        type: "error",
        title: "Delete failed",
        description: msg,
      });
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <AppShell
      title="Company Management"
      description="Manage client companies, owners, documents, and compliance dates."
      requiredPermission="companies.view"
      actions={
        canCreate ? (
          <Button
            variant="primary"
            onClick={() => {
              setEditingCompany(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Company</span>
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or phone..."
              className="block h-9.5 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-sm"
            />
          </div>
          <select
            value={expiryStatus}
            onChange={(e) => {
              setExpiryStatus(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">All Expiry States</option>
            <option value="valid">Valid</option>
            <option value="upcoming">Upcoming Expiry (≤30d)</option>
            <option value="expired">Expired Documents</option>
          </select>
          <input
            type="date"
            aria-label="Filter by issue date"
            title="Issue Date"
            value={issueDate}
            onChange={(e) => {
              setIssueDate(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          />
          <input
            type="date"
            aria-label="Filter by expiry date"
            title="Expiry Date"
            value={expiryDate}
            onChange={(e) => {
              setExpiryDate(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          />
          <select
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(":");
              setSortBy(sb);
              setSortOrder(so as "asc" | "desc");
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="createdDate:desc">Newest First</option>
            <option value="name:asc">Name (A-Z)</option>
            <option value="tradeLicenceDate:asc">Trade Licence Expiry</option>
            <option value="expiryDate:asc">Company Expiry</option>
          </select>
        </div>

        {/* Listing Table */}
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <TableSkeleton
              rows={6}
              columns={[
                { header: "Company Name", widthClass: "w-40" },
                { header: "Contact", twoLine: true, widthClass: "w-44" },
                { header: "Owners", widthClass: "w-10" },
                { header: "Employees", widthClass: "w-10" },
                { header: "Trade Licence Expiry", widthClass: "w-24" },
                { header: "Status", pill: true, widthClass: "w-24" },
                { header: "Created", widthClass: "w-20" },
                { header: "Actions", align: "right", actionsCount: 3 },
              ]}
            />
          ) : companies.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <Building2 className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No companies found
              </p>
              {canCreate && (
                <Button
                  className="mt-4"
                  size="sm"
                  onClick={() => {
                    setEditingCompany(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Company</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Company Name</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Owners</th>
                    <th className="px-4 py-3">Employees</th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      Trade Licence Expiry
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">Status</th>
                    <th className="px-4 py-3 whitespace-nowrap">Created</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {companies.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <Link
                          href={`/companies/${c.id}`}
                          className="hover:text-[#0284c7] hover:underline"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{c.email || "—"}</div>
                        <div>{c.phone || "—"}</div>
                        {c.alternativePhone && (
                          <div className="text-slate-400">
                            Alt: {c.alternativePhone}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.ownerCount ?? 0}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.employeeCount ?? 0}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {c.tradeLicenceDate
                          ? formatDisplayDate(c.tradeLicenceDate)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <ExpiryStatusBadge indicator={c.expiryIndicator} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                        {formatDisplayDate(c.created_date.slice(0, 10))}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/companies/${c.id}`}>
                            <Button variant="ghost" size="sm" title="View">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit"
                              onClick={() => {
                                setEditingCompany(c);
                                setFormOpen(true);
                              }}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Delete"
                              className="text-rose-700 hover:bg-rose-50"
                              onClick={() => {
                                setDeletingError(null);
                                setDeletingCompany(c);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <CompanyFormModal
        open={formOpen}
        editingCompany={editingCompany}
        canManageOwners={can("company_owners.manage")}
        canManageAdditional={can("company_additional_data.manage")}
        onClose={() => setFormOpen(false)}
        onErrorToast={(msg) =>
          pushToast({ type: "error", title: "Unable to save company", description: msg })
        }
        onSaved={() => {
          pushToast({
            type: "success",
            title: editingCompany
              ? "Company updated successfully"
              : "Company created successfully",
          });
          void fetchCompanies();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingCompany)}
        title="Archive Company"
        description={
          deletingCompany
            ? `Are you sure you want to archive "${deletingCompany.name}"? Associated employee records, documents, and historical work logs will be preserved safely in the archive, while active expiry alerts for this company will be closed.`
            : ""
        }
        confirmLabel="Archive Company"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={deletingBusy}
        error={deletingError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deletingBusy) {
            setDeletingError(null);
            setDeletingCompany(null);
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
