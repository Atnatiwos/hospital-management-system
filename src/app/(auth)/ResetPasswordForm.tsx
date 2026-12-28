"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import {
  PASSWORD_REQUIREMENTS,
  resetPasswordSchema,
} from "@/lib/validations/auth.schema";

type ResetField = "password" | "confirmPassword";
type ResetFieldErrors = Partial<Record<ResetField, string>>;

function getResetFieldErrors(password: string, confirmPassword: string) {
  const validation = resetPasswordSchema.safeParse({
    password,
    confirmPassword,
  });
  const errors: ResetFieldErrors = {};

  if (!validation.success) {
    for (const issue of validation.error.issues) {
      if (
        (issue.path[0] === "password" ||
          issue.path[0] === "confirmPassword") &&
        !errors[issue.path[0]]
      ) {
        errors[issue.path[0]] = issue.message;
      }
    }
  }

  return errors;
}

export function ResetPasswordForm({
  token,
  invalidLink,
}: {
  token: string | null;
  invalidLink: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [touched, setTouched] = useState<
    Partial<Record<ResetField, boolean>>
  >({});

  function refreshFieldErrors(
    nextPassword: string,
    nextConfirmPassword: string,
    nextTouched = touched
  ) {
    const errors = getResetFieldErrors(nextPassword, nextConfirmPassword);
    setFieldErrors({
      ...(nextTouched.password
        ? { password: errors.password ?? "" }
        : {}),
      ...(nextTouched.confirmPassword
        ? { confirmPassword: errors.confirmPassword ?? "" }
        : {}),
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validation = resetPasswordSchema.safeParse({
      password,
      confirmPassword,
    });

    if (!validation.success) {
      const errors = getResetFieldErrors(password, confirmPassword);
      setTouched({ password: true, confirmPassword: true });
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    if (!token) {
      setError("This reset link is invalid or expired. Request a new one.");
      return;
    }

    setPending(true);
    try {
      const result = await authClient.resetPassword({
        newPassword: validation.data.password,
        token,
      });

      if (result.error) {
        setError(
          result.error.message ?? "Unable to reset your password. Try again."
        );
        return;
      }

      setComplete(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to reset your password. Try again."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teal-100/80 via-slate-50 to-white"
      />
      <section className="relative w-full max-w-md rounded-3xl border border-white/80 bg-white/95 p-6 shadow-[0_24px_80px_-32px_rgba(15,118,110,0.35)] ring-1 ring-slate-200/70 backdrop-blur-xl sm:p-9">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-teal-700 text-white">
            <ShieldCheck aria-hidden="true" className="size-5" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">
            CareGrid <span className="font-medium text-teal-700">HMS</span>
          </span>
        </Link>
        <h1 className="mt-8 text-2xl font-bold tracking-tight text-slate-950">
          Choose a new password
        </h1>

        {complete ? (
          <>
            <p
              role="status"
              className="mt-4 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900"
            >
              Your password has been changed. Sign in with your new password.
            </p>
            <Button asChild className="mt-5 w-full">
              <Link href="/login">Go to sign in</Link>
            </Button>
          </>
        ) : invalidLink || !token ? (
          <>
            <p className="mt-3 text-sm text-slate-600">
              This password reset link is invalid or expired.
            </p>
            <Button asChild className="mt-5 w-full">
              <Link href="/forgot-password">Request another reset link</Link>
            </Button>
          </>
        ) : (
          <form
            className="mt-6 space-y-5"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="space-y-2">
              <Label
                htmlFor="password"
                className="text-sm font-semibold text-slate-800"
              >
                New password
              </Label>
              <div className="relative">
                <LockKeyhole
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPassword(value);
                    if (touched.password || touched.confirmPassword) {
                      refreshFieldErrors(value, confirmPassword);
                    }
                  }}
                  onBlur={() => {
                    const nextTouched = { ...touched, password: true };
                    setTouched(nextTouched);
                    refreshFieldErrors(password, confirmPassword, nextTouched);
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password ? "password-error" : undefined
                  }
                  className={`h-11 rounded-xl pl-10 pr-12 focus-visible:border-teal-600 ${
                    fieldErrors.password
                      ? "border-red-400"
                      : "border-slate-200"
                  }`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="size-4" />
                  ) : (
                    <Eye aria-hidden="true" className="size-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  id="password-error"
                  aria-live="polite"
                  className="mt-1 text-xs font-medium text-red-700"
                >
                  {fieldErrors.password}
                </p>
              )}
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-xs">
                {PASSWORD_REQUIREMENTS.map((requirement) => (
                  <li
                    key={requirement.id}
                    className="flex items-center gap-1.5 text-slate-500"
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-teal-600"
                    />
                    {requirement.label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <Label
                htmlFor="confirmPassword"
                className="text-sm font-semibold text-slate-800"
              >
                Confirm new password
              </Label>
              <div className="relative">
                <LockKeyhole
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => {
                    const value = event.target.value;
                    setConfirmPassword(value);
                    if (touched.password || touched.confirmPassword) {
                      refreshFieldErrors(password, value);
                    }
                  }}
                  onBlur={() => {
                    const nextTouched = {
                      ...touched,
                      confirmPassword: true,
                    };
                    setTouched(nextTouched);
                    refreshFieldErrors(password, confirmPassword, nextTouched);
                  }}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword
                      ? "confirm-password-error"
                      : undefined
                  }
                  className={`h-11 rounded-xl pl-10 pr-12 focus-visible:border-teal-600 ${
                    fieldErrors.confirmPassword
                      ? "border-red-400"
                      : "border-slate-200"
                  }`}
                />
                <button
                  type="button"
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirmation password"
                      : "Show confirmation password"
                  }
                  aria-pressed={showConfirmPassword}
                  onClick={() =>
                    setShowConfirmPassword((visible) => !visible)
                  }
                  className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  {showConfirmPassword ? (
                    <EyeOff aria-hidden="true" className="size-4" />
                  ) : (
                    <Eye aria-hidden="true" className="size-4" />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword && (
                <p
                  id="confirm-password-error"
                  aria-live="polite"
                  className="mt-1 text-xs font-medium text-red-700"
                >
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <Button
              type="submit"
              className="h-11 w-full rounded-xl bg-teal-700 font-semibold hover:bg-teal-800"
              disabled={pending}
            >
              {pending ? "Updating..." : "Update password"}
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}
