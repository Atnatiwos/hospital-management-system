import { eq, sql } from "drizzle-orm";
import { db, pgClient } from "@/db";
import { user } from "@/db/schema";
import { emailSchema } from "@/lib/validations/auth.schema";

type StaffRole = "admin" | "receptionist";

async function promoteUser() {
  const [emailArgument, roleArgument, ...extraArguments] =
    process.argv.slice(2);

  if (
    !emailArgument ||
    (roleArgument !== "admin" && roleArgument !== "receptionist") ||
    extraArguments.length > 0
  ) {
    throw new Error(
      "Usage: db:promote-user -- <verified-user-email> <admin|receptionist>"
    );
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL before promoting a user.");
  }

  const parsedEmail = emailSchema.safeParse(emailArgument);
  if (!parsedEmail.success) {
    throw new Error("Provide a valid email address.");
  }

  const email = parsedEmail.data;
  const [targetUser] = await db
    .select({ id: user.id, emailVerified: user.emailVerified })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);

  if (!targetUser) {
    throw new Error("No account with that email address exists.");
  }

  if (!targetUser.emailVerified) {
    throw new Error("The account must verify its email before promotion.");
  }

  const role: StaffRole = roleArgument;
  await db
    .update(user)
    .set({ role, updatedAt: new Date() })
    .where(eq(user.id, targetUser.id));

  console.log(`Assigned the ${role} role to the verified account.`);
}

promoteUser()
  .catch((error: unknown) => {
    console.error(
      "Could not promote the account:",
      error instanceof Error ? error.message : "Unknown error."
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await pgClient.end();
  });
