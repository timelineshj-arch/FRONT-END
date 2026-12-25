"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit2, Eye, Search, Trash2, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { employeeService } from "@/services/employee.service";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/services/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  CompanyOption,
  DocumentCategory,
  Employee,
  PaginationMeta,
} from "@/types/system";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Pagination } from "@/components/ui/Pagination";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { EmployeeFormModal } from "@/components/employees/EmployeeFormModal";
import { ExpiryStatusBadge } from "@/app/companies/page";
import { ToastMessage } from "@/types/work";

export default function EmployeesPage() {
  const { admin, isLoading: authLoading, can } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const [companyId, setCompanyId] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [expiryStatus, setExpiryStatus] = useState("all");
  const [documentCategory, setDocumentCategory] = useState<
    DocumentCategory | ""
  >("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(
    null
  );
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deletingError, setDeletingError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const canEdit = can("employees.edit");
  const canDelete = can("employees.delete");

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  useEffect(() => {
    if (authLoading || !admin) return;
    void companyService
      .getDropdown()
      .then(setCompanies)
      .catch(() => undefined);
  }, [admin, authLoading]);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await employeeService.list({
        companyId: companyId || undefined,
        search: debouncedSearch,
        expiryStatus,
        documentCategory,
        page,
        limit: 15,
      });
      setEmployees(res.items);
      setMeta(res.meta);
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to load employees",
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [companyId, debouncedSearch, documentCategory, expiryStatus, page]);

  useEffect(() => {
    if (authLoading || !admin) return;
    let active = true;
    void employeeService
      .list({
        companyId: companyId || undefined,
        search: debouncedSearch,
        expiryStatus,
        documentCategory,
        page,
        limit: 15,
      })
      .then((res) => {
        if (!active) return;
        setEmployees(res.items);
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
            title: "Failed to load employees",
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
  }, [admin, authLoading, companyId, debouncedSearch, documentCategory, expiryStatus, page]);

  return (
    <AppShell
      title="Employee Management"
      description="View and filter employees across all registered companies."
      requiredPermission="employees.view"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-4">
          <div className="relative">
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
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">All Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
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
            <option value="upcoming">Upcoming Expiry</option>
            <option value="expired">Expired</option>
          </select>
          <select
            value={documentCategory}
            onChange={(e) => {
              setDocumentCategory(e.target.value as DocumentCategory | "");
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">All Document Categories</option>
            <option value="EMIRATES_ID">Emirates ID</option>
            <option value="PASSPORT">Passport</option>
            <option value="LABOUR_CARD">Labour Card</option>
            <option value="RESIDENCY">Residency</option>
            <option value="PHOTO">Photo</option>
            <option value="CONTRACT">Contract</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <TableSkeleton
              rows={6}
              columns={[
                { header: "Employee Name", widthClass: "w-36" },
                { header: "Company", widthClass: "w-36" },
                { header: "Contact", twoLine: true, widthClass: "w-40" },
                { header: "Expiry Date", widthClass: "w-24" },
                {
                  header: "Document Status",
                  pill: true,
                  secondPill: true,
                  widthClass: "w-24",
                },
                { header: "Actions", align: "right", actionsCount: 3 },
              ]}
            />
          ) : employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <Users className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No employees found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Employees can be added from a Company Details dashboard.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Employee Name</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3 whitespace-nowrap">Expiry Date</th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      Document Status
                    </th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <Link
                          href={`/employees/${emp.id}`}
                          className="hover:text-[#0284c7] hover:underline"
                        >
                          {emp.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <Link
                          href={`/companies/${emp.companyId}`}
                          className="hover:text-[#0284c7] hover:underline"
                        >
                          {emp.companyName ?? "—"}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{emp.email || "—"}</div>
                        <div>{emp.phone || "—"}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {(() => {
                          const displayDate =
                            emp.emiratesIdExpiryDate ??
                            emp.labourCardDate ??
                            emp.expiryDate;
                          return displayDate
                            ? formatDisplayDate(displayDate)
                            : "—";
                        })()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <ExpiryStatusBadge indicator={emp.expiryIndicator} />
                          <span className="text-xs text-slate-500">
                            {emp.documentCount ?? 0}/6 docs
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/employees/${emp.id}`}>
                            <Button variant="ghost" size="sm">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingEmployee(emp)}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-700 hover:bg-rose-50"
                              onClick={() => {
                                setDeletingError(null);
                                setDeletingEmployee(emp);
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

      {editingEmployee && (
        <EmployeeFormModal
          open={Boolean(editingEmployee)}
          companyId={editingEmployee.companyId}
          editingEmployee={editingEmployee}
          onClose={() => setEditingEmployee(null)}
          onSaved={() => {
            pushToast({ type: "success", title: "Employee updated" });
            void fetchEmployees();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingEmployee)}
        title="Archive Employee"
        description={`Are you sure you want to archive "${deletingEmployee?.name}"?`}
        confirmLabel="Archive Employee"
        loadingLabel="Deleting..."
        confirmVariant="danger"
        loading={deletingBusy}
        error={deletingError}
        onConfirm={() => {
          if (!deletingEmployee || deletingBusy) return;
          setDeletingBusy(true);
          setDeletingError(null);
          void employeeService
            .remove(deletingEmployee.id)
            .then(() => {
              setDeletingEmployee(null);
              pushToast({ type: "success", title: "Employee archived" });
              return fetchEmployees();
            })
            .catch((err) => {
              const msg = getApiErrorMessage(err);
              setDeletingError(msg);
              pushToast({
                type: "error",
                title: "Delete failed",
                description: msg,
              });
            })
            .finally(() => setDeletingBusy(false));
        }}
        onCancel={() => {
          if (!deletingBusy) {
            setDeletingError(null);
            setDeletingEmployee(null);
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
