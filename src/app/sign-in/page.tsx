"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/auth-layout";
import { signIn } from "@/lib/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await signIn.email({
        email: String(form.get("email")),
        password: String(form.get("password")),
        callbackURL: "/"
      });
      if (result.error) setError(result.error.message ?? "Could not sign in.");
      else router.push("/");
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="rounded-3xl border border-white/10 bg-[#0d111a]/90 p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">Welcome back</div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">Sign in to SoloOS</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Pick up where you left off and keep your workspace moving.</p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-xs font-medium text-slate-400">
            Email
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-3 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
            />
          </label>
          <label className="block text-xs font-medium text-slate-400">
            Password
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete="current-password"
              placeholder="At least 8 characters"
              className="mt-2 w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-3 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-violet-400/60 focus:ring-2 focus:ring-violet-400/10"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-red-400/15 bg-red-500/10 px-3 py-2.5 text-xs leading-5 text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <Loader2 size={15} className="animate-spin" />}
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          New to SoloOS?{" "}
          <Link href="/sign-up" className="font-medium text-violet-300 transition-colors hover:text-violet-200">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
