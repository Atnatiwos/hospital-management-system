import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, ROLE_DASHBOARD_PATHS } from "@/lib/rbac";

export default function AuthContinuePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-slate-500">Opening your workspace...</p>
        </main>
      }
    >
      <ContinueToDashboard />
    </Suspense>
  );
}

async function ContinueToDashboard() {
  const session = await getSession();

  if (!session) {
    return redirect("/login");
  }

  return redirect(ROLE_DASHBOARD_PATHS[session.user.role]);
}
