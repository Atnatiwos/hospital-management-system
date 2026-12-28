# CareGrid HMS — Hospital Appointment Module (Group A)

Full-stack **Hospital Appointment System (Group A)** built with **Next.js (App Router)**, **TypeScript**, **PostgreSQL**, **Drizzle ORM**, **Zod**, **Tailwind CSS**, and **shadcn/ui** primitives, designed to integrate cleanly with **Group B's Better Auth & RBAC** module.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router — Server Components + API Route Handlers)
- **Language:** TypeScript (strict mode)
- **Database & ORM:** PostgreSQL 16 + Drizzle ORM (`drizzle-orm`, `postgres`)
- **Validation:** Zod (`zod`)
- **Auth Adapter (Group B Contract):** Better Auth (`better-auth`) via `src/lib/rbac.ts`
- **UI:** Tailwind CSS + Radix/shadcn-style UI primitives + Lucide Icons
- **Containerization:** Docker Compose (`postgres` + `app`)

---

## Local Setup & Commands

### 1. Start PostgreSQL & App with Docker Compose

Keep the private settings in `.env.local` (the file is ignored by Git), then
set `POSTGRES_PASSWORD` to a long, URL-safe random value and `NEXT_PUBLIC_APP_URL`
to the app origin before building. Then run:

```bash
cd hms
docker compose --env-file .env.local up -d --build
```

Once Postgres is healthy, push the Drizzle schema and run the seed script:

```bash
docker compose --env-file .env.local exec app npx drizzle-kit push
docker compose --env-file .env.local exec -e NODE_ENV=development app npm run db:seed
```

The seed command is for local/demo data only and refuses to run unless
`NODE_ENV=development`.

### 2. Local Node.js Development (with Postgres in Docker)

```powershell
cd hms
npm install

# Next.js reads local settings from .env.local
# Start only Postgres in Docker
docker compose --env-file .env.local up -d postgres

# Drizzle Kit must explicitly load .env.local in PowerShell
$env:DOTENV_CONFIG_PATH = ".env.local"

# Push Drizzle schema & seed sample hospital data
npm run db:push
$env:NODE_ENV = "development"
npm run db:seed

# Start Next.js dev server
npm run dev
```

### Useful Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production build & TypeScript/Next.js checks |
| `npm run lint` | Run ESLint across `src/` |
| `npm run db:push` | Push Drizzle schema directly to PostgreSQL |
| `npm run db:generate` | Generate SQL migrations in `./drizzle` |
| `npm run db:migrate` | Apply generated migrations |
| `npm run db:seed` | Populate local/demo users and sample hospital data; blocked in production |
| `npm run db:promote-user -- <email> <role>` | Grant `admin` or `receptionist` to an existing verified account |
| `npm run db:studio` | Open Drizzle Studio database browser |

---

## Authentication, OAuth, JWT, and RBAC

The app provides `/login` for patients, `/staff/login` for existing staff,
`/register` for patient registration, `/forgot-password`, and `/reset-password`
using Better Auth. Administrators issue doctor, receptionist, and administrator
accounts from `/admin/staff`; each new staff member receives a password setup
link by email, and their address is verified when they set their password.
Admins can edit staff names, phone numbers, and roles, resend password links,
and suspend or restore sign-in access. Suspension revokes sessions and retains
clinical records; permanent account deletion is not provided. Public
registration cannot create staff accounts. Doctors also need a profile assigned
from `/admin/doctors` before they appear in the patient directory.
New public accounts verify their address with a six-digit email OTP that
expires after five minutes; wrong-code attempts are limited.
Password-reset emails remain links, and a successful reset revokes existing
sessions. Authentication emails are sent through Brevo.
New public accounts always receive the `patient` role; staff roles must be
assigned by a trusted administrator and are never accepted from the
registration form. Server-side guards in `src/lib/rbac.ts` enforce access to
the role-specific dashboards and APIs. Email addresses are normalized and a
case-insensitive unique database index prevents duplicate accounts; repeat
signup attempts do not create another user. If existing records contain
case-variant duplicate addresses, consolidate those accounts before pushing
the new index; the migration will not delete or merge user records.

Passwords require at least 8 characters, an uppercase and lowercase letter, a
number, and a symbol. Zod validates password changes both in the forms and on
the Better Auth server endpoints. Login and signup are rate-limited to 5
requests per minute; verification and reset requests are limited to 3 per
minute. Rate-limit counters are stored in Postgres so limits are shared across
app instances. Sessions expire after 12 hours, and production cookies are
marked secure.

Set these server-side values in `.env.local`: `BETTER_AUTH_SECRET` (unique,
at least 32 characters), `DATABASE_URL`, `BETTER_AUTH_URL`,
`NEXT_PUBLIC_APP_URL`, `BREVO_API_KEY`, `EMAIL_FROM_EMAIL`, and
`EMAIL_FROM_NAME`. `NEXT_PUBLIC_APP_URL` is embedded at build time, so set it
before building. Production URLs must use HTTPS; HTTP is accepted only for
loopback addresses such as `localhost` during local Docker testing. Google
sign-in is enabled when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth
redirect URI for local development, and use the matching HTTPS URI in
production. Do not commit `.env.local` or expose its secrets in client code.
For production, inject secrets through the hosting provider's secret manager
instead of copying `.env.local` into the deployment.

