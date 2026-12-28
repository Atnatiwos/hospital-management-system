import { NextRequest, NextResponse } from "next/server";
import { asc, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireApiRole } from "@/lib/rbac";
import { sendStaffPasswordLink } from "@/lib/staff-account";
import { staffAccountSchema } from "@/lib/validations/auth.schema";

const STAFF_ROLES = ["doctor", "receptionist", "admin"] as const;

export async function GET() {
  const authResult = await requireApiRole(["admin"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const staff = await db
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
    .where(inArray(user.role, STAFF_ROLES))
    .orderBy(asc(user.name));

  return NextResponse.json({ staff });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiRole(["admin"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = staffAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Check the staff account details and try again.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { name, email, phone, role } = parsed.data;

  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);

  if (existingUser) {
    return NextResponse.json(
      { error: "An account already exists for this email address." },
      { status: 409 }
    );
  }

  const created = await auth.api.createUser({
    body: {
      email,
      name,
      role,
      data: {
        ...(phone ? { phone } : {}),
      },
    },
  });

  await sendStaffPasswordLink(email);

  return NextResponse.json(
    {
      staff: {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
        phone: phone ?? null,
        role: created.user.role,
        banned: false,
        createdAt: created.user.createdAt,
      },
    },
    { status: 201 }
  );
}
