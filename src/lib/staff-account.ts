import "server-only";
import { auth } from "@/lib/auth";

export async function sendStaffPasswordLink(email: string) {
  const resetPageURL = new URL(
    "/reset-password",
    process.env.NEXT_PUBLIC_APP_URL ??
      process.env.BETTER_AUTH_URL ??
      "http://localhost:3000"
  ).toString();

  await auth.api.requestPasswordReset({
    body: {
      email,
      redirectTo: resetPageURL,
    },
  });
}
