"use client";

import React from "react";
import {
  ClipboardListIcon,
  CloseIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
} from "@/components/ui/Icons";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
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
              <CloseIcon className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              {isCompact ? <PanelLeftCloseIcon className="h-4 w-4 rotate-180" /> : <PanelLeftCloseIcon className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          className="flex-1 space-y-1 px-2.5 py-4"
          aria-label="Main navigation"
        >
          {!isCompact && (
            <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Operations
            </p>
          )}
          <a
            href="#work-tracker"
            onClick={(e) => {
              e.preventDefault();
              if (isMobile) onCloseMobile();
            }}
            className={`flex items-center gap-3 rounded-md bg-white/12 text-sm font-medium text-white transition-colors ${isCompact ? "justify-center px-2 py-2.5" : "px-3 py-2.5"
              }`}
            aria-current="page"
            title="Work Tracker"
          >
            <ClipboardListIcon className="h-4 w-4 shrink-0 text-sky-300" />
            {!isCompact && <span>Work Tracker</span>}
          </a>
        </nav>

        {/* Bottom Collapse Toggle (when collapsed on desktop) / Subtle Footer */}
        <div className="border-t border-white/10 p-3">
          {isCompact ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex w-full items-center justify-center rounded-md p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpenIcon className="h-4 w-4" />
            </button>
          ) : (
            <div className="px-1 text-[11px] leading-relaxed text-slate-300/80">
              <p className="font-medium text-slate-200">
                TIMELINE BUSINESSMEN SERVICES
              </p>
              <p className="mt-0.5 text-slate-400">Work Operations Portal</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:shrink-0 lg:flex-col border-r border-slate-200 transition-[width] duration-150 ${collapsed ? "lg:w-16" : "lg:w-64"
          }`}
      >
        {navContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 flex w-72 max-w-[80vw] flex-col shadow-xl"
            aria-label="Mobile navigation"
          >
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
