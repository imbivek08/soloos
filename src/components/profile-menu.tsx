"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { signOut } from "@/lib/auth-client";

type ProfileMenuProps = {
  name: string;
  email: string;
  compact?: boolean;
  placement?: "up" | "down";
  align?: "left" | "right";
  className?: string;
};

export function ProfileMenu({
  name,
  email,
  compact = false,
  placement = "down",
  align = "right",
  className = ""
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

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
    <div ref={containerRef} className={`relative ${className}`}>
      {open && (
        <div
          role="menu"
          className={`absolute z-50 w-64 rounded-2xl border border-white/10 bg-[#121724] p-2 shadow-2xl shadow-black/50 ${
            placement === "up" ? "bottom-[calc(100%+0.6rem)]" : "top-[calc(100%+0.6rem)]"
          } ${align === "right" ? "right-0" : "left-0"}`}
        >
          <div className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-500/20 text-xs font-semibold text-violet-200 ring-1 ring-violet-300/20">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-slate-100">{name}</div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500">{email}</div>
            </div>
          </div>
          {error && (
            <p role="alert" className="mx-2 mb-1 rounded-lg bg-red-500/10 px-2.5 py-2 text-[11px] leading-4 text-red-300">
              {error}
            </p>
          )}
          <div className="my-1 h-px bg-white/[0.06]" />
          <button
            type="button"
            onClick={handleSignOut}
            disabled={loading}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-60"
          >
            <LogOut size={15} />
            {loading ? "Signing out..." : "Sign out"}
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-label={`${name} profile menu`}
        aria-expanded={open}
        className={`flex items-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-left transition-colors hover:border-white/[0.14] hover:bg-white/[0.07] ${
          compact ? "h-9 w-9 justify-center" : "w-full gap-2.5 px-2.5 py-2"
        }`}
      >
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-500/20 text-xs font-semibold text-violet-200 ring-1 ring-violet-300/20">
          {initial}
        </div>
        {!compact && (
          <>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-slate-100">{name}</div>
              <div className="text-[10px] text-slate-500">Personal workspace</div>
            </div>
            <ChevronDown size={14} className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
          </>
        )}
      </button>
    </div>
  );
}
