import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin, emailOTP, jwt } from "better-auth/plugins";
import { defaultAc, userAc } from "better-auth/plugins/admin/access";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendAuthEmailAfterResponse } from "@/lib/auth-email";
import { passwordSchema } from "@/lib/validations/auth.schema";

const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const isProductionRuntime =
  process.env.NODE_ENV === "production" && !isBuildPhase;
const buildOnlySecret =
  "build-only-secret-never-use-for-authentication-32chars";
const secret =
  process.env.BETTER_AUTH_SECRET ??
  (isBuildPhase ? buildOnlySecret : undefined);

if (
  !secret ||
  secret.length < 32 ||
  (secret === buildOnlySecret && !isBuildPhase)
) {
  throw new Error(
    "Set BETTER_AUTH_SECRET to a unique value of at least 32 characters in every environment."
  );
}

function getProductionOrigin(value: string, variableName: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${variableName} must be a valid HTTPS origin in production.`);
  }

  const isLoopbackHttp =
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

  if (
    (url.protocol !== "https:" && !isLoopbackHttp) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      `${variableName} must be an HTTPS origin in production (HTTP is allowed only for loopback development).`
    );
  }

  return url.origin;
}

const configuredBaseURL = process.env.BETTER_AUTH_URL;
if (isProductionRuntime && !configuredBaseURL) {
  throw new Error("Set BETTER_AUTH_URL to the public HTTPS origin in production.");
}

if (isBuildPhase && !process.env.NEXT_PUBLIC_APP_URL) {
  throw new Error(
    "Set NEXT_PUBLIC_APP_URL before building so the browser auth client uses the deployed origin."
  );
}

const baseURL =
  isProductionRuntime && configuredBaseURL
    ? getProductionOrigin(configuredBaseURL, "BETTER_AUTH_URL")
    : (configuredBaseURL ?? "http://localhost:3000");
const publicAppURL = process.env.NEXT_PUBLIC_APP_URL;

if (isProductionRuntime && !publicAppURL) {
  throw new Error(
    "Set NEXT_PUBLIC_APP_URL to the public HTTPS origin in production."
  );
}

const trustedPublicAppURL =
  isProductionRuntime && publicAppURL
    ? getProductionOrigin(publicAppURL, "NEXT_PUBLIC_APP_URL")
    : publicAppURL;

if (
  !isBuildPhase &&
  (!process.env.BREVO_API_KEY ||
    !process.env.EMAIL_FROM_EMAIL ||
    !process.env.EMAIL_FROM_NAME)
) {
  throw new Error(
    "Configure BREVO_API_KEY, EMAIL_FROM_EMAIL, and EMAIL_FROM_NAME for authentication email."
  );
}

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const passwordMutationPaths = new Set([
  "/sign-up/email",
  "/reset-password",
  "/email-otp/reset-password",
  "/change-password",
  "/set-password",
]);
const accountAdministratorRole = defaultAc.newRole({
  user: ["create"],
  session: [],
});

export const isGoogleOAuthEnabled = Boolean(
  googleClientId && googleClientSecret
);

export const auth = betterAuth({
  baseURL,
  secret,
  trustedOrigins: [
    baseURL,
    ...(trustedPublicAppURL
      ? [trustedPublicAppURL]
      : []),
  ],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            requireEmailVerification: true,
          },
        }
      : {},
  plugins: [
    admin({
      defaultRole: "patient",
      adminRoles: ["admin"],
      roles: {
        patient: userAc,
        doctor: userAc,
        receptionist: userAc,
        admin: accountAdministratorRole,
      },
    }),
    jwt({
      jwt: {
        issuer: baseURL,
        audience: "hms-api",
        expirationTime: "15 minutes",
        definePayload: ({ user }) => ({ role: user.role }),
      },
      jwks: {
        rotationInterval: 60 * 60 * 24 * 30,
      },
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 5 * 60,
      allowedAttempts: 3,
      storeOTP: "hashed",
      overrideDefaultEmailVerification: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        const purpose = {
          "sign-in": "sign in to CareGrid",
          "email-verification": "verify your email address",
          "forget-password": "reset your password",
          "change-email": "confirm your email change",
        }[type];

        sendAuthEmailAfterResponse({
          to: email,
          subject: "Your CareGrid verification code",
          text: `Your code to ${purpose} is ${otp}.\n\nIt expires in five minutes. If you did not request it, you can ignore this email.`,
        });
      },
    }),
  ],
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 3 },
      "/email-otp/send-verification-otp": { window: 60, max: 3 },
      "/email-otp/verify-email": { window: 60, max: 5 },
      "/sign-in/social": { window: 60, max: 5 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (context) => {
      if (!passwordMutationPaths.has(context.path)) return;

      const password = context.body?.password ?? context.body?.newPassword;
      const result = passwordSchema.safeParse(password);

      if (!result.success) {
        throw APIError.fromStatus("BAD_REQUEST", {
          message:
            result.error.issues[0]?.message ??
            "Password does not meet the security requirements.",
        });
      }
    }),
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  session: {
    expiresIn: 60 * 60 * 12,
    updateAge: 60 * 60,
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
      ...coreFields,
      role: "patient",
      ...additionalFields,
      id,
    }),
    sendResetPassword: async ({ user, url }) => {
      sendAuthEmailAfterResponse({
        to: user.email,
        subject: "Reset your CareGrid password",
        text: `Use this link to choose a new CareGrid password:\n\n${url}`,
      });
    },
    onPasswordReset: async ({ user: resetUser }) => {
      await db
        .update(schema.user)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(schema.user.id, resetUser.id));
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "patient",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
      },
    },
  },
});
