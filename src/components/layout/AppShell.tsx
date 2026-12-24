"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Permission } from "@/lib/permissions";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { Button } from "@/components/ui/Button";
import { Skeleton, StatCardSkeleton } from "@/components/ui/Skeleton";

interface AppShellProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  requiredPermission?: Permission;
  superAdminOnly?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  title,
  description,
  actions,
  requiredPermission,
  superAdminOnly = false,
  children,
}: AppShellProps) {
  const { admin, isLoading, can } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (isLoading || !admin) {
    return (
      <div
        className="flex min-h-screen bg-[#f8fafc] text-[#0f172a]"
        aria-busy="true"
        aria-label="Loading workspace"
      >
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-r border-slate-200 bg-[#0f2440]">
          <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-4">
            <div className="space-y-1.5">
              <div className="h-3.5 w-20 animate-pulse rounded bg-white/20" />
              <div className="h-2.5 w-32 animate-pulse rounded bg-white/12" />
            </div>
          </div>
          <div className="flex-1 space-y-5 px-3 py-4">
            <div className="space-y-2">
              <div className="h-2.5 w-16 animate-pulse rounded bg-white/15 mx-2" />
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-9 w-full animate-pulse rounded-md bg-white/10"
                />
              ))}
            </div>
            <div className="space-y-2 border-t border-white/10 pt-4">
              <div className="h-2.5 w-20 animate-pulse rounded bg-white/15 mx-2" />
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-9 w-full animate-pulse rounded-md bg-white/10"
                />
              ))}
            </div>
          </div>
          <div className="border-t border-white/10 p-3">
            <div className="h-14 w-full animate-pulse rounded-md bg-white/10" />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="space-y-1.5">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-3.5 w-64 max-w-full" />
              </div>
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <StatCardSkeleton key={i} />
              ))}
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </main>
        </div>
      </div>
    );
  }

  const isAuthorized =
    (!superAdminOnly || admin.role === "SUPER_ADMIN") &&
    (!requiredPermission || can(requiredPermission));

  return (
    <div className="flex min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-150 ${
          sidebarCollapsed ? "lg:pl-16" : "lg:pl-64"
        }`}
      >
        <Header
          title={title}
          description={description}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          actions={isAuthorized ? actions : undefined}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {!isAuthorized ? (
            <div className="mx-auto mt-10 max-w-md rounded-md border border-slate-200 bg-white p-6 text-center shadow-xs">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-rose-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Access Restricted
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                You do not have permission to view this section. Contact your
                Super Admin if you require access.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <Link href="/profile">
                  <Button variant="secondary" size="sm">
                    My Profile
                  </Button>
                </Link>
                {can("dashboard.view") && (
                  <Link href="/">
                    <Button variant="primary" size="sm">
                      Go to Dashboard
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
