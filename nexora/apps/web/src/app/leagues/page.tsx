"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Card, EmptyState } from "@/components/ui";
import { gamificationApi } from "@/lib/gamification";
import { describeRequestFailure } from "@/lib/api";
import { Crown, Medal } from "lucide-react";

const LEAGUES = [
  { key: "bronze", name: "Bronze", icon: "🥉" },
  { key: "silver", name: "Silver", icon: "🥈" },
  { key: "gold", name: "Gold", icon: "🥇" },
  { key: "platinum", name: "Platinum", icon: "💎" },
  { key: "diamond", name: "Diamond", icon: "🔷" },
  { key: "champion", name: "Champion", icon: "👑" },
];

export default function LeaguesPage() {
  const [mine, setMine] = useState<any>(null);
  const [selected, setSelected] = useState("bronze");
  const [standings, setStandings] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    gamificationApi.myLeague().then(setMine).catch((error) => setError(describeRequestFailure(error, "Your league could not be loaded.")));
    gamificationApi.leagueStandings("bronze").then(setStandings).catch(() => {});
  }, []);
  const pick = (key: string) => { setSelected(key); gamificationApi.leagueStandings(key).then(setStandings).catch(() => {}); };

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Crown size={24} /> Leagues</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Climb from Bronze to Champion through legitimate weekly performance. Promotion and demotion happen at the weekly reset, based on your rank inside your league.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {mine && (
        <Card className="mt-5">
          <p className="flex items-center gap-2 font-bold"><Medal size={18} /> Your league: <span className="capitalize">{mine.league}</span> {mine.config && <Badge tone="neutral">Top {mine.config.promoteTopN} promote · bottom {mine.config.demoteBottomN} demote</Badge>}</p>
          <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">League moves are applied after each weekly reset. Your history is kept on your account.</p>
        </Card>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {LEAGUES.map((l) => <button key={l.key} onClick={() => pick(l.key)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${selected === l.key ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950" : "border-mist-200 dark:border-ink-700"}`}>{l.icon} {l.name}</button>)}
      </div>
      <Card className="mt-5">
        {!standings || standings.rows.length === 0 ? <EmptyState title="No students in this league yet" body="League standings fill as students earn weekly XP." /> : (
          <ol className="divide-y divide-mist-100 dark:divide-ink-800">
            {standings.rows.map((r: any, i: number) => (
              <li key={r.userId} className="flex items-center gap-4 py-3">
                <span className="w-8 text-center font-extrabold text-brand-600 dark:text-brand-300">{i + 1}</span>
                <Avatar name={r.displayName} src={r.avatar ?? undefined} size={36} />
                <span className="flex-1"><Link href={`/students/${r.userId}`} className="font-semibold hover:underline">{r.displayName}</Link><span className="block text-xs text-ink-700/60 dark:text-mist-200">@{r.username}</span></span>
                <span className="font-bold">{r.xp.toLocaleString()} XP</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </AppShell>
  );
}
