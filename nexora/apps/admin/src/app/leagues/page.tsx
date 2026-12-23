"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";

export default function AdminLeaguesPage() {
  const [settings, setSettings] = useState<any>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { adminGamificationApi.settings().then(setSettings).catch(() => setError("Admin access required.")); }, []);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const configs = settings.leagueConfigs.map((c: any) => ({
      ...c,
      promoteTopN: Number(fd.get(`promote_${c.key}`) ?? c.promoteTopN),
      demoteBottomN: Number(fd.get(`demote_${c.key}`) ?? c.demoteBottomN),
      minMembers: Number(fd.get(`min_${c.key}`) ?? c.minMembers),
    }));
    try { await adminGamificationApi.updateLeagueConfigs(configs); setMessage("League rules saved."); } catch { setError("Could not save league rules."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">League rules</h1>
      <p className="mt-1 text-sm text-white/70">Promotion and demotion are applied automatically at the weekly reset, ranked inside each league.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      {!settings ? <p className="mt-6 text-white/70">Loading…</p> : (
        <form onSubmit={save} className="mt-6 overflow-x-auto rounded-2xl border border-white/10 p-5">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-white/60"><th className="py-2">League</th><th>Promote top N</th><th>Demote bottom N</th><th>Min members</th></tr></thead>
            <tbody>
              {settings.leagueConfigs.map((c: any) => (
                <tr key={c.key} className="border-t border-white/10">
                  <td className="py-2 font-semibold capitalize">{c.name}</td>
                  <td><input name={`promote_${c.key}`} type="number" min={0} defaultValue={c.promoteTopN} className="w-24 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5" /></td>
                  <td><input name={`demote_${c.key}`} type="number" min={0} defaultValue={c.demoteBottomN} className="w-24 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5" /></td>
                  <td><input name={`min_${c.key}`} type="number" min={1} defaultValue={c.minMembers} className="w-24 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="mt-5 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Save league rules</button>
        </form>
      )}
    </AdminShell>
  );
}
