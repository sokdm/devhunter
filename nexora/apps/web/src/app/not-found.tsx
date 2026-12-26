import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-5 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-200">
        <Compass size={22} aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-extrabold text-ink-900 dark:text-white">We could not find that page</h1>
      <p className="mt-1.5 text-sm text-ink-700/75 dark:text-mist-200">The link may be old, or the lesson, quiz or room it pointed to was removed.</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Link href="/dashboard" className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Dashboard</Link>
        <Link href="/learn" className="rounded-full border border-mist-200 px-4 py-2 text-sm font-semibold text-ink-800 dark:border-ink-700 dark:text-mist-100">Browse lessons</Link>
        <Link href="/quizzes" className="rounded-full border border-mist-200 px-4 py-2 text-sm font-semibold text-ink-800 dark:border-ink-700 dark:text-mist-100">Play trivia</Link>
      </div>
    </main>
  );
}
