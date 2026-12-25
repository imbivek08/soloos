"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
    const result = await signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
      callbackURL: "/"
    });
    setLoading(false);
    if (result.error) setError(result.error.message ?? "Could not sign in.");
    else router.push("/");
  }

  return (
    <main className="grid min-h-screen place-items-center px-5">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0e121a] p-6">
        <h1 className="text-2xl font-semibold">Welcome back</h1>
        <p className="mt-2 text-sm text-slate-400">Sign in to your SoloOS workspace.</p>
        <label className="mt-6 block text-sm">Email<input name="email" type="email" required className="mt-2 w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 outline-none focus:border-violet-400" /></label>
        <label className="mt-4 block text-sm">Password<input name="password" type="password" minLength={8} required className="mt-2 w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 outline-none focus:border-violet-400" /></label>
        {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
        <button disabled={loading} className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium disabled:opacity-60">{loading ? "Signing in..." : "Sign in"}</button>
        <p className="mt-5 text-center text-sm text-slate-400">New to SoloOS? <Link href="/sign-up" className="text-violet-300">Create an account</Link></p>
      </form>
    </main>
  );
}
