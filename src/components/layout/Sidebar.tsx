"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Permission } from "@/lib/permissions";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  superAdminOnly?: boolean;
  badgeCount?: number;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { admin, can, unreadNotificationsCount, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  const mainNavItems: NavItem[] = [
    {
      label: "Dashboard",
      href: "/",
      icon: LayoutDashboard,
      permission: "dashboard.view",
    },
    {
      label: "Company Management",
      href: "/companies",
      icon: Building2,
      permission: "companies.view",
    },
    {
      label: "Employee Management",
      href: "/employees",
      icon: Users,
      permission: "employees.view",
    },
    {
      label: "Work Tracker",
      href: "/works",
      icon: ClipboardList,
      permission: "works.view",
    },
    {
      label: "Notifications / Alerts",
      href: "/notifications",
      icon: Bell,
      permission: "notifications.view",
      badgeCount: unreadNotificationsCount,
    },
  ];

  const adminNavItems: NavItem[] = [
    {
      label: "Admin Management",
      href: "/admin/users",
      icon: ShieldCheck,
      superAdminOnly: true,
    },
    {
      label: "My Profile",
      href: "/profile",
      icon: UserCog,
    },
    {
      label: "Change Password",
      href: "/profile?tab=password",
      icon: KeyRound,
    },
  ];

  const visibleMainItems = mainNavItems.filter(
    (item) => !item.permission || can(item.permission)
  );

  const visibleAdminItems = adminNavItems.filter(
    (item) => !item.superAdminOnly || admin?.role === "SUPER_ADMIN"
  );

  const isRouteActive = (href: string): boolean => {
    const cleanHref = href.split("?")[0];
    if (cleanHref === "/") {
      return pathname === "/";
    }
    if (cleanHref === "/profile") {
      return pathname === "/profile" && !href.includes("tab=password");
    }
    return pathname === cleanHref || pathname.startsWith(`${cleanHref}/`);
  };

  const renderLink = (item: NavItem, isCompact: boolean, isMobile: boolean) => {
    const Icon = item.icon;
    const active = isRouteActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => {
          if (isMobile) onCloseMobile();
        }}
        title={item.label}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 rounded-md text-sm font-medium transition-colors ${isCompact ? "justify-center px-2 py-2.5" : "px-3 py-2"
          } ${active
            ? "bg-white/14 text-white"
            : "text-slate-200/85 hover:bg-white/8 hover:text-white"
          }`}
      >
        <div className="relative shrink-0">
          <Icon
            className={`h-4 w-4 ${active ? "text-sky-300" : "text-slate-300"}`}
          />
          {isCompact && item.badgeCount && item.badgeCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[9px] font-bold text-white">
              {item.badgeCount > 99 ? "99+" : item.badgeCount}
            </span>
          ) : null}
        </div>
        {!isCompact && (
          <span className="flex-1 truncate">{item.label}</span>
        )}
        {!isCompact && item.badgeCount && item.badgeCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-500 px-1.5 text-[11px] font-semibold text-white">
            {item.badgeCount > 99 ? "99+" : item.badgeCount}
          </span>
        ) : null}
      </Link>
    );
  };

  const navContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#0f2440] text-white">
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-white/10 ${isCompact ? "justify-center px-2" : "justify-between px-4"
            }`}
        >
          {isCompact ? (
            <span
              className="text-sm font-bold tracking-wider text-white"
              title="TIMELINE BUSINESSMEN SERVICES"
            >
              TBS
            </span>
          ) : (
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-wider text-white uppercase leading-tight">
                TIMELINE
              </div>
              <div className="mt-0.5 text-[10px] font-medium tracking-[0.14em] text-sky-200/85 uppercase truncate">
                BUSINESSMEN SERVICES
              </div>
            </div>
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`hidden lg:inline-flex ${isCompact ? "rotate-180" : ""} rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer`}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
          aria-label="Main navigation"
        >
          <div className="space-y-1">
            {!isCompact && (
              <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Operations
              </p>
            )}
            {visibleMainItems.map((item) =>
              renderLink(item, isCompact, isMobile)
            )}
          </div>

          <div className="space-y-1 border-t border-white/10 pt-4">
            {!isCompact && (
              <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Administration
              </p>
            )}
            {visibleAdminItems.map((item) =>
              renderLink(item, isCompact, isMobile)
            )}
          </div>
        </nav>

        {/* Bottom Admin Info + Collapse/Logout */}
        <div className="border-t border-white/10 p-3 space-y-2">
          {isCompact ? (
            <>
              <button
                type="button"
                onClick={onToggleCollapse}
                className="flex w-full items-center justify-center rounded-md p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Expand sidebar"
                title="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center rounded-md p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer disabled:pointer-events-none disabled:opacity-50"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              {admin && (
                <div className="rounded-md bg-white/5 px-2.5 py-2 text-xs">
                  <p className="truncate font-medium text-white">
                    {admin.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-300">
                    {admin.email}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                    {admin.role === "SUPER_ADMIN"
                      ? "Super Admin"
                      : "Normal Admin"}
                  </p>
                </div>
              )}
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer disabled:pointer-events-none disabled:opacity-50"
              >
                <LogOut className="h-4 w-4 text-slate-300" />
                <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-slate-200 transition-[width] duration-150 ${collapsed ? "lg:w-16" : "lg:w-64"
          }`}
      >
        {navContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 flex w-72 max-w-[82vw] flex-col shadow-xl"
            aria-label="Mobile navigation"
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
