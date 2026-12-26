"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  ClipboardList,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { dashboardService } from "@/services/dashboard.service";
import { getApiErrorMessage } from "@/services/api";
import {
  DashboardSummaryResponse,
  NotificationItem,
  UpcomingExpiryItem,
} from "@/types/system";
import { Work } from "@/types/work";
import { formatDisplayDate } from "@/lib/date-utils";
import { CompletionBadge } from "@/components/works/CompletionBadge";
import { StatusBadge } from "@/components/works/StatusBadge";
import {
  Skeleton,
  StatCardSkeleton,
  TableSkeleton,
} from "@/components/ui/Skeleton";

function DashboardSkeleton({
  showCompanies,
  showEmployees,
  showWorks,
  showNotifications,
}: {
  showCompanies: boolean;
  showEmployees: boolean;
  showWorks: boolean;
  showNotifications: boolean;
}) {
  const statCount =
    (showCompanies ? 1 : 0) +
    (showEmployees ? 1 : 0) +
    (showWorks ? 7 : 0) +
    (showNotifications ? 1 : 0) || 5;

  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      {/* Summary Cards Skeleton matching 2/3/5-col grid */}
      <section aria-label="Business summary loading">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: statCount }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      </section>

      {/* Recent Works Table Skeleton */}
      {showWorks && (
        <section className="rounded-md border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#0f2440]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Works
              </h2>
            </div>
            <Skeleton className="h-4 w-28" />
          </div>
          <TableSkeleton
            compactHeader
            rows={5}
            columns={[
              { header: "Company", widthClass: "w-36" },
              { header: "Work Title", widthClass: "w-64" },
              { header: "Todo Date", widthClass: "w-24" },
              { header: "Completion", pill: true, widthClass: "w-20" },
              { header: "Status", pill: true, widthClass: "w-24" },
            ]}
          />
        </section>
      )}

      {/* Bottom 2-column Panels Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {(showCompanies || showEmployees) && (
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#0f2440]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Upcoming &amp; Expired Documents
                </h2>
              </div>
            </div>
            <ul className="divide-y divide-slate-200">
              {Array.from({ length: 4 }).map((_, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Skeleton className="h-3.5 w-3.5 rounded-sm shrink-0" />
                      <Skeleton className="h-4 w-48 max-w-full" />
                    </div>
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <Skeleton className="h-5 w-24 shrink-0 rounded" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {showNotifications && (
          <section className="rounded-md border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#0f2440]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Recent Notifications
                </h2>
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
            <ul className="divide-y divide-slate-200">
              {Array.from({ length: 4 }).map((_, i) => (
                <li
                  key={i}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-52 max-w-full" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                  <Skeleton className="h-5 w-24 shrink-0 rounded" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accentClass = "text-slate-900",
  href,
}: {
  label: string;
  value: number;
  accentClass?: string;
  href?: string;
}) {
  const inner = (
    <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-slate-300">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold ${accentClass}`}>{value}</p>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

function ExpiryDaysBadge({ daysRemaining }: { daysRemaining: number }) {
  if (daysRemaining < 0) {
    return (
      <span className="inline-flex rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
        Expired ({Math.abs(daysRemaining)}d ago)
      </span>
    );
  }
  if (daysRemaining === 0) {
    return (
      <span className="inline-flex rounded border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-800">
        Expires today
      </span>
    );
  }
  if (daysRemaining <= 7) {
    return (
      <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
        {daysRemaining}d remaining
      </span>
    );
  }
  return (
    <span className="inline-flex rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">
      {daysRemaining}d remaining
    </span>
  );
}

export default function DashboardPage() {
  const { admin, can } = useAuth();
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [recentWorks, setRecentWorks] = useState<Work[]>([]);
  const [upcomingExpiries, setUpcomingExpiries] = useState<
    UpcomingExpiryItem[]
  >([]);
  const [recentNotifications, setRecentNotifications] = useState<
    NotificationItem[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!admin) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const overview = await dashboardService.getOverview();

        if (!active) return;
        setSummary(overview.summary);
        setRecentWorks(overview.recentWorks.items);
        setUpcomingExpiries(overview.upcomingExpiries.items);
        setRecentNotifications(overview.recentNotifications.items);
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, "Failed to load dashboard data."));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [admin]);

  return (
    <AppShell
      title="Dashboard"
      description="Overview of companies, employees, works, and upcoming document expiries."
      requiredPermission="dashboard.view"
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading || !summary ? (
          <DashboardSkeleton
            showCompanies={can("companies.view")}
            showEmployees={can("employees.view")}
            showWorks={can("works.view")}
            showNotifications={can("notifications.view")}
          />
        ) : (
          <>
            {/* Summary Cards (strictly permission-scoped) */}
            <section aria-label="Business summary">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {summary.visibility.companies &&
                  summary.counts.totalCompanies !== null && (
                    <StatCard
                      label="Total Companies"
                      value={summary.counts.totalCompanies}
                      href="/companies"
                    />
                  )}
                {summary.visibility.employees &&
                  summary.counts.totalEmployees !== null && (
                    <StatCard
                      label="Total Employees"
                      value={summary.counts.totalEmployees}
                      href="/employees"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.totalWorks !== null && (
                    <StatCard
                      label="Total Works"
                      value={summary.counts.totalWorks}
                      href="/works"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.pendingWorks !== null && (
                    <StatCard
                      label="Pending Works"
                      value={summary.counts.pendingWorks}
                      accentClass="text-amber-700"
                      href="/works"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.completedWorks !== null && (
                    <StatCard
                      label="Completed Works"
                      value={summary.counts.completedWorks}
                      accentClass="text-emerald-700"
                      href="/works"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.underProcessWorks !== null && (
                    <StatCard
                      label="Under Process Works"
                      value={summary.counts.underProcessWorks}
                      accentClass="text-sky-700"
                      href="/works"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.approvedWorks !== null && (
                    <StatCard
                      label="Approved Works"
                      value={summary.counts.approvedWorks}
                      accentClass="text-emerald-700"
                      href="/works"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.rejectedWorks !== null && (
                    <StatCard
                      label="Rejected Works"
                      value={summary.counts.rejectedWorks}
                      accentClass="text-rose-700"
                      href="/works"
                    />
                  )}
                {summary.visibility.works &&
                  summary.counts.returnedToModifyWorks !== null && (
                    <StatCard
                      label="Returned to Modify"
                      value={summary.counts.returnedToModifyWorks}
                      accentClass="text-amber-700"
                      href="/works"
                    />
                  )}
                {summary.visibility.notifications &&
                  summary.counts.activeAlerts !== null && (
                    <StatCard
                      label="Active Alerts"
                      value={summary.counts.activeAlerts}
                      accentClass="text-[#0f2440]"
                      href="/notifications"
                    />
                  )}
              </div>
            </section>

            {/* Recent Works */}
            {summary.visibility.works && (
              <section className="rounded-md border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-[#0f2440]" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Recent Works
                    </h2>
                  </div>
                  <Link
                    href="/works"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0284c7] hover:underline"
                  >
                    <span>Open Work Tracker</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {recentWorks.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-slate-500">
                    No works recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-2.5">Company</th>
                          <th className="px-4 py-2.5">Work Title</th>
                          <th className="px-4 py-2.5 whitespace-nowrap">
                            Todo Date
                          </th>
                          <th className="px-4 py-2.5 whitespace-nowrap">
                            Completion
                          </th>
                          <th className="px-4 py-2.5 whitespace-nowrap">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {recentWorks.map((work) => (
                          <tr key={work.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {work.companyName}
                            </td>
                            <td className="px-4 py-3 text-slate-700 max-w-md truncate">
                              <Link
                                href={`/works/${work.id}`}
                                className="hover:text-[#0284c7] hover:underline"
                              >
                                {work.title || work.description}
                              </Link>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                              {formatDisplayDate(work.todoDate)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <CompletionBadge
                                completionStatus={work.completionStatus}
                              />
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <StatusBadge status={work.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Upcoming Expiries */}
              {(summary.visibility.companies ||
                summary.visibility.employees) && (
                <section className="rounded-md border border-slate-200 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[#0f2440]" />
                      <h2 className="text-sm font-semibold text-slate-900">
                        Upcoming &amp; Expired Documents
                      </h2>
                    </div>
                  </div>

                  {upcomingExpiries.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-slate-500">
                      No upcoming document expiries within the next 30 days.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {upcomingExpiries.map((item) => {
                        const href =
                          item.entityType === "EMPLOYEE" && item.employeeId
                            ? `/employees/${item.employeeId}`
                            : `/companies/${item.companyId}`;
                        return (
                          <li key={item.id}>
                            <Link
                              href={href}
                              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 truncate">
                                  {item.entityType === "EMPLOYEE" ? (
                                    <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  ) : (
                                    <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  )}
                                  <span className="truncate">
                                    {item.entityType === "EMPLOYEE"
                                      ? `${item.employeeName} (${item.companyName})`
                                      : item.companyName}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {item.documentLabel} &middot; Expires{" "}
                                  {formatDisplayDate(item.expiryDate)}
                                </p>
                              </div>
                              <ExpiryDaysBadge
                                daysRemaining={item.daysRemaining}
                              />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}

              {/* Recent Notifications */}
              {summary.visibility.notifications && (
                <section className="rounded-md border border-slate-200 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-[#0f2440]" />
                      <h2 className="text-sm font-semibold text-slate-900">
                        Recent Notifications
                      </h2>
                    </div>
                    <Link
                      href="/notifications"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0284c7] hover:underline"
                    >
                      <span>View All</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {recentNotifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-slate-500">
                      No active expiry alerts.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {recentNotifications.map((alert) => {
                        const href =
                          alert.entityType === "EMPLOYEE" && alert.employeeId
                            ? `/employees/${alert.employeeId}`
                            : alert.companyId
                              ? `/companies/${alert.companyId}`
                              : "/notifications";
                        return (
                          <li key={alert.id}>
                            <Link
                              href={href}
                              className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900">
                                  {alert.title}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {alert.entityType === "EMPLOYEE"
                                    ? `${alert.employeeName ?? ""} (${alert.companyName ?? ""})`
                                    : (alert.companyName ?? "")}{" "}
                                  &middot; Expiry:{" "}
                                  {alert.expiryDate
                                    ? formatDisplayDate(alert.expiryDate)
                                    : "N/A"}
                                </p>
                              </div>
                              <ExpiryDaysBadge
                                daysRemaining={alert.daysRemaining}
                              />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
