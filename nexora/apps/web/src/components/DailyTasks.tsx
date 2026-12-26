"use client";
import { useCallback, useEffect, useState } from "react";
import { gamificationApi } from "@/lib/gamification";
import { Check, Gift, Loader2, Sparkles } from "lucide-react";

interface Mission {
  id: string;
  title: string;
  description: string;
  xp: number;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

/**
 * Daily tasks. Progress is computed on the server from real activity (lessons,
 * quizzes, exams, tutor messages, signing in) and XP is only paid when the
 * student claims — once per day, enforced by the XP ledger.
 */
export function DailyTasks({ title = "Daily tasks", className = "" }: { title?: string; className?: string }) {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [dayKey, setDayKey] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    gamificationApi.missions()
      .then((data) => {
        setMissions(data.missions as Mission[]);
        setDayKey(data.dayKey);
      })
      .catch(() => setError("Daily tasks could not be loaded."));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function claim(mission: Mission) {
    setBusy(mission.id);
    setError("");
    try {
      const result = (await gamificationApi.claimMission(mission.id)) as { xpAwarded?: number };
      setNotice(`+${result.xpAwarded ?? mission.xp} XP claimed`);
      window.setTimeout(() => setNotice(""), 2500);
      load();
    } catch (claimError) {
      setError(claimError instanceof Error ? claimError.message : "That reward could not be claimed.");
    } finally {
      setBusy(null);
    }
  }

  const totalClaimable = missions.filter((m) => m.completed && !m.claimed).reduce((sum, m) => sum + m.xp, 0);

  return (
    <section className={`rounded-2xl border border-mist-200 bg-white p-4 dark:border-ink-700 dark:bg-ink-900 ${className}`} aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 font-bold text-ink-900 dark:text-white"><Sparkles size={16} className="text-brand-500" aria-hidden /> {title}</h2>
          <p className="text-[11px] text-ink-700/60 dark:text-mist-200">{dayKey ? `Resets at midnight · ${dayKey}` : "Resets every day"}</p>
        </div>
        {totalClaimable > 0 && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
            {totalClaimable} XP ready
          </span>
        )}
      </div>

      {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-200">{error}</p>}
      {notice && <p role="status" className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">{notice}</p>}

      <ul className="mt-3 space-y-2">
        {missions.map((mission) => {
          const percent = Math.round((Math.min(mission.progress, mission.target) / mission.target) * 100);
          return (
            <li key={mission.id} className="rounded-xl border border-mist-100 bg-mist-50/70 p-3 dark:border-ink-800 dark:bg-ink-800/60">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900 dark:text-white">{mission.title}</p>
                  <p className="text-[11px] text-ink-700/65 dark:text-mist-200">{mission.description}</p>
                </div>
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-200">+{mission.xp} XP</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist-200 dark:bg-ink-700" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${mission.title} progress`}>
                  <div className={`h-full rounded-full transition-all ${mission.completed ? "bg-emerald-500" : "bg-gradient-to-r from-brand-500 to-violet-500"}`} style={{ width: `${percent}%` }} />
                </div>
                <span className="w-10 text-right text-[10px] font-semibold text-ink-700/60 dark:text-mist-200">{Math.min(mission.progress, mission.target)}/{mission.target}</span>
                {mission.claimed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><Check size={11} /> Claimed</span>
                ) : mission.completed ? (
                  <button
                    type="button"
                    onClick={() => void claim(mission)}
                    disabled={busy === mission.id}
                    className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-60"
                  >
                    {busy === mission.id ? <Loader2 size={11} className="animate-spin" /> : <Gift size={11} />} Claim
                  </button>
                ) : (
                  <span className="rounded-full border border-mist-200 px-2 py-1 text-[10px] font-semibold text-ink-700/60 dark:border-ink-700 dark:text-mist-200">In progress</span>
                )}
              </div>
            </li>
          );
        })}
        {missions.length === 0 && !error && <li className="text-xs text-ink-700/60 dark:text-mist-200">Loading today&apos;s tasks…</li>}
      </ul>
    </section>
  );
}
