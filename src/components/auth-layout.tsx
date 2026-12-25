import Link from "next/link";
import { Command, Sparkles } from "lucide-react";

const steps = [
  { label: "Build", note: "Ship meaningful work" },
  { label: "Capture", note: "Log what changed" },
  { label: "Create", note: "Shape it into content" },
  { label: "Publish", note: "Share on your terms" }
];

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07090f] text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-1/4 h-96 w-96 rounded-full bg-violet-600/[0.14] blur-[120px]" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-sky-500/[0.08] blur-[120px]" />
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:px-10">
        <section className="hidden lg:flex lg:flex-col lg:justify-between lg:py-6">
          <Link href="/" className="flex w-fit items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-950/40">
              <Command size={20} />
            </span>
            <span>
              <span className="block text-base font-semibold tracking-tight text-white">SoloOS</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Builder workspace</span>
            </span>
          </Link>

          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200">
              <Sparkles size={13} /> Build, capture, create, publish
            </div>
            <h1 className="mt-6 max-w-lg text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-5xl">
              Turn your real work into <span className="text-violet-300">momentum.</span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-6 text-slate-400">
              SoloOS keeps your projects, development notes, and content ideas in one calm workspace, so you can build in public
              without context switching.
            </p>

            <div className="mt-9 grid max-w-md grid-cols-2 gap-3">
              {steps.map((step, index) => (
                <div key={step.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                  <div className="grid h-7 w-7 place-items-center rounded-lg bg-violet-500/15 text-[11px] font-semibold text-violet-200">
                    {index + 1}
                  </div>
                  <div className="mt-3 text-sm font-medium text-slate-100">{step.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{step.note}</div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500">Your work is the source. Content is a by-product of meaningful progress.</p>
        </section>

        <section className="flex w-full justify-center lg:justify-end">
          <div className="w-full max-w-md">
            <Link href="/" className="mb-8 flex w-fit items-center gap-3 lg:hidden">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                <Command size={18} />
              </span>
              <span>
                <span className="block text-sm font-semibold tracking-tight text-white">SoloOS</span>
                <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Builder workspace</span>
              </span>
            </Link>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
