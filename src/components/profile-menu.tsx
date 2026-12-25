"use client";

import { useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { signOut } from "@/lib/auth-client";

export function ProfileMenu({ name, email, className = "", compact = false, alignLeft = false }: { name: string; email: string; className?: string; compact?: boolean; alignLeft?: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  async function handleSignOut() {
    setError("");
    setLoading(true);
    try {
      const result = await signOut();
      if (result.error) {
        setError(result.error.message ?? "Could not sign out. Please try again.");
        return;
      }
      location.assign("/sign-in");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`relative ${className}`}>
      {open && (
        <div className={`absolute bottom-[calc(100%+0.5rem)] rounded-2xl border border-white/10 bg-[#151925] p-2 shadow-xl ${compact ? `${alignLeft ? "left-0" : "right-0"} w-56` : "left-0 right-0"}`}>
          <div className="truncate px-3 py-2 text-xs text-slate-400">{email}</div>
          {error && <p role="alert" className="px-3 py-2 text-xs text-red-300">{error}</p>}
          <button onClick={handleSignOut} disabled={loading} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-slate-300 hover:bg-white/5 disabled:opacity-60">
            <LogOut size={15} /> {loading ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
      <button onClick={() => setOpen(value => !value)} aria-label={`${name} profile menu`} aria-expanded={open} className={`flex items-center rounded-xl border border-white/[.08] bg-white/[.035] text-left hover:bg-white/[.07] ${compact ? "h-9 w-9 justify-center" : "w-full gap-2.5 px-2 py-2"}`}>
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-500/20 text-xs font-semibold text-violet-200 ring-1 ring-violet-300/20">{initial}</div>
        {!compact && <>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-slate-100">{name}</div>
            <div className="text-[10px] text-slate-500">Personal workspace</div>
          </div>
          <ChevronDown size={14} className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
        </>}
      </button>
    </div>
  );
}
