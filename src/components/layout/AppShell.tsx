"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Permission } from "@/lib/permissions";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { Button } from "@/components/ui/Button";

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
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] p-6">
        <div className="w-full max-w-sm rounded-md border border-slate-200 bg-white p-6 text-center shadow-xs">
          <div className="text-sm font-bold tracking-wider text-[#0f2440] uppercase">
            TIMELINE BUSINESSMEN SERVICES
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Verifying session...
          </p>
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
