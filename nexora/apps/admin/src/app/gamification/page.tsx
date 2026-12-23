"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";

export default function AdminGamificationPage() {
  const [settings, setSettings] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { adminGamificationApi.settings().then(setSettings).catch(() => setError("Admin access required.")); }, []);

  const saveXp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rules = settings.xpRules.map((r: any) => ({ ...r, amount: Number(fd.get(`amount_${r.source}`) ?? r.amount), enabled: fd.get(`enabled_${r.source}`) === "on" }));
    try { await adminGamificationApi.updateXpRules(rules); setMessage("XP rules saved."); } catch { setError("Could not save XP rules."); }
  };
  const saveLevels = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const thresholds = settings.levelThresholds.map((t: any) => ({ ...t, xpRequired: Number(fd.get(`xp_${t.level}`) ?? t.xpRequired) }));
    try { await adminGamificationApi.updateLevelThresholds(thresholds); setMessage("Level thresholds saved."); } catch { setError("Could not save levels."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">XP rules &amp; levels</h1>
      <p className="mt-1 text-sm text-white/70">Changes apply to future awards only. Already-awarded XP is never rewritten.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      {!settings ? <p className="mt-6 text-white/70">Loading…</p> : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/10 p-5">
            <h2 className="font-bold text-white">XP sources</h2>
            <form onSubmit={saveXp} className="mt-4 space-y-3">
              {settings.xpRules.map((r: any) => (
                <div key={r.source} className="flex items-center gap-3">
                  <label className="w-32 text-sm capitalize">{r.source}</label>
                  <input name={`amount_${r.source}`} type="number" min={0} defaultValue={r.amount} className="w-24 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm" />
                  <label className="flex items-center gap-1 text-sm"><input name={`enabled_${r.source}`} type="checkbox" defaultChecked={r.enabled} className="accent-brand-500" /> enabled</label>
                  {r.dailyCap && <span className="text-xs text-white/50">daily cap {r.dailyCap}</span>}
                </div>
              ))}
              <button className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Save XP rules</button>
            </form>
          </section>
          <section className="rounded-2xl border border-white/10 p-5">
            <h2 className="font-bold text-white">Level thresholds</h2>
            <form onSubmit={saveLevels} className="mt-4 space-y-3">
              {settings.levelThresholds.map((t: any) => (
                <div key={t.level} className="flex items-center gap-3">
                  <span className="w-32 text-sm">{t.level}. {t.name}</span>
                  <input name={`xp_${t.level}`} type="number" min={0} defaultValue={t.xpRequired} className="w-28 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm" />
                  <span className="text-xs text-white/50">XP required</span>
                </div>
              ))}
              <button className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Save levels</button>
            </form>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
