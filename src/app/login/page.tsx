import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { AuthorizationError, requireUser } from "@/lib/authorization";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  try {
    const user = await requireUser();
    redirect(user.role === "ADMIN" ? "/admin" : "/employee");
  } catch (error) {
    if (!(error instanceof AuthorizationError && error.status === 401)) {
      throw error;
    }
  }
  const params = await searchParams;
  const callbackUrl =
    params.callbackUrl?.startsWith("/") && !params.callbackUrl.startsWith("//")
      ? params.callbackUrl
      : "/";

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#193f52] p-12 text-white lg:flex xl:p-16">
        <div className="absolute -right-36 -top-32 size-[520px] rounded-full border border-white/10" />
        <div className="absolute -right-16 -top-12 size-[360px] rounded-full border border-white/10" />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg border border-white/20 text-lg font-bold">
            S
          </span>
          <span className="text-sm font-bold tracking-[0.16em]">SIGNATIVE</span>
        </div>
        <div className="relative max-w-lg">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">
            Quotation management
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            Precision in every quote.
            <br />
            Confidence in every order.
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-slate-300">
            A secure workspace for the people and client relationships behind
            every SIGNATIVE project.
          </p>
        </div>
        <p className="relative text-xs text-slate-400">
          SIGNATIVE · Packaging &amp; Printing
        </p>
      </section>
      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[390px]">
          <div className="mb-9 lg:hidden">
            <p className="text-sm font-bold tracking-[0.16em] text-[#193f52]">
              SIGNATIVE
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Packaging &amp; Printing
            </p>
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#517284]">
            Welcome back
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Sign in to your account
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Use the individual username and password provided by your
            administrator.
          </p>
          <LoginForm callbackUrl={callbackUrl} />
          <p className="mt-8 border-t border-slate-100 pt-5 text-center text-[11px] text-slate-400">
            Access is monitored and protected by role-based permissions.
          </p>
        </div>
      </section>
    </main>
  );
}
