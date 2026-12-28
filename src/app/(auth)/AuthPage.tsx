import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, ROLE_DASHBOARD_PATHS } from "@/lib/rbac";
import { isGoogleOAuthEnabled } from "@/lib/auth";
import { AuthForm } from "./AuthForm";

export function AuthPage({
  mode,
  audience = "patient",
}: {
  mode: "login" | "register";
  audience?: "patient" | "staff";
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="text-sm text-slate-500">Checking your session...</p>
        </main>
      }
    >
      <AuthPageContent mode={mode} audience={audience} />
    </Suspense>
  );
}

async function AuthPageContent({
  mode,
  audience,
}: {
  mode: "login" | "register";
  audience: "patient" | "staff";
}) {
  const session = await getSession();

  if (session && !session.isMocked) {
    redirect(ROLE_DASHBOARD_PATHS[session.user.role]);
  }

  return (
    <AuthForm
      mode={mode}
      audience={audience}
      googleEnabled={audience === "patient" && isGoogleOAuthEnabled}
    />
  );
}
