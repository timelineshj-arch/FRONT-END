"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  ExternalLink,
  RefreshCw,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { notificationService } from "@/services/notification.service";
import { getApiErrorMessage } from "@/services/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  NotificationItem,
  NotificationMilestone,
  NotificationSummary,
  PaginationMeta,
} from "@/types/system";
import { formatDisplayDate } from "@/lib/date-utils";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton, StatCardSkeleton } from "@/components/ui/Skeleton";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { ToastMessage } from "@/types/work";

function MilestoneBadge({
  milestone,
  daysRemaining,
}: {
  milestone: NotificationMilestone;
  daysRemaining: number;
}) {
  if (daysRemaining < 0 || milestone === "EXPIRED") {
    return (
      <span className="inline-flex rounded border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
        Expired
      </span>
    );
  }
  if (daysRemaining === 0 || milestone === "EXPIRY_DAY") {
    return (
      <span className="inline-flex rounded border border-orange-300 bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-900">
        Expires Today
      </span>
    );
  }
  if (daysRemaining === 1) {
    return (
      <span className="inline-flex rounded border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-800">
        1 Day
      </span>
    );
  }
  if (daysRemaining <= 7) {
    return (
      <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        {daysRemaining} Days
      </span>
    );
  }
  return (
    <span className="inline-flex rounded border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800">
      {daysRemaining} Days
    </span>
  );
}

