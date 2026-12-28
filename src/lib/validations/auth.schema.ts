import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_REQUIREMENTS = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    errorMessage: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    isMet: (password: string) => password.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    errorMessage: "Add at least one uppercase letter.",
    isMet: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    errorMessage: "Add at least one lowercase letter.",
    isMet: (password: string) => /[a-z]/.test(password),
  },
  {
    id: "number",
    label: "One number",
    errorMessage: "Add at least one number.",
    isMet: (password: string) => /\d/.test(password),
  },
  {
    id: "symbol",
    label: "One symbol",
    errorMessage: "Add at least one symbol.",
    isMet: (password: string) => /[^A-Za-z0-9\s]/.test(password),
  },
] as const;

export const emailSchema = z
  .string()
  .trim()
  .max(254, "Email address must be 254 characters or fewer.")
  .email("Enter a valid email address.")
  .transform((email) => email.toLowerCase());

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(
    PASSWORD_MAX_LENGTH,
    `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`
  )
  .superRefine((password, context) => {
    for (const requirement of PASSWORD_REQUIREMENTS.slice(1)) {
      if (!requirement.isMet(password)) {
        context.addIssue({
          code: "custom",
          message: requirement.errorMessage,
        });
      }
    }
  });

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(
      PASSWORD_MAX_LENGTH,
      `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`
    ),
});

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be 100 characters or fewer."),
  email: emailSchema,
  password: passwordSchema,
});

export const staffAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be 100 characters or fewer."),
  email: emailSchema,
  phone: z.string().trim().max(40, "Phone number is too long.").optional(),
  role: z.enum(["doctor", "receptionist", "admin"]),
});

export const staffAccountUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(100, "Name must be 100 characters or fewer.")
      .optional(),
    phone: z
      .string()
      .trim()
      .max(40, "Phone number is too long.")
      .nullable()
      .optional(),
    role: z.enum(["doctor", "receptionist", "admin"]).optional(),
    active: z.boolean().optional(),
  })
  .refine((values) => Object.keys(values).length > 0, {
    message: "Provide at least one account change.",
  });

export const verificationCodeSchema = z
  .string()
  .regex(/^\d{6}$/, "Enter the 6-digit verification code.");

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
