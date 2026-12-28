import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireApiRole } from "@/lib/rbac";
import { sendStaffPasswordLink } from "@/lib/staff-account";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiRole(["admin"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;
  const [account] = await db
    .select({ email: user.email, role: user.role })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);

  if (!account || account.role === "patient") {
    return NextResponse.json(
      { error: "Staff account was not found." },
      { status: 404 }
    );
  }

  await sendStaffPasswordLink(account.email);

  return NextResponse.json({ success: true });
}
