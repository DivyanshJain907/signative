"use client";

import { signIn } from "next-auth/react";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formData = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      username: String(formData.get("username") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirect: false,
      callbackUrl,
    });

    if (!result || result.error) {
      setError("The username or password is incorrect, or the account is inactive.");
      setPending(false);
      return;
    }

    window.location.assign(result.url ?? callbackUrl);
  }

  return (
    <form onSubmit={submit} className="mt-7 space-y-5">
      <div>
        <label
          htmlFor="username"
          className="mb-2 block text-xs font-semibold text-[#263b3d]"
        >
          Username
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          minLength={3}
          maxLength={32}
          className="h-12 w-full rounded-lg border border-[#e5dcdd] bg-[#fffdfd] px-3.5 text-sm text-[#271d1f] outline-none transition placeholder:text-slate-400 focus:border-[#c82130] focus:bg-white focus:ring-4 focus:ring-[#c82130]/10"
          placeholder="Your username"
        />
      </div>
      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-xs font-semibold text-[#263b3d]"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full rounded-lg border border-[#e5dcdd] bg-[#fffdfd] px-3.5 text-sm text-[#271d1f] outline-none transition placeholder:text-slate-400 focus:border-[#c82130] focus:bg-white focus:ring-4 focus:ring-[#c82130]/10"
          placeholder="Enter your password"
        />
      </div>
      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#c82130] px-4 text-sm font-semibold text-white shadow-sm shadow-[#c82130]/20 transition hover:bg-[#a91c29] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c82130]/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Signing in..." : <>Sign in <ArrowRight size={16} aria-hidden="true" /></>}
      </button>
    </form>
  );
}
