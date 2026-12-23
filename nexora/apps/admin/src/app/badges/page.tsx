"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";

export default function AdminBadgesPage() {
  const [badges, setBadges] = useState<any[]>([]);
  const [form, setForm] = useState({ key: "", name: "", description: "", icon: "🏅", category: "learning", rarity: "common", condition: '{"type":"xp_total","count":100}' });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = () => adminGamificationApi.badges().then(setBadges).catch(() => setError("Admin access required."));
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await adminGamificationApi.createBadge({ ...form, condition: JSON.parse(form.condition) });
      setMessage("Badge created."); load();
    } catch { setError("Could not create badge. Check the condition JSON."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">Badges &amp; achievements</h1>
      <p className="mt-1 text-sm text-white/70">Achievements are permanent once earned. Use the audit-logged revoke action only for corrections.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 p-5">
          <h2 className="font-bold text-white">Catalog ({badges.length})</h2>
          <button onClick={async () => { await adminGamificationApi.seedBadges(); load(); }} className="mt-3 rounded-full border border-white/20 px-4 py-1.5 text-sm">Seed initial badges</button>
          <ul className="mt-4 divide-y divide-white/10">
            {badges.map((b) => (
              <li key={b.key} className="py-2 text-sm"><span className="mr-2">{b.icon}</span><strong>{b.name}</strong> <span className="text-white/50">· {b.category} · {b.rarity}</span><span className="block text-white/60">{b.description}</span></li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-white/10 p-5">
          <h2 className="font-bold text-white">Create badge</h2>
          <form onSubmit={create} className="mt-4 space-y-3">
            {([["key", "Key (lowercase_underscores)"], ["name", "Name"], ["description", "Description"], ["icon", "Icon (emoji)"]] as const).map(([k, label]) => (
              <label key={k} className="block text-sm">{label}<input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" required /></label>
            ))}
            <label className="block text-sm">Category
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2"><option>learning</option><option>consistency</option><option>competition</option><option>community</option></select>
            </label>
            <label className="block text-sm">Rarity
              <select value={form.rarity} onChange={(e) => setForm({ ...form, rarity: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2"><option>common</option><option>rare</option><option>epic</option><option>legendary</option></select>
            </label>
            <label className="block text-sm">Unlock condition (JSON)<textarea value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 font-mono text-sm" rows={3} /></label>
            <p className="text-xs text-white/50">Examples: {"{type:\"lessons_completed\",count:5}"}, {"{type:\"streak_days\",count:7}"}, {"{type:\"champion\",placement:1}"}, {"{type:\"xp_total\",count:500}"}.</p>
            <button className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Create badge</button>
          </form>
        </section>
      </div>
    </AdminShell>
  );
}
