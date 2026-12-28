import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { session, user } from "@/db/schema";
import { requireApiRole } from "@/lib/rbac";
import { staffAccountUpdateSchema } from "@/lib/validations/auth.schema";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiRole(["admin"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = staffAccountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Check the staff account changes and try again.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { id } = await params;
  const result = await db.transaction(async (tx) => {
    const adminRows = await tx
      .select({ id: user.id, banned: user.banned })
      .from(user)
      .where(eq(user.role, "admin"))
      .orderBy(asc(user.id))
      .for("update");
    const [target] = await tx
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        banned: user.banned,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.id, id))
      .for("update")
      .limit(1);

    if (!target || target.role === "patient") {
      return { kind: "not-found" as const };
    }

    const nextRole = parsed.data.role ?? target.role;
    const nextActive = parsed.data.active ?? !target.banned;
    const isRemovingLastAdminAccess =
      target.role === "admin" &&
      !target.banned &&
      (nextRole !== "admin" || !nextActive);

    if (
      target.id === authResult.session.user.id &&
      (nextRole !== "admin" || !nextActive)
    ) {
      return { kind: "self-lockout" as const };
    }

    if (
      isRemovingLastAdminAccess &&
      adminRows.filter((adminAccount) => !adminAccount.banned).length <= 1
    ) {
      return { kind: "last-admin" as const };
    }

    const accessChanged =
      target.role !== nextRole || target.banned !== !nextActive;
    const [updated] = await tx
      .update(user)
      .set({
        name: parsed.data.name ?? target.name,
        phone:
          parsed.data.phone === undefined
            ? target.phone
            : parsed.data.phone || null,
        role: nextRole,
        banned: !nextActive,
        banReason: nextActive ? null : "Access deactivated by an administrator",
        updatedAt: new Date(),
      })
      .where(eq(user.id, target.id))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        banned: user.banned,
        createdAt: user.createdAt,
      });

    if (accessChanged) {
      await tx.delete(session).where(eq(session.userId, target.id));
    }

    return { kind: "updated" as const, staff: updated };
  });

  if (result.kind === "not-found") {
    return NextResponse.json(
      { error: "Staff account was not found." },
      { status: 404 }
    );
  }
  if (result.kind === "self-lockout") {
    return NextResponse.json(
      { error: "You cannot deactivate or remove your own administrator role." },
      { status: 409 }
    );
  }
  if (result.kind === "last-admin") {
    return NextResponse.json(
      { error: "At least one active administrator account must remain." },
      { status: 409 }
    );
  }

  return NextResponse.json({ staff: result.staff });
}
