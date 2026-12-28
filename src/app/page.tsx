import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const PATIENT_STEPS = [
  {
    number: "01",
    title: "Create your patient account",
    description:
      "Register with your email address to access your private appointment workspace.",
    icon: ShieldCheck,
  },
  {
    number: "02",
    title: "Find the right clinician",
    description:
      "Browse available doctors and appointment times in the patient portal.",
    icon: Stethoscope,
  },
  {
    number: "03",
    title: "Keep your visits organized",
    description:
      "Review upcoming appointments and manage changes from one place.",
    icon: CalendarDays,
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-teal-800 text-white">
              <HeartPulse aria-hidden="true" className="size-5" />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight">
                CareGrid
              </span>
              <span className="block text-xs text-slate-500">
                Hospital appointments
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <Link className="transition-colors hover:text-teal-800" href="#how-it-works">
              How it works
            </Link>
            <Link
              className="transition-colors hover:text-teal-800"
              href="/staff/login"
            >
              For hospital staff
            </Link>
          </nav>

          <Button variant="outline" asChild>
            <Link href="/login">Patient sign in</Link>
          </Button>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#f4f8f7]">
        <div
          aria-hidden="true"
          className="absolute -right-28 -top-40 size-[34rem] rounded-full bg-teal-100/70 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:gap-20">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-teal-900">
              <span className="size-1.5 rounded-full bg-teal-600" />
              PATIENT APPOINTMENT PORTAL
            </div>
            <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Make time for your health.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Find a doctor, request an appointment, and keep track of your
              visits in one secure patient workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                className="h-11 rounded-xl bg-teal-800 px-5 hover:bg-teal-900"
              >
                <Link href="/register">
                  Create patient account
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-11 rounded-xl border-slate-300 bg-white px-5"
              >
                <Link href="/login">I already have an account</Link>
              </Button>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">
              Hospital team member?{" "}
              <Link
                href="/staff/login"
                className="font-semibold text-teal-800 underline-offset-4 hover:underline"
              >
                Sign in to the staff portal
              </Link>
            </p>
          </div>

          <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-[0_24px_70px_-40px_rgba(15,118,110,0.45)] sm:p-8">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-800">
              <CalendarDays aria-hidden="true" className="size-6" />
            </div>
            <h2 className="mt-6 text-xl font-semibold tracking-tight">
              Your care, easier to coordinate
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Use the patient portal to manage the practical details around
              your appointments.
            </p>
            <ul className="mt-6 space-y-4 border-t border-slate-100 pt-5">
              <li className="flex items-start gap-3 text-sm text-slate-700">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-700" />
                Private access to your patient account
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-700">
                <Stethoscope className="mt-0.5 size-4 shrink-0 text-teal-700" />
                Browse doctors and available appointment times
              </li>
              <li className="flex items-start gap-3 text-sm text-slate-700">
                <CalendarDays className="mt-0.5 size-4 shrink-0 text-teal-700" />
                Review and manage your scheduled visits
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20"
      >
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-teal-800">
            GETTING STARTED
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            A clear path to your next visit
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Start with an account, then manage appointments online whenever it
            suits you.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {PATIENT_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.number}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-widest text-teal-800">
                    {step.number}
                  </span>
                  <Icon aria-hidden="true" className="size-5 text-teal-700" />
                </div>
                <h3 className="mt-6 text-base font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {step.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-7 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>CareGrid · Hospital appointment management</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link className="hover:text-teal-800" href="/register">
              Patient registration
            </Link>
            <Link className="hover:text-teal-800" href="/staff/login">
              Staff sign in
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
