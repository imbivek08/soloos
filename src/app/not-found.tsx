import Link from "next/link";
import { Command } from "lucide-react";

export default function NotFound() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#07090f] px-5 text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/[0.12] blur-[120px]" />
      </div>
      <div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#0d111a]/90 p-8 text-center shadow-2xl shadow-black/40">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
          <Command size={21} />
        </div>
        <p className="mt-6 text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          That page doesn&apos;t exist or may have moved. Head back to your workspace.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-400"
        >
          Back to SoloOS
        </Link>
      </div>
    </main>
  );
}
