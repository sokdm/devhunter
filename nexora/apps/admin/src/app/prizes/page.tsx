"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";

export default function AdminPrizesPage() {
  const [prizes, setPrizes] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [form, setForm] = useState({ name: "", description: "", type: "physical", valueNote: "", stock: 1, status: "active" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () => {
    adminGamificationApi.prizes().then(setPrizes).catch(() => setError("Admin access required."));
    adminGamificationApi.rewards().then(setRewards).catch(() => {});
  };
  useEffect(load, []);

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try { await adminGamificationApi.createPrize({ ...form, stock: Number(form.stock), eligibility: { countries: [] } }); setMessage("Prize created."); load(); }
    catch { setError("Could not create prize."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">Prizes &amp; rewards</h1>
      <p className="mt-1 text-sm text-white/70">Only funded, approved prizes should be made active. Rewards move pending → approved → fulfilled, every step audited.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 p-5">
          <h2 className="font-bold text-white">Prizes</h2>
          <ul className="mt-3 divide-y divide-white/10">
            {prizes.map((p) => <li key={p._id} className="py-2 text-sm"><strong>{p.name}</strong> <span className="text-white/50">· {p.type} · stock {p.stock} · {p.status}</span><span className="block text-white/60">{p.description}</span></li>)}
          </ul>
          <form onSubmit={create} className="mt-5 space-y-3">
            {([["name", "Name"], ["description", "Description"], ["valueNote", "Value note (e.g. R500 book voucher)"]] as const).map(([k, label]) => (
              <label key={k} className="block text-sm">{label}<input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" required={k === "name"} /></label>
            ))}
            <label className="block text-sm">Type
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2">
                <option value="physical">Physical prize</option><option value="book">Educational book</option><option value="equipment">Learning equipment</option>
                <option value="sponsored">Sponsored reward</option><option value="scholarship">Scholarship</option><option value="badge">Badge</option><option value="title">Title</option><option value="other">Other</option>
              </select>
            </label>
            <label className="block text-sm">Stock<input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" /></label>
            <button className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Create prize</button>
          </form>
        </section>
        <section className="rounded-2xl border border-white/10 p-5">
          <h2 className="font-bold text-white">Reward queue ({rewards.length})</h2>
          {rewards.length === 0 ? <p className="mt-3 text-sm text-white/70">No rewards yet.</p> : (
            <ul className="mt-3 divide-y divide-white/10">
              {rewards.map((r) => (
                <li key={r._id} className="py-3 text-sm">
                  <strong>{r.user?.displayName ?? r.user}</strong> <span className="text-white/50">· #{r.placement ?? "?"} · {r.sourceType} · {r.status}</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.status === "pending_verification" && <button onClick={async () => { await adminGamificationApi.rewardAction(r._id, "verify"); load(); }} className="rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold">Verify &amp; approve</button>}
                    {r.status === "approved" && <button onClick={async () => { await adminGamificationApi.rewardAction(r._id, "fulfill"); load(); }} className="rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold">Mark fulfilled</button>}
                    {["pending_verification", "approved"].includes(r.status) && <button onClick={async () => { await adminGamificationApi.rewardAction(r._id, "reject"); load(); }} className="rounded-full border border-white/20 px-3 py-1 text-xs">Reject</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
