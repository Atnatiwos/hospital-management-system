"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AtSign, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { emailSchema } from "@/lib/validations/auth.schema";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validation = emailSchema.safeParse(email);
    if (!validation.success) {
      setEmailTouched(true);
      setEmailError(validation.error.issues[0]?.message ?? "Enter a valid email.");
      return;
    }

    setEmailError("");
    setEmail(validation.data);
    setPending(true);
    try {
      const result = await authClient.requestPasswordReset({
        email: validation.data,
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (result.error) {
        setError(
          result.error.message ?? "Unable to request a password reset."
        );
        return;
      }

      setSubmitted(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to request a password reset. Try again."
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
          Reset your password
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter your account email and we&apos;ll send a reset link if it is
          registered.
        </p>

        {submitted ? (
          <p
            role="status"
            className="mt-6 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900"
          >
            If an account uses that address, a password reset link has been
            sent.
          </p>
        ) : (
          <form
            className="mt-6 space-y-5"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="text-sm font-semibold text-slate-800"
              >
                Email address
              </Label>
              <div className="relative">
                <AtSign
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    const value = event.target.value;
                    setEmail(value);
                    if (emailTouched) {
                      const result = emailSchema.safeParse(value);
                      setEmailError(
                        result.success
                          ? ""
                          : result.error.issues[0]?.message ??
                              "Enter a valid email address."
                      );
                    }
                  }}
                  onBlur={() => {
                    setEmailTouched(true);
                    const result = emailSchema.safeParse(email);
                    setEmailError(
                      result.success
                        ? ""
                        : result.error.issues[0]?.message ??
                            "Enter a valid email address."
                    );
                  }}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? "email-error" : undefined}
                  className={`h-11 rounded-xl pl-10 focus-visible:border-teal-600 ${
                    emailError ? "border-red-400" : "border-slate-200"
                  }`}
                />
              </div>
              {emailError && (
                <p
                  id="email-error"
                  aria-live="polite"
                  className="mt-1 text-xs font-medium text-red-700"
                >
                  {emailError}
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
              {pending ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
