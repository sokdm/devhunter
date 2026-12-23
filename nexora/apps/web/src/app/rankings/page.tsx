"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui";
import { api } from "@/lib/api";
import { DEMO_LEADERBOARD } from "@/lib/mock";

interface Row { id?: string; username: string; displayName: string; totalXp?: number; xp?: number; currentStreak?: number; streak?: number }

export default function RankingsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    api.get<{ data: Row[] }>("/users?page=1&limit=20")
      .then((res) => { const list = (res as unknown as { data?: Row[] }).data ?? (res as unknown as Row[]); setRows(list.length ? list : DEMO_LEADERBOARD); setDemo(!list.length); })
      .catch(() => { setRows(DEMO_LEADERBOARD); setDemo(true); });
  }, []);
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Rankings</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Ranked by stored XP. {demo ? "Showing demo rows only — no real rankings exist yet." : "Live from the API."}</p>
      {demo && <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">Demo data — these are not real students or scores.</p>}
      <Card className="mt-6">
        {rows.length === 0 ? <EmptyState title="No rankings yet" body="Be the first student to earn XP." /> : (
          <ol className="divide-y divide-mist-100 dark:divide-ink-800">
            {rows.map((r, i) => (
              <li key={r.id ?? r.username} className="flex items-center gap-4 py-3">
                <span className="w-8 text-center font-extrabold text-brand-600 dark:text-brand-300">#{i + 1}</span>
                <Avatar name={r.displayName} size={40} />
                <div className="flex-1"><p className="font-semibold">{r.displayName}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">@{r.username}</p></div>
                <Badge tone="amber">🔥 {r.currentStreak ?? r.streak ?? 0}</Badge>
                <span className="font-bold">{(r.totalXp ?? r.xp ?? 0).toLocaleString()} XP</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </AppShell>
  );
}
