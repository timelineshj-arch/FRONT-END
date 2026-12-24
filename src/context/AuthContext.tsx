"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminUser } from "@/types/system";
import { authService } from "@/services/auth.service";
import { notificationService } from "@/services/notification.service";
import { hasAnyPermission, hasPermission, Permission } from "@/lib/permissions";

interface AuthContextValue {
  admin: AdminUser | null;
  isLoading: boolean;
  unreadNotificationsCount: number;
  login: (email: string, password: string) => Promise<AdminUser>;
  logout: () => Promise<void>;
  refreshAdmin: () => Promise<AdminUser | null>;
  refreshUnreadCount: () => Promise<void>;
  can: (permission: Permission) => boolean;
  canAny: (...permissions: Permission[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();

  const refreshUnreadCount = useCallback(async () => {
    try {
      const summary = await notificationService.summary();
      setUnreadNotificationsCount(summary.unreadCount);
    } catch {
      // Ignore if user lacks notifications.view or session expired
    }
  }, []);

  const refreshAdmin = useCallback(async (): Promise<AdminUser | null> => {
    try {
      const res = await authService.me();
      setAdmin(res.admin);
      setUnreadNotificationsCount(res.unreadNotificationsCount);
      return res.admin;
    } catch {
      setAdmin(null);
      setUnreadNotificationsCount(0);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await authService.me();
        if (!active) return;
        setAdmin(res.admin);
        setUnreadNotificationsCount(res.unreadNotificationsCount);
      } catch {
        if (active) {
          setAdmin(null);
          setUnreadNotificationsCount(0);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoading && !admin && pathname !== "/login") {
      router.replace("/login");
    }
  }, [admin, isLoading, pathname, router]);

  const login = useCallback(
    async (email: string, password: string): Promise<AdminUser> => {
      const loggedIn = await authService.login(email, password);
      setAdmin(loggedIn);
      if (hasPermission(loggedIn, "notifications.view")) {
        void notificationService
          .summary()
          .then((s) => setUnreadNotificationsCount(s.unreadCount))
          .catch(() => undefined);
      }
      return loggedIn;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setAdmin(null);
      setUnreadNotificationsCount(0);
      router.replace("/login");
    }
  }, [router]);

  const can = useCallback(
    (permission: Permission) => hasPermission(admin, permission),
    [admin]
  );

  const canAny = useCallback(
    (...permissions: Permission[]) => hasAnyPermission(admin, permissions),
    [admin]
  );

  return (
    <AuthContext.Provider
      value={{
        admin,
        isLoading,
        unreadNotificationsCount,
        login,
        logout,
        refreshAdmin,
        refreshUnreadCount,
        can,
        canAny,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
