"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
export default function AdminCompetitionsPage() {
  const [items, setItems] = useState<{ id: string; title: string; subject: string; status: string; startsAt: string }[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(`${API_URL}/catalog/competitions?page=1&limit=20`, { credentials: "include" }).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Failed");
      setItems(j.data ?? []);
    }).catch((e) => setError(e instanceof Error ? e.message : "Failed to load competitions"));
  }, []);
  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Competitions</h1>
      <p className="mt-1 text-sm text-white/70">Upcoming and live competitions from the catalogue. Create new events from the <a href="/events" className="font-semibold text-brand-300 underline">Events</a> page — they appear for students immediately.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <section className="mt-6 rounded-2xl border border-white/10 p-5">
        <h2 className="font-bold text-white">Weekly competition reset</h2>
        <p className="mt-1 text-sm text-white/70">Finalizes the previous Monday–Sunday week: freezes standings, awards champion badges, creates pending rewards and moves leagues. Lifetime XP, levels and badges are never reset. Safe to run twice — it is idempotent.</p>
        <button onClick={async () => { try { await adminGamificationApi.finalizeWeekly(); setError(""); alert("Previous week finalized."); } catch (e: any) { setError(e.message); } }} className="mt-3 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Finalize previous week</button>
      </section>
      <div className="mt-6 space-y-3">{items.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-4">
          <div><p className="font-bold">{c.title}</p><p className="text-sm text-white/60">{c.subject} · {c.status}</p></div>
          <span className="text-sm text-white/70">Starts {new Date(c.startsAt).toLocaleDateString()}</span>
        </div>
      ))}{items.length === 0 && !error && <p className="text-white/60">No upcoming competitions yet.</p>}</div>
    </AdminShell>
  );
}