The Better Auth JWT plugin issues short-lived (15-minute) JWTs at
`/api/auth/token` and publishes signing keys at `/api/auth/jwks`. Push the
Drizzle schema before using authentication so the auth, verification, JWT, and
database-backed rate-limit tables exist. For local development:

```bash
npm run db:push
```

For production, generate and review a migration, then apply migrations during
deployment; do not use `db:push` against the production database. The local
Docker Compose database requires `POSTGRES_PASSWORD`; use a long URL-safe random
value (for example, hex output from a cryptographic generator) so it can be
used safely in the database connection URL. Compose binds its database and app
ports to loopback rather than exposing them to the network.

Create the first production admin from an authorized deployment host; the
admin-only staff console is available after this bootstrap:

1. Register and verify the initial administrator's email through `/register`.
2. Run the promotion command from an authorized deployment host or the app
   container, where `DATABASE_URL` is provided by the environment:

   ```bash
   pnpm run db:promote-user -- admin@yourdomain.com admin
   ```

   For a local Docker Compose instance, run
   `docker compose --env-file .env.local exec app npm run db:promote-user -- admin@yourdomain.com admin`.
   The command only promotes an existing, email-verified account.
3. Sign in at `/staff/login` with that account. Use `/admin/staff` to issue
   doctor, receptionist, or additional administrator accounts. Each receives
   an email link to set their own password. For each doctor, assign a
   department and clinical profile in `/admin/doctors`.
4. Use `npm run db:generate` and review the generated migration for production
   deployments. Apply migrations during deployment; do not use `db:push`
   against the production database.

Keep `DEV_MOCK_ROLE` unset in production. The mock-role selector and endpoint
are enabled only when `NODE_ENV=development`. Database migrations, account
promotion, and secret management should be limited to trusted operators.

Before deploying, set `BETTER_AUTH_SECRET` to a unique random value of at
least 32 characters. For example:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Testing All 4 Role Dashboards (Dev Fallback)

To test all four role dashboards without real user accounts, explicitly set
`DEV_MOCK_ROLE="patient"` in `.env.local`:

```env
DEV_MOCK_ROLE="patient" # patient | doctor | receptionist | admin
```

When `NODE_ENV=development` and no Better Auth session is present,
`src/lib/rbac.ts` falls back to the mock user and exposes a **Dev Role**
selector in the dashboard top bar (`POST /api/dev/role`) so you can switch
between all four roles. This is only for local UI testing, not real sign-in.
Leave `DEV_MOCK_ROLE` unset when testing real auth sessions:

- **Patient (`/patient`):** Overview, doctor directory (`/patient/doctors`), booking modal, reschedule (`PENDING`), cancel, visit history (`/patient/history`)
- **Doctor (`/doctor`):** Today's queue & upcoming requests, confirm/reject/complete/no-show actions, consultation notes, weekly availability & slot duration manager (`/doctor/availability`)
- **Receptionist (`/receptionist`):** Clinic master schedule & check-in desk, filter by date/doctor/status, walk-in/phone booking on behalf of patients (`/receptionist/book`)
- **Admin (`/admin`):** Clinic-wide analytics & appointment overrides, doctor profile CRUD (`/admin/doctors`), departments & hospital services CRUD (`/admin/services`)

---

## Group A ↔ Group B Integration Contract

To prevent Git merge conflicts, Group A and Group B own strictly isolated directories and files:

### Owned by Group B (Do Not Overwrite from Group A)
- `src/lib/auth.ts` — Better Auth server instance (`auth.api.getSession`)
- `src/lib/auth-client.ts` — Better Auth React client
- `src/app/(auth)/*` — `/login`, `/register` routes
- `src/app/api/auth/[...all]/route.ts` — Better Auth catch-all handler
- `src/db/schema/auth.ts` — `user` (with `role`: `'patient' | 'doctor' | 'receptionist' | 'admin'`), `session`, `account`, `verification`

### Owned by Group A
- `src/db/schema/appointments.ts` — `departments`, `hospital_services`, `doctor_profiles`, `doctor_availability`, `appointments` (with partial unique index `appointments_no_double_booking_idx` preventing double-booking at the database level)
- `src/lib/validations/appointment.schema.ts` — Zod schemas for all appointment/schedule/admin payloads
- `src/modules/appointments/*` — `slot-engine.ts`, `appointment.service.ts`, components, types
- `src/app/(dashboard)/*` — Protected workspace shell & all 4 role dashboards
- `src/app/api/doctors/*`, `src/app/api/appointments/*`, `src/app/api/departments/*`, `src/app/api/users/*`

### Shared Adapter
- `src/lib/rbac.ts` calls `auth.api.getSession({ headers: await headers() })` and enforces `requireSession()`, `requireRole(allowedRoles)`, and `requireApiRole(allowedRoles)`. Mock sessions are available only in development; production requires real Better Auth sessions and explicit database and HTTPS origin configuration.
