import { Suspense } from "react";
import { asc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireRole } from "@/lib/rbac";
import { AdminStaffClient } from "./AdminStaffClient";

const STAFF_ROLES = ["doctor", "receptionist", "admin"] as const;

async function AdminStaffContent() {
  await requireRole(["admin"]);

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

  return (
    <AdminStaffClient
      initialStaff={staff.map((account) => ({
        ...account,
        createdAt: account.createdAt.toISOString(),
      }))}
    />
  );
}

export default function AdminStaffPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-xl border border-border bg-white" />
      }
    >
      <AdminStaffContent />
    </Suspense>
  );
}
