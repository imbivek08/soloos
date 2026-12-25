"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signUp } from "@/lib/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const result = await signUp.email({
      name: String(form.get("name")),
      email: String(form.get("email")),
      password: String(form.get("password")),
      callbackURL: "/"
    });
    setLoading(false);
    if (result.error) setError(result.error.message ?? "Could not create account.");
    else router.push("/");
  }

  return (
    <main className="grid min-h-screen place-items-center px-5">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0e121a] p-6">
        <h1 className="text-2xl font-semibold">Create your workspace</h1>
        <p className="mt-2 text-sm text-slate-400">Build, capture, and turn progress into content.</p>
        <label className="mt-6 block text-sm">Name<input name="name" required className="mt-2 w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 outline-none focus:border-violet-400" /></label>
        <label className="mt-4 block text-sm">Email<input name="email" type="email" required className="mt-2 w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 outline-none focus:border-violet-400" /></label>
        <label className="mt-4 block text-sm">Password<input name="password" type="password" minLength={8} required className="mt-2 w-full rounded-xl border border-white/10 bg-[#090b10] px-3 py-3 outline-none focus:border-violet-400" /></label>
        {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
        <button disabled={loading} className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-medium disabled:opacity-60">{loading ? "Creating..." : "Create account"}</button>
        <p className="mt-5 text-center text-sm text-slate-400">Already have an account? <Link href="/sign-in" className="text-violet-300">Sign in</Link></p>
      </form>
    </main>
  );
}
