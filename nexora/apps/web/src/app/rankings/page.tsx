"use client";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { Crown, Flame, Globe2, Medal, RefreshCw } from "lucide-react";

/**
 * Rankings.
 *
 * Reads the public leaderboard endpoints (which already exclude staff accounts)
 * and renders defensively: every field may be missing on a fresh account, and a
 * failed request shows a retry card instead of throwing the app into its error
 * screen.
 */

interface LeaderboardRow {
  rank?: number;
  userId?: string;
  username?: string;
  displayName?: string;
  avatar?: string | null;
  country?: string | null;
  score?: number;
  lifetimeXp?: number;
  streak?: number;
}

type Period = "global" | "weekly" | "monthly";

const TABS: { id: Period; label: string; icon: typeof Globe2 }[] = [
  { id: "global", label: "All time", icon: Crown },
  { id: "weekly", label: "This week", icon: Flame },
  { id: "monthly", label: "This month", icon: Medal },
];

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function name(row: LeaderboardRow): string {
  const display = typeof row.displayName === "string" && row.displayName.trim() ? row.displayName : row.username;
  return typeof display === "string" && display.trim() ? display : "Student";
}

export default function RankingsPage() {
  const [period, setPeriod] = useState<Period>("global");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (next: Period) => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get<{ rows?: LeaderboardRow[] }>(`/gamification/leaderboards/${next}?page=1&limit=50`);
      const list = Array.isArray(res?.rows) ? res.rows : [];
      setRows(list);
    } catch {
      setRows([]);
      setError("Rankings could not be loaded right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(period); }, [load, period]);

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Rankings</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Ranked by XP. Only students appear here — staff accounts are excluded.</p>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Ranking period">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = period === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              onClick={() => setPeriod(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${active ? "bg-brand-600 text-white" : "border border-mist-200 text-ink-700 dark:border-ink-700 dark:text-mist-200"}`}
            >
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">
          <span>{error}</span>
          <button onClick={() => void load(period)} className="inline-flex items-center gap-1.5 font-semibold underline"><RefreshCw size={14} /> Try again</button>
        </div>
      )}

      <Card className="mt-5">
        {loading ? (
          <div className="space-y-3"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No rankings yet" body={error ? "We could not reach the rankings service. Try again in a moment." : "Be the first student to earn XP this period."} />
        ) : (
          <ol className="divide-y divide-mist-100 dark:divide-ink-800">
            {rows.map((row, index) => (
              <li key={row.userId ?? `${name(row)}-${index}`} className="flex items-center gap-3 py-3">
                <span className="w-8 text-center font-extrabold text-brand-600 dark:text-brand-300">#{num(row.rank) || index + 1}</span>
                <Avatar name={name(row)} src={row.avatar ?? undefined} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{name(row)}</p>
                  <p className="truncate text-xs text-ink-700/60 dark:text-mist-200">
                    {row.username ? `@${row.username}` : ""}{row.country ? ` · ${row.country}` : ""}
                  </p>
                </div>
                <Badge tone="amber">🔥 {num(row.streak)}</Badge>
                <span className="whitespace-nowrap font-bold">{num(row.score ?? row.lifetimeXp).toLocaleString()} XP</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </AppShell>
  );
}
