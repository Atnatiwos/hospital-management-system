"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AtSign,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient, signIn, signUp } from "@/lib/auth-client";
import {
  emailSchema,
  PASSWORD_REQUIREMENTS,
  signInSchema,
  signUpSchema,
  verificationCodeSchema,
} from "@/lib/validations/auth.schema";

type AuthMode = "login" | "register";
type AuthField = "name" | "email" | "password" | "otp";
type AuthFieldErrors = Partial<Record<AuthField, string>>;

const OTP_EXPIRES_IN_SECONDS = 5 * 60;
const OTP_RESEND_WAIT_SECONDS = 60;

function getAuthFieldError(
  field: AuthField,
  value: string,
  isRegister: boolean
) {
  const validation =
    field === "name"
      ? signUpSchema.shape.name.safeParse(value)
      : field === "email"
        ? emailSchema.safeParse(value)
        : field === "password"
          ? isRegister
            ? signUpSchema.shape.password.safeParse(value)
            : signInSchema.shape.password.safeParse(value)
          : verificationCodeSchema.safeParse(value);

  return validation.success ? "" : validation.error.issues[0]?.message ?? "";
}

function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

export function AuthForm({
  mode,
  audience,
  googleEnabled,
}: {
  mode: AuthMode;
  audience: "patient" | "staff";
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [pending, setPending] = useState<
    "credentials" | "google" | "send-otp" | "verify-email" | null
  >(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [verificationNeeded, setVerificationNeeded] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [touched, setTouched] = useState<
    Partial<Record<AuthField, boolean>>
  >({});
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null);
  const [resendAllowedAt, setResendAllowedAt] = useState<number | null>(null);
  const [countdownNow, setCountdownNow] = useState<number | null>(null);

  const otpSecondsLeft =
    otpExpiresAt === null || countdownNow === null
      ? 0
      : Math.max(0, Math.ceil((otpExpiresAt - countdownNow) / 1000));
  const resendSecondsLeft =
    resendAllowedAt === null || countdownNow === null
      ? 0
      : Math.max(0, Math.ceil((resendAllowedAt - countdownNow) / 1000));

  useEffect(() => {
    if (!verificationPending) return;

    const updateCountdown = () => setCountdownNow(Date.now());
    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, [verificationPending]);

  function handleFieldBlur(field: AuthField, value: string) {
    setTouched((current) => ({ ...current, [field]: true }));
    setFieldErrors((current) => ({
      ...current,
      [field]: getAuthFieldError(field, value, isRegister),
    }));
  }

  function handleFieldChange(field: AuthField, value: string) {
    const normalizedValue =
      field === "otp" ? value.replace(/\D/g, "").slice(0, 6) : value;

    if (field === "name") setName(value);
    if (field === "email") setEmail(value);
    if (field === "password") setPassword(value);
    if (field === "otp") setOtp(normalizedValue);

    if (touched[field]) {
      setFieldErrors((current) => ({
        ...current,
        [field]: getAuthFieldError(field, normalizedValue, isRegister),
      }));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setVerificationNeeded(false);
    setVerificationPending(false);

    const validation = isRegister
      ? signUpSchema.safeParse({ name, email, password })
      : signInSchema.safeParse({ email, password });

    if (!validation.success) {
      const nextErrors: AuthFieldErrors = {};
      for (const issue of validation.error.issues) {
        switch (issue.path[0]) {
          case "name":
            nextErrors.name ??= issue.message;
            break;
          case "email":
            nextErrors.email ??= issue.message;
            break;
          case "password":
            nextErrors.password ??= issue.message;
            break;
        }
      }
      setTouched({
        name: isRegister,
        email: true,
        password: true,
      });
      setFieldErrors(nextErrors);
      return;
    }

    const validatedEmail = validation.data.email;
    const validatedPassword = validation.data.password;
    const validatedName = isRegister ? name.trim() : "";
    setFieldErrors({});
    setSubmittedEmail(validatedEmail);
    setEmail(validatedEmail);
    setPending("credentials");

    try {
      const result = isRegister
        ? await signUp.email({
            name: validatedName,
            email: validatedEmail,
            password: validatedPassword,
            callbackURL: "/auth/continue",
          })
        : await signIn.email({
            email: validatedEmail,
            password: validatedPassword,
          });

      if (result.error) {
        setError(result.error.message ?? "Authentication failed. Try again.");
        setVerificationNeeded(!isRegister && result.error.status === 403);
        return;
      }

      if (isRegister) {
        const sentAt = Date.now();
        setOtp("");
        setPassword("");
        setOtpExpiresAt(sentAt + OTP_EXPIRES_IN_SECONDS * 1000);
        setResendAllowedAt(sentAt + OTP_RESEND_WAIT_SECONDS * 1000);
        setCountdownNow(sentAt);
        setVerificationPending(true);
        setNotice(
          "If you are new, check your inbox for the code. If this email is already registered, no second account was created; sign in or reset your password."
        );
        return;
      }

      router.replace("/auth/continue");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to reach the authentication service. Try again."
      );
    } finally {
      setPending(null);
    }
  }

  async function handleVerifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const validation = verificationCodeSchema.safeParse(otp);
    if (!validation.success) {
      setTouched((current) => ({ ...current, otp: true }));
      setFieldErrors((current) => ({
        ...current,
        otp:
          validation.error.issues[0]?.message ??
          "Enter the 6-digit verification code.",
      }));
      return;
    }
    setTouched((current) => ({ ...current, otp: true }));
    setFieldErrors((current) => ({ ...current, otp: "" }));

    setPending("verify-email");

    try {
      const result = await authClient.emailOtp.verifyEmail({
        email: submittedEmail,
        otp: validation.data,
      });

      if (result.error) {
        setTouched((current) => ({ ...current, otp: true }));
        setFieldErrors((current) => ({
          ...current,
          otp: result.error.message ?? "Invalid or expired code.",
        }));
        return;
      }

      router.replace("/auth/continue");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to verify your email. Try again."
      );
    } finally {
      setPending(null);
    }
  }

  async function handleResendVerification() {
    const validation = emailSchema.safeParse(submittedEmail);
    if (!validation.success) {
      setError("Enter a valid email address first.");
      return;
    }

    setError("");
    setNotice("");
    setPending("send-otp");

    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: validation.data,
        type: "email-verification",
      });

      if (result.error) {
        setError(result.error.message ?? "Unable to send a verification code.");
        return;
      }

      const sentAt = Date.now();
      setOtp("");
      setOtpExpiresAt(sentAt + OTP_EXPIRES_IN_SECONDS * 1000);
      setResendAllowedAt(sentAt + OTP_RESEND_WAIT_SECONDS * 1000);
      setCountdownNow(sentAt);
      setVerificationPending(true);
      setFieldErrors((current) => ({ ...current, otp: "" }));
      setNotice(
        "If this address needs verification, a new code has been sent."
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to send a verification code. Try again."
      );
    } finally {
      setPending(null);
    }
  }

  async function handleGoogleSignIn() {
    setError("");
    setNotice("");
    setPending("google");

    try {
      const result = await signIn.social({
        provider: "google",
        callbackURL: "/auth/continue",
      });

      if (result.error) {
        setError(result.error.message ?? "Google sign-in failed. Try again.");
        setPending(null);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to start Google sign-in. Try again."
      );
      setPending(null);
    }
  }

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teal-100/80 via-slate-50 to-white"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 -z-10 size-80 rounded-full bg-teal-200/40 blur-3xl motion-safe:animate-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-28 -z-10 size-96 rounded-full bg-cyan-100/70 blur-3xl"
      />

      <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/80 bg-white/95 p-6 shadow-[0_24px_80px_-32px_rgba(15,118,110,0.35)] ring-1 ring-slate-200/70 backdrop-blur-xl sm:p-9">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm shadow-teal-900/20">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              CareGrid <span className="font-medium text-teal-700">HMS</span>
            </span>
          </Link>
          <span className="rounded-full border border-teal-100 bg-teal-50 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-teal-800">
            SECURE PORTAL
          </span>
        </div>

        <div className="mt-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[1.75rem]">
            {verificationPending
              ? "Verify your email"
              : isRegister
                ? "Create your patient account"
                : audience === "staff"
                  ? "Staff sign in"
                  : "Patient sign in"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {verificationPending
              ? `Enter the 6-digit code sent to ${submittedEmail}.`
              : isRegister
                ? "Create an account to manage your care and appointments."
                : audience === "staff"
                  ? "For doctors, receptionists, and administrators. Sign in with the account issued by your hospital."
                  : "Sign in to manage your care and appointments."}
          </p>
        </div>

        {audience === "staff" && (
          <p className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-3.5 py-3 text-sm leading-5 text-teal-900">
            Staff accounts are managed by your hospital administrator. Public
            registration is for patients only.
          </p>
        )}

        {googleEnabled && !verificationPending && (
          <>
            <Button
              type="button"
              variant="outline"
              className="mt-6 h-11 w-full rounded-xl border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
              disabled={pending !== null}
              onClick={handleGoogleSignIn}
            >
              <GoogleIcon />
              {pending === "google" ? "Connecting..." : "Continue with Google"}
            </Button>
            <div className="my-5 flex items-center gap-3 text-[10px] font-semibold tracking-[0.15em] text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              OR CONTINUE WITH EMAIL
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )}

        <form
          className="space-y-5"
          noValidate
          onSubmit={verificationPending ? handleVerifyEmail : handleSubmit}
        >
          {verificationPending ? (
            <div className="space-y-2">
              <Label
                htmlFor="otp"
                className="text-sm font-semibold text-slate-800"
              >
                Verification code
              </Label>
              <div className="relative rounded-xl focus-within:ring-2 focus-within:ring-teal-600/30 focus-within:ring-offset-2">
                <div
                  aria-hidden="true"
                  className="grid grid-cols-6 gap-2"
                >
                  {Array.from({ length: 6 }, (_, index) => (
                    <span
                      key={index}
                      className={`flex h-12 items-center justify-center rounded-xl border text-lg font-semibold tabular-nums transition-all duration-200 ${
                        fieldErrors.otp
                          ? "border-red-300 bg-red-50 text-red-700"
                          : otp[index]
                            ? "scale-[1.03] border-teal-600 bg-teal-50 text-teal-900 shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-300"
                      } ${
                        index === otp.length && otp.length < 6
                          ? "motion-safe:animate-pulse"
                          : ""
                      }`}
                    >
                      {otp[index] ?? ""}
                    </span>
                  ))}
                </div>
                <Input
                  id="otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(event) =>
                    handleFieldChange("otp", event.target.value)
                  }
                  onBlur={() => handleFieldBlur("otp", otp)}
                  aria-label="Six-digit verification code"
                  aria-invalid={Boolean(fieldErrors.otp)}
                  aria-describedby={
                    fieldErrors.otp ? "otp-error otp-hint" : "otp-hint"
                  }
                  className={`absolute inset-0 z-10 h-full w-full cursor-text border-0 bg-transparent p-0 text-transparent opacity-0 shadow-none caret-transparent focus-visible:ring-0 ${
                    fieldErrors.otp ? "border-red-400" : ""
                  }`}
                />
              </div>
              <InlineFieldError id="otp-error" message={fieldErrors.otp} />
              <p
                id="otp-hint"
                aria-live="polite"
                className={`text-xs ${
                  otpSecondsLeft > 0 ? "text-slate-500" : "text-amber-700"
                }`}
              >
                {otpSecondsLeft > 0
                  ? `Code expires in ${formatCountdown(otpSecondsLeft)}.`
                  : "This code has expired. Request a new one."}{" "}
                {resendSecondsLeft > 0 &&
                  `Resend available in ${formatCountdown(resendSecondsLeft)}.`}
              </p>
            </div>
          ) : (
            <>
              {isRegister && (
                <div className="space-y-2">
                  <Label
                    htmlFor="name"
                    className="text-sm font-semibold text-slate-800"
                  >
                    Full name
                  </Label>
                  <div className="relative">
                    <UserRound
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                    />
                    <Input
                      id="name"
                      name="name"
                      autoComplete="name"
                      value={name}
                      onChange={(event) =>
                        handleFieldChange("name", event.target.value)
                      }
                      onBlur={() => handleFieldBlur("name", name)}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={
                        fieldErrors.name ? "name-error" : undefined
                      }
                      className={`h-11 rounded-xl pl-10 focus-visible:border-teal-600 ${
                        fieldErrors.name
                          ? "border-red-400"
                          : "border-slate-200"
                      }`}
                    />
                  </div>
                  <InlineFieldError
                    id="name-error"
                    message={fieldErrors.name}
                  />
                </div>
              )}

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
                    onChange={(event) =>
                      handleFieldChange("email", event.target.value)
                    }
                    onBlur={() => handleFieldBlur("email", email)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={
                      fieldErrors.email ? "email-error" : undefined
                    }
                    className={`h-11 rounded-xl pl-10 focus-visible:border-teal-600 ${
                      fieldErrors.email
                        ? "border-red-400"
                        : "border-slate-200"
                    }`}
                  />
                </div>
                <InlineFieldError
                  id="email-error"
                  message={fieldErrors.email}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="password"
                    className="text-sm font-semibold text-slate-800"
                  >
                    Password
                  </Label>
                  {!isRegister && (
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-teal-700 transition-colors hover:text-teal-900 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <LockKeyhole
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                  />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(event) =>
                      handleFieldChange("password", event.target.value)
                    }
                    onBlur={() => handleFieldBlur("password", password)}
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
                <InlineFieldError
                  id="password-error"
                  message={fieldErrors.password}
                />
                {isRegister && (
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-xs">
                    {PASSWORD_REQUIREMENTS.map((requirement) => {
                      const isMet = requirement.isMet(password);
                      return (
                        <li
                          key={requirement.id}
                          className={`flex items-center gap-1.5 ${
                            isMet ? "text-teal-700" : "text-slate-500"
                          }`}
                        >
                          <Check
                            aria-hidden="true"
                            className={`size-3.5 shrink-0 ${
                              isMet ? "opacity-100" : "opacity-30"
                            }`}
                          />
                          {requirement.label}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-3 text-sm text-teal-900"
            >
              {notice}
            </p>
          )}

          {(verificationNeeded || verificationPending) && (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full rounded-xl border-slate-200"
              disabled={pending !== null || resendSecondsLeft > 0}
              onClick={handleResendVerification}
            >
              {pending === "send-otp"
                ? "Sending code..."
                : resendSecondsLeft > 0
                  ? `Resend code in ${formatCountdown(resendSecondsLeft)}`
                  : "Resend code"}
            </Button>
          )}

          <Button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-700 font-semibold shadow-sm shadow-teal-900/15 transition-all hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-md"
            disabled={
              pending !== null ||
              (verificationPending && otpSecondsLeft === 0)
            }
          >
            {pending === "credentials"
              ? "Please wait..."
              : pending === "verify-email"
                ? "Verifying..."
                : verificationPending
                  ? "Verify email"
                  : isRegister
                    ? "Create account"
                    : "Sign in"}
          </Button>
        </form>

        {!verificationPending && (
          <p className="mt-7 text-center text-sm text-slate-600">
            {isRegister
              ? "Already have an account?"
              : audience === "staff"
                ? "Are you a patient?"
                : "New to CareGrid?"}{" "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-semibold text-teal-700 transition-colors hover:text-teal-900 hover:underline"
            >
              {isRegister
                ? "Sign in"
                : audience === "staff"
                  ? "Create a patient account"
                  : "Create an account"}
            </Link>
          </p>
        )}
        {verificationPending && (
          <p className="mt-6 text-center text-sm text-slate-600">
            Already verified?{" "}
            <Link
              href="/login"
              className="font-semibold text-teal-700 transition-colors hover:text-teal-900 hover:underline"
            >
              Sign in
            </Link>
          </p>
        )}
      </section>
    </main>
  );
}

function InlineFieldError({
  id,
  message,
}: {
  id: string;
  message?: string;
}) {
  if (!message) return null;

  return (
    <p
      id={id}
      aria-live="polite"
      className="mt-1 text-xs font-medium text-red-700"
    >
      {message}
    </p>
  );
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className="size-[18px] shrink-0"
    >
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.5H5.8v5.3A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"
      />
      <path
        fill="#EA4335"
        d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"
      />
    </svg>
  );
}
