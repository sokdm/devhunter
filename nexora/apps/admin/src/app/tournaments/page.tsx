"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";

const NEXT: Record<string, string> = {
  draft: "published", published: "registration", registration: "active",
  active: "completed", completed: "results_verification", results_verification: "rewards_issued", rewards_issued: "archived",
};

export default function AdminTournamentsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () => adminGamificationApi.tournaments().then(setItems).catch(() => setError("Admin access required."));
  useEffect(() => { load(); }, []);

  const act = async (t: any, kind: "next" | "finalize" | "rewards") => {
    try {
      if (kind === "next" && NEXT[t.status]) await adminGamificationApi.transitionTournament(t._id, NEXT[t.status]);
      if (kind === "finalize") await adminGamificationApi.finalizeResults(t._id);
      if (kind === "rewards") await adminGamificationApi.issueRewards(t._id);
      setMessage(`${t.name}: ${kind} done.`); load();
    } catch (e: any) { setError(e.message ?? "Action failed."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">Tournaments</h1>
      <p className="mt-1 text-sm text-white/70">Lifecycle: draft → published → registration → active → completed → results verification → rewards issued → archived.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="mt-6 space-y-3">
        {items.length === 0 && <p className="text-white/70">No tournaments yet. Create one via POST /admin/tournaments with a published question bank.</p>}
        {items.map((t) => (
          <div key={t._id} className="rounded-2xl border border-white/10 p-4">
            <p className="font-bold text-white">{t.name} <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-xs">{t.status}</span></p>
            <p className="text-sm text-white/60">{t.subject} · {new Date(t.startsAt).toLocaleString()} → {new Date(t.endsAt).toLocaleString()} · {t.questionIds?.length ?? 0} questions</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {NEXT[t.status] && <button onClick={() => act(t, "next")} className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-semibold">Move to {NEXT[t.status]}</button>}
              {["active", "completed"].includes(t.status) && <button onClick={() => act(t, "finalize")} className="rounded-full border border-white/20 px-4 py-1.5 text-sm">Finalize results</button>}
              {t.status === "results_verification" && <button onClick={() => act(t, "rewards")} className="rounded-full border border-white/20 px-4 py-1.5 text-sm">Issue rewards</button>}
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
