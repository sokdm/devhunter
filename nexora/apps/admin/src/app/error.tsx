"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, ShieldAlert } from "lucide-react";

/** Route-level boundary: an admin page that throws shows a way out, never a blank screen. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { if (process.env.NODE_ENV !== "production") console.error("Admin route failed", error); }, [error]);
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-950 text-red-300"><ShieldAlert size={22} /></span>
      <h1 className="mt-4 text-xl font-extrabold text-white">This admin page could not load</h1>
      <p className="mt-1.5 text-sm text-white/60">The API may be waking up, or the response shape changed. Nothing was changed on the platform.</p>
      <div className="mt-5 flex gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white"><RotateCcw size={15} /> Try again</button>
        <Link href="/" className="rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white/80">Dashboard</Link>
      </div>
      {error.digest && <p className="mt-4 text-[11px] text-white/35">Reference: {error.digest}</p>}
    </main>
  );
}
