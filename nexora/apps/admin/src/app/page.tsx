"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminApi } from "@/lib/api";

export default function AdminDashboard() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { adminApi.stats().then(setStats).catch((e) => setError(e instanceof Error ? e.message : "Failed to load stats")); }, []);
  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Admin dashboard</h1>
      <p className="mt-1 text-sm text-white/70">Real counts from MongoDB via the API — no demo metrics.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats ? [
          ["Total users", stats.users], ["Email verified", stats.verified], ["Published courses", stats.publishedCourses],
          ["Upcoming competitions", stats.upcomingCompetitions], ["Active (7 days)", stats.activeLast7Days],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-2xl border border-white/10 bg-white/5 p-5"><p className="text-sm text-white/70">{label as string}</p><p className="mt-2 text-3xl font-extrabold">{value as number}</p></div>
        )) : <p className="text-white/60">Loading…</p>}
      </div>
      <p className="mt-6 text-xs text-white/50">Course publishing, competition management and moderation tooling arrive in later prompts.</p>
    </AdminShell>
  );
}
