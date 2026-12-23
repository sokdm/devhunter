"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, Flame, Globe2, Sparkles, Trophy, Zap } from "lucide-react";
import { ThemeToggle } from "./ThemeProvider";

const PANEL_STATS = [
  { icon: Flame, value: "12-day streaks", label: "Daily habits that stick" },
  { icon: Trophy, value: "Global leaderboards", label: "Fair, real results only" },
  { icon: Zap, value: "XP & levels", label: "Progress you can see" },
];

export function AuthLayout({ title, subtitle, children, image = "/images/hero-students.jpg", imageAlt = "Students learning together", panelTitle = "Learn together. Compete globally.", panelBody = "Interactive lessons, an AI tutor, quizzes and international competitions — for students in every country, on any device." }: {
  title: string; subtitle: string; children: ReactNode;
  image?: string; imageAlt?: string; panelTitle?: string; panelBody?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-mist-50 dark:bg-ink-950 lg:grid lg:grid-cols-[1fr_1.05fr]">
      {/* Mobile banner */}
      <div className="relative h-44 overflow-hidden sm:h-56 lg:hidden" aria-hidden>
        <img src={image} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-ink-950/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          <Link href="/" className="flex items-center gap-2 text-white">
            <img src="/logo.png" alt="Nexora" width={34} height={34} className="rounded-lg" />
            <span className="font-display text-lg font-extrabold">Nexora</span>
          </Link>
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
            <Globe2 size={13} /> 40+ countries
          </span>
        </div>
      </div>

      {/* Form column */}
      <main className="relative flex flex-1 items-start justify-center px-4 py-8 sm:py-12 lg:items-center lg:py-10">
        <div className="absolute right-4 top-4 hidden lg:block"><ThemeToggle /></div>
        <div className="w-full max-w-md animate-fadeUp">
          <Link href="/" className="mb-8 hidden items-center gap-2.5 lg:flex" aria-label="Nexora home">
            <img src="/logo.png" alt="" width={40} height={40} className="rounded-xl ring-1 ring-black/10 dark:ring-white/10" />
            <span className="font-display text-2xl font-extrabold tracking-tight">Nexora</span>
          </Link>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-700/80 dark:text-mist-200 sm:text-base">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <ul className="mt-8 hidden flex-wrap gap-x-5 gap-y-2 text-xs text-ink-700/70 dark:text-mist-200 sm:flex">
            <li className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-500" /> Free core learning</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-500" /> Your data stays yours</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-500" /> Privacy controls</li>
          </ul>
          <p className="mt-8 text-center text-xs text-ink-700/60 dark:text-mist-200 lg:hidden">
            © {new Date().getFullYear()} Nexora · Learn together, compete globally.
          </p>
        </div>
      </main>

      {/* Image panel (desktop) */}
      <aside className="relative hidden overflow-hidden lg:block" aria-label="About Nexora">
        <img src={image} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/35 to-brand-900/20" />
        <div aria-hidden className="absolute -right-20 top-16 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl animate-drift" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white xl:p-14">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur ring-1 ring-white/25">
            <Sparkles size={15} className="text-accent-400" /> A global learning platform
          </span>
          <div>
            <h2 className="max-w-lg font-display text-4xl font-extrabold leading-tight xl:text-5xl">{panelTitle}</h2>
            <p className="mt-4 max-w-md leading-relaxed text-white/85">{panelBody}</p>
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {PANEL_STATS.map((s) => (
                <div key={s.value} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur">
                  <s.icon size={18} className="text-accent-400" />
                  <p className="mt-2 text-sm font-bold leading-snug">{s.value}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/75">{s.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 flex flex-wrap gap-1.5">
              {["🇳🇬 Nigeria", "🇰🇪 Kenya", "🇮🇳 India", "🇧🇷 Brazil", "🇬🇧 UK", "🇺🇸 USA", "🇯🇵 Japan", "🇦🇺 Australia"].map((c) => (
                <span key={c} className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium backdrop-blur ring-1 ring-white/15">{c}</span>
              ))}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function AuthAlert({ message, tone = "error" }: { message: string; tone?: "error" | "success" | "info" }) {
  const tones = {
    error: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
    info: "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-brand-900/40 dark:text-brand-200",
  }[tone];
  return <p role={tone === "error" ? "alert" : undefined} className={`animate-fadeUp rounded-xl border px-4 py-3 text-sm ${tones} ${tone === "error" ? "animate-shake" : ""}`}>{message}</p>;
}