export default function NotificationsPage() {
  const { can, refreshUnreadCount } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [summary, setSummary] = useState<NotificationSummary | null>(null);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [entityType, setEntityType] = useState("all");
  const [milestone, setMilestone] = useState("all");
  const [readState, setReadState] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [runningCheck, setRunningCheck] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const canManage = can("notifications.manage");

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, sumRes] = await Promise.all([
        notificationService.list({
          entityType,
          milestone,
          readState,
          search: debouncedSearch,
          page,
          limit: 20,
        }),
        notificationService.summary(),
      ]);
      setItems(listRes.items);
      setMeta(listRes.meta);
      setSummary(sumRes);
      await refreshUnreadCount();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Failed to load notifications",
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, entityType, milestone, page, readState, refreshUnreadCount]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      notificationService.list({
        entityType,
        milestone,
        readState,
        search: debouncedSearch,
        page,
        limit: 20,
      }),
      notificationService.summary(),
    ])
      .then(([listRes, sumRes]) => {
        if (!active) return;
        setItems(listRes.items);
        setMeta(listRes.meta);
        setSummary(sumRes);
      })
      .catch((err) => {
        if (!active) return;
        const id = `toast_${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          {
            id,
            type: "error",
            title: "Failed to load notifications",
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
  }, [debouncedSearch, entityType, milestone, page, readState]);

  const handleMarkRead = async (id: string) => {
    if (markingId === id || markingAll) return;
    setMarkingId(id);
    try {
      await notificationService.markRead(id);
      await loadData();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Action failed",
        description: getApiErrorMessage(err),
      });
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await notificationService.markAllRead();
      pushToast({ type: "success", title: "All notifications marked as read" });
      await loadData();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Action failed",
        description: getApiErrorMessage(err),
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const handleRunCheck = async () => {
    setRunningCheck(true);
    try {
      const res = await notificationService.runCheck();
      pushToast({
        type: "success",
        title: "Expiry check completed",
        description: `Checked ${res.checkedTargets} targets (${res.created} new, ${res.updated} updated).`,
      });
      await loadData();
    } catch (err) {
      pushToast({
        type: "error",
        title: "Expiry check failed",
        description: getApiErrorMessage(err),
      });
    } finally {
      setRunningCheck(false);
    }
  };

  return (
    <AppShell
      title="Notifications & Expiry Alerts"
      description="Monitor 30-day, 7-day, 1-day, and expired document reminders across companies and employees."
      requiredPermission="notifications.view"
      actions={
        canManage ? (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={runningCheck}
              onClick={() => void handleRunCheck()}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${runningCheck ? "animate-spin" : ""}`}
              />
              <span>Check Expiries</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={markingAll || runningCheck}
              onClick={() => void handleMarkAllRead()}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>{markingAll ? "Marking..." : "Mark All Read"}</span>
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* Summary Cards */}
        {loading && !summary ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : summary ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">Total Alerts</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {summary.totalAlerts}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Critical Alerts
              </p>
              <p className="mt-1 text-2xl font-semibold text-orange-700">
                {summary.criticalAlerts}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Upcoming Expiries
              </p>
              <p className="mt-1 text-2xl font-semibold text-amber-700">
                {summary.upcomingExpiries}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Expired Documents
              </p>
              <p className="mt-1 text-2xl font-semibold text-rose-700">
                {summary.expiredDocuments}
              </p>
            </div>
          </div>
        ) : null}

        {/* Filters */}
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
              placeholder="Search alerts..."
              className="block h-9.5 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-sm"
            />
          </div>
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">All Entities</option>
            <option value="COMPANY">Company</option>
            <option value="EMPLOYEE">Employee</option>
          </select>
          <select
            value={milestone}
            onChange={(e) => {
              setMilestone(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">All Milestones</option>
            <option value="DAYS_30">30 Days</option>
            <option value="DAYS_7">7 Days</option>
            <option value="DAY_1">1 Day</option>
            <option value="EXPIRY_DAY">Expires Today</option>
            <option value="EXPIRED">Expired</option>
          </select>
          <select
            value={readState}
            onChange={(e) => {
              setReadState(e.target.value);
              setPage(1);
            }}
            className="h-9.5 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">All States</option>
            <option value="unread">Unread Only</option>
            <option value="read">Read Only</option>
          </select>
        </div>

        {/* Notifications List */}
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <ul
              className="divide-y divide-slate-200"
              aria-busy="true"
              aria-label="Loading notifications"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <li
                  key={i}
                  className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Skeleton className="h-4 w-48 max-w-full" />
                      <Skeleton className="h-5 w-16 rounded" />
                    </div>
                    <Skeleton className="h-3.5 w-80 max-w-full" />
                    <div className="flex flex-wrap items-center gap-3">
                      <Skeleton className="h-3 w-36" />
                      <Skeleton className="h-3 w-28" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Skeleton className="h-8 w-24 rounded-md" />
                    <Skeleton className="h-8 w-24 rounded-md" />
                  </div>
                </li>
              ))}
            </ul>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <Bell className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No matching expiry notifications
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {items.map((item) => {
                const detailHref =
                  item.entityType === "EMPLOYEE" && item.employeeId
                    ? `/employees/${item.employeeId}`
                    : item.companyId
                      ? `/companies/${item.companyId}`
                      : null;

                return (
                  <li
                    key={item.id}
                    className={`flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      item.isRead ? "bg-white" : "bg-sky-50/35"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.isRead && (
                          <span
                            className="h-2 w-2 rounded-full bg-[#0284c7]"
                            title="Unread"
                          />
                        )}
                        <span className="text-sm font-semibold text-slate-900">
                          {item.title}
                        </span>
                        <MilestoneBadge
                          milestone={item.milestone}
                          daysRemaining={item.daysRemaining}
                        />
                      </div>
                      <p className="text-xs text-slate-600">{item.message}</p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          {item.entityType === "EMPLOYEE"
                            ? `Employee: ${item.employeeName ?? ""} (${item.companyName ?? ""})`
                            : `Company: ${item.companyName ?? ""}`}
                        </span>
                        <span>Document: {item.documentLabel}</span>
                        {item.expiryDate && (
                          <span>
                            Expiry: {formatDisplayDate(item.expiryDate)}
                          </span>
                        )}
                        <span>
                          {item.daysRemaining < 0
                            ? `${Math.abs(item.daysRemaining)}d overdue`
                            : `${item.daysRemaining}d remaining`}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {!item.isRead && canManage && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={markingId === item.id || markingAll}
                          onClick={() => void handleMarkRead(item.id)}
                        >
                          {markingId === item.id ? "Marking..." : "Mark Read"}
                        </Button>
                      )}
                      {detailHref && (
                        <Link href={detailHref}>
                          <Button variant="ghost" size="sm">
                            <span>View Details</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />
    </AppShell>
  );
}
