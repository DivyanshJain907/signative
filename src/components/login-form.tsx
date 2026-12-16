"use client";

import { signIn } from "next-auth/react";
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
    <form onSubmit={submit} className="mt-8 space-y-5">
      <div>
        <label
          htmlFor="username"
          className="mb-2 block text-xs font-semibold text-slate-700"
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
          className="h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#527b8d] focus:ring-2 focus:ring-[#527b8d]/15"
          placeholder="Your username"
        />
      </div>
      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-xs font-semibold text-slate-700"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-11 w-full rounded-md border border-slate-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#527b8d] focus:ring-2 focus:ring-[#527b8d]/15"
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
        className="flex h-11 w-full items-center justify-center rounded-md bg-[#214f66] px-4 text-sm font-semibold text-white transition hover:bg-[#193f52] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
