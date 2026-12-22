import type { Metadata } from "next";
import Image from "next/image";
import { authOptions } from "@/auth";
import { LoginForm } from "@/components/login-form";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to create and manage packaging quotations for Signative International.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; reason?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSession(authOptions);
  if (session?.user?.id && params.reason !== "session-invalid") {
    redirect(session.user.role === "ADMIN" ? "/admin" : "/employee");
  }

  const callbackUrl =
    params.callbackUrl?.startsWith("/") && !params.callbackUrl.startsWith("//")
      ? params.callbackUrl
      : "/";

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#c82130] px-12 py-10 text-white lg:flex xl:px-16 xl:py-12">
        <div aria-hidden="true" className="absolute -right-48 -top-52 size-[660px] rounded-full border border-white/[0.07]" />
        <div aria-hidden="true" className="absolute -right-24 -top-28 size-[430px] rounded-full border border-white/[0.07]" />
        <div aria-hidden="true" className="absolute bottom-[-190px] left-[-110px] size-[440px] rounded-full bg-white/[0.08] blur-3xl" />

        <div className="relative w-fit rounded-md bg-white p-1 shadow-lg shadow-black/10">
          <Image src="/logo.png" alt="Signative Shop" width={218} height={54} className="h-auto w-[218px] rounded-[3px]" />
        </div>

        <div className="relative grid items-center gap-10 xl:grid-cols-[1fr_0.92fr]">
          <div className="max-w-lg">
            <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/75">SIGNATIVE INTERNATIONAL · QUOTATION WORKSPACE</p>
            <h1 className="text-[38px] font-semibold leading-[1.12] tracking-[-0.035em] xl:text-[48px]">
              Create clear, accurate packaging quotations.
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-white/65">
              Prepare production costs, review every specification, and manage quotations for Signative International in one place.
            </p>
          </div>

          <div aria-hidden="true" className="relative mx-auto h-[310px] w-full max-w-[330px]">
            <div className="absolute bottom-4 left-1/2 h-10 w-[245px] -translate-x-1/2 rounded-[50%] bg-black/25 blur-xl" />
            <div className="absolute left-[48px] top-[46px] h-[155px] w-[155px] -rotate-[8deg] rounded-[3px] bg-white shadow-2xl shadow-black/25">
              <div className="absolute inset-x-0 top-0 h-[34px] bg-[#f8e4e6]" />
              <div className="absolute inset-y-0 right-0 w-[28px] bg-[#e5bdc1]" />
              <div className="absolute left-5 top-[67px] h-8 w-20 rounded-sm border border-[#c82130]/35" />
              <div className="absolute left-5 top-[78px] h-px w-14 bg-[#c82130]/45" />
              <div className="absolute left-5 top-[116px] text-[8px] font-semibold tracking-[0.18em] text-[#b51d2a]">SIGNATIVE</div>
            </div>
            <div className="absolute bottom-[48px] right-[27px] h-[115px] w-[125px] rotate-[7deg] rounded-[3px] bg-[#981b27] shadow-xl shadow-black/20">
              <div className="absolute inset-x-0 top-0 h-[24px] bg-[#df6671]" />
              <div className="absolute inset-y-0 right-0 w-[22px] bg-[#761520]" />
              <div className="absolute left-5 top-[50px] h-6 w-14 rounded-sm border border-white/50" />
              <div className="absolute left-5 top-[59px] h-px w-10 bg-white/60" />
            </div>
            <div className="absolute right-[27px] top-[35px] grid size-[58px] rotate-[9deg] place-items-center rounded-full border border-white/20 bg-white/[0.08] text-[9px] font-medium uppercase tracking-[0.16em] text-white/75">Made<br />with care</div>
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-white/45">
          <span>Packaging &amp; Printing</span>
          <span>Production workspace</span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-white px-5 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-[430px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/logo.png" alt="Signative Shop" width={196} height={49} className="h-auto w-[196px] rounded-sm" />
          </div>

          <div className="rounded-2xl border border-[#f0d6d9] bg-white px-6 py-8 shadow-[0_20px_70px_-38px_rgba(160,24,38,0.25)] sm:px-9 sm:py-10">
            <div className="mb-8 inline-flex items-center gap-2 rounded-full bg-[#fff0f1] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#a51e2a]">
              <span className="size-1.5 rounded-full bg-[#c82130]" /> Signative International
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#a51e2a]">Quotation management</p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[#271d1f]">Sign in to your workspace</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Create and review packaging quotations for Signative International. Use the username and password provided by your administrator.
            </p>
            <LoginForm callbackUrl={callbackUrl} />
            <div className="mt-7 flex items-start gap-2.5 border-t border-[#eeeae2] pt-5 text-[11px] leading-5 text-slate-400">
              <span aria-hidden="true" className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-[#e4b9be] text-[9px] text-[#a51e2a]">✓</span>
              <p>Secure access for Signative International’s sales and production teams. Workspace access is managed by an administrator.</p>
            </div>
          </div>
          <p className="mt-5 text-center text-[10px] tracking-wide text-slate-400">SIGNATIVE INTERNATIONAL · PACKAGING QUOTATIONS</p>
        </div>
      </section>
    </main>
  );
}
