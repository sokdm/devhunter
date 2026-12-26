"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

/**
 * Route-level error boundary. Without this, a failed render (for example a
 * block that cannot be displayed) left the browser on a blank white page.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") console.error("Route failed to render", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-5 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
        <AlertTriangle size={22} aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-extrabold text-ink-900 dark:text-white">This page could not finish loading</h1>
      <p className="mt-1.5 text-sm text-ink-700/75 dark:text-mist-200">
        Nothing was lost — your progress and answers are saved on the server. Try again, or go back to a page that works.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-500"
        >
          <RotateCcw size={15} aria-hidden /> Try again
        </button>
        <Link href="/dashboard" className="rounded-full border border-mist-200 px-4 py-2 text-sm font-semibold text-ink-800 transition hover:bg-mist-100 dark:border-ink-700 dark:text-mist-100 dark:hover:bg-ink-800">
          Go to dashboard
        </Link>
      </div>
      {error.digest && <p className="mt-4 text-[11px] text-ink-700/45 dark:text-mist-300">Reference: {error.digest}</p>}
    </main>
  );
}
