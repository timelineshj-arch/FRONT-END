"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { authService } from "@/services/auth.service";
import { parseApiError, pickUnmappedErrors } from "@/services/api";
import { AdminUser } from "@/types/system";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { ToastMessage } from "@/types/work";

function ProfileForm({
  admin,
  onSuccess,
  onError,
}: {
  admin: AdminUser;
  onSuccess: () => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(admin.name);
  const [email, setEmail] = useState(admin.email);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (name.trim().length < 2) {
      local.name = "Name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      local.email = "Please enter a valid email address.";
    }
    if (Object.keys(local).length > 0) {
      setFieldErrors(local);
      setGeneralError(null);
      return;
    }

    setSavingProfile(true);
    setFieldErrors({});
    setGeneralError(null);
    try {
      await authService.updateProfile({ name, email });
      await onSuccess();
    } catch (err) {
      const parsed = parseApiError(err, "Failed to update profile.");
      setFieldErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, ["name", "email"]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        const msg = unmapped[0] ?? parsed.message;
        setGeneralError(msg);
        if (parsed.kind !== "validation") onError(msg);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveProfile}
      noValidate
      className="space-y-4 rounded-md border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">My Profile</h2>
        <p className="text-xs text-slate-500">
          Role:{" "}
          <strong className="text-slate-700">
            {admin.role === "SUPER_ADMIN" ? "Super Admin" : "Normal Admin"}
          </strong>
        </p>
      </div>
      {generalError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {generalError}
        </div>
      )}
      <Input
        label="Full Name"
        required
        value={name}
        error={fieldErrors.name}
        onChange={(e) => {
          setName(e.target.value);
          clearFieldError("name");
        }}
      />
      <Input
        label="Email Address"
        type="email"
        required
        value={email}
        error={fieldErrors.email}
        onChange={(e) => {
          setEmail(e.target.value);
          clearFieldError("email");
        }}
      />
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={savingProfile}>
          {savingProfile ? "Saving..." : "Save Profile"}
        </Button>
      </div>
    </form>
  );
}

function ProfilePageContent() {
  const { admin, refreshAdmin, logout } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab =
    searchParams.get("tab") === "password" ? "password" : "profile";

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdErrors, setPwdErrors] = useState<Record<string, string>>({});
  const [pwdGeneralError, setPwdGeneralError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const clearPwdError = (key: string) => {
    setPwdErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const pushToast = (toast: Omit<ToastMessage, "id">) => {
    const id = `toast_${Date.now()}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!currentPassword) {
      local.currentPassword = "Current password is required.";
    }
    if (newPassword.length < 8) {
      local.newPassword = "New password must be at least 8 characters.";
    }
    if (newPassword !== confirmPassword) {
      local.confirmPassword = "Passwords do not match.";
    }
    if (Object.keys(local).length > 0) {
      setPwdErrors(local);
      setPwdGeneralError(null);
      return;
    }

    setSavingPassword(true);
    setPwdErrors({});
    setPwdGeneralError(null);
    try {
      await authService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      pushToast({
        type: "success",
        title: "Password changed",
        description: "Please sign in again with your new password.",
      });
      await logout();
      router.replace("/login");
    } catch (err) {
      const parsed = parseApiError(err, "Failed to change password.");
      setPwdErrors(parsed.fieldErrors);
      const unmapped = pickUnmappedErrors(parsed.fieldErrors, [
        "currentPassword",
        "newPassword",
        "confirmPassword",
      ]);
      if (unmapped.length > 0 || Object.keys(parsed.fieldErrors).length === 0) {
        const msg = unmapped[0] ?? parsed.message;
        setPwdGeneralError(msg);
        if (parsed.kind !== "validation") {
          pushToast({
            type: "error",
            title: "Failed to change password",
            description: msg,
          });
        }
      }
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppShell
      title="Administration"
      description="Manage your profile details and account password."
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => router.replace("/profile")}
            className={`rounded px-4 py-1.5 text-sm font-medium cursor-pointer ${
              activeTab === "profile"
                ? "bg-[#0f2440] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            My Profile
          </button>
          <button
            type="button"
            onClick={() => router.replace("/profile?tab=password")}
            className={`rounded px-4 py-1.5 text-sm font-medium cursor-pointer ${
              activeTab === "password"
                ? "bg-[#0f2440] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Change Password
          </button>
        </div>

        {activeTab === "profile" && admin ? (
          <ProfileForm
            key={`${admin.id}-${admin.updated_date}`}
            admin={admin}
            onSuccess={async () => {
              await refreshAdmin();
              pushToast({
                type: "success",
                title: "Profile updated successfully",
              });
            }}
            onError={(msg) =>
              pushToast({
                type: "error",
                title: "Failed to update profile",
                description: msg,
              })
            }
          />
        ) : (
          <form
            onSubmit={handleChangePassword}
            noValidate
            className="space-y-4 rounded-md border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Change Password
              </h2>
              <p className="text-xs text-slate-500">
                You will be signed out after updating your password.
              </p>
            </div>
            {pwdGeneralError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {pwdGeneralError}
              </div>
            )}
            <Input
              label="Current Password"
              type="password"
              required
              value={currentPassword}
              error={pwdErrors.currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                clearPwdError("currentPassword");
              }}
            />
            <Input
              label="New Password"
              type="password"
              required
              minLength={8}
              value={newPassword}
              error={pwdErrors.newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                clearPwdError("newPassword");
              }}
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              error={pwdErrors.confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearPwdError("confirmPassword");
              }}
            />
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={savingPassword}>
                {savingPassword ? "Updating..." : "Update Password"}
              </Button>
            </div>
          </form>
        )}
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

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfilePageContent />
    </Suspense>
  );
}
