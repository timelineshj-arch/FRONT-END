"use client";

import React from "react";
import { MenuIcon, PlusIcon } from "@/components/ui/Icons";
import { Button } from "@/components/ui/Button";

interface HeaderProps {
  onOpenMobileMenu: () => void;
  onOpenAddWork: () => void;
}

export function Header({ onOpenMobileMenu, onOpenAddWork }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
            aria-label="Open navigation menu"
          >
            <MenuIcon className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-[#0f172a] sm:text-xl">
                Work Tracker
              </h1>
            </div>
            <p className="truncate text-xs text-slate-500 sm:text-sm">
              Manage and track company works.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={onOpenAddWork}
          className="shrink-0"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Add Work</span>
        </Button>
      </div>
    </header>
  );
}
