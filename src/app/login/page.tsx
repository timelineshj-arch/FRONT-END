"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { parseApiError } from "@/services/api";
import { Button } from "@/components/ui/Button";

const loginFormSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export default function LoginPage() {
  const { admin, isLoading, login } = useAuth();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    if (!isLoading && admin) {
      router.replace("/");
    }
  }, [admin, isLoading, router]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      router.replace("/");
    } catch (err) {
      const parsed = parseApiError(
        err,
        "Invalid email or password. Please try again."
      );
      if (parsed.fieldErrors.email) {
        setError("email", { message: parsed.fieldErrors.email });
      }
      if (parsed.fieldErrors.password) {
        setError("password", { message: parsed.fieldErrors.password });
      }
      setServerError(parsed.message);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#f8fafc] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        {/* Clean Text-Based Corporate Brand Header */}
        <div className="mb-6 text-center">
          <div className="text-xl font-bold tracking-wider text-[#0f2440] uppercase">
            TIMELINE
          </div>
          <div className="mt-0.5 text-xs font-semibold tracking-[0.18em] text-[#0284c7] uppercase">
            BUSINESSMEN SERVICES
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Internal Operations & Management Portal
          </p>
        </div>

        <div className="rounded-md border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-5">
            <h1 className="text-lg font-semibold text-slate-900">
              Sign in to your account
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Enter your administrator credentials to continue.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                  placeholder="admin@timelinebusinessmen.com"
                  className={`block w-full rounded-md border bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                    errors.email ? "border-rose-500" : "border-slate-300"
                  }`}
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  {...register("password")}
                  placeholder="Enter your password"
                  className={`block w-full rounded-md border bg-white py-2 pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 focus:outline-[#0284c7] ${
                    errors.password ? "border-rose-500" : "border-slate-300"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </div>

        <p className="mt-5 text-center text-[11px] text-slate-400">
          &copy; {new Date().getFullYear()} TIMELINE BUSINESSMEN SERVICES.
          Authorized personnel only.
        </p>
      </div>
    </div>
  );
}
