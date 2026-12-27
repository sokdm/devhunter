"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, EmptyState, Input, Select } from "@/components/ui";
import { gamificationApi, type LeaderboardRow, type Page } from "@/lib/gamification";
import { describeRequestFailure } from "@/lib/api";
import { Trophy } from "lucide-react";

const TABS = [
  { key: "global", label: "Lifetime" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "country", label: "Country" },
  { key: "friends", label: "Friends" },
  { key: "subject", label: "Subject" },
] as const;

export default function LeaderboardPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("global");
  const [data, setData] = useState<Page<LeaderboardRow> | null>(null);
  const [country, setCountry] = useState("Nigeria");
  const [subject, setSubject] = useState("Mathematics");
  const [error, setError] = useState("");

  const load = (t: typeof tab = tab) => {
    const loaders = {
      global: () => gamificationApi.global(),
      weekly: () => gamificationApi.weekly(),
      monthly: () => gamificationApi.monthly(),
      country: () => gamificationApi.country(country),
      friends: () => gamificationApi.friends(),
      subject: () => gamificationApi.subject(subject),
    };
    loaders[t]().then(setData).catch((error) => setError(describeRequestFailure(error, "Leaderboards could not be loaded.")));
  };
  useEffect(() => { load("global"); }, []);

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Trophy size={24} /> Leaderboards</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Rankings are calculated on the server from validated XP. Weekly points reset every Monday — lifetime XP and levels never do.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        {TABS.map((t) => <Button key={t.key} variant={tab === t.key ? "primary" : "secondary"} onClick={() => { setTab(t.key); load(t.key); }}>{t.label}</Button>)}
      </div>
      {tab === "country" && <div className="mt-3 flex gap-2"><Input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" /><Button onClick={() => load("country")}>Show</Button></div>}
      {tab === "subject" && <div className="mt-3 flex gap-2"><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" /><Button onClick={() => load("subject")}>Show</Button></div>}
      <Card className="mt-5">
        {!data || data.rows.length === 0 ? <EmptyState title="No rankings yet" body="Earn XP by learning — the first week will fill this board." /> : (
          <ol className="divide-y divide-mist-100 dark:divide-ink-800">
            {data.rows.map((r) => (
              <li key={r.userId} className="flex items-center gap-4 py-3">
                <span className={`w-10 text-center font-extrabold ${r.rank === 1 ? "text-amber-500" : r.rank === 2 ? "text-slate-400" : r.rank === 3 ? "text-amber-700" : "text-brand-600 dark:text-brand-300"}`}>#{r.rank}</span>
                <Avatar name={r.displayName} src={r.avatar ?? undefined} size={40} />
                <div className="min-w-0 flex-1">
                  <Link href={`/students/${r.userId}`} className="block truncate font-semibold hover:underline">{r.displayName}</Link>
                  <span className="text-xs text-ink-700/60 dark:text-mist-200">@{r.username}{r.country ? ` · ${r.country}` : ""} · 🔥 {r.streak} day streak</span>
                </div>
                {r.rank <= 3 && <Badge tone={r.rank === 1 ? "amber" : r.rank === 2 ? "neutral" : "amber"}>{r.rank === 1 ? "🥇 Gold" : r.rank === 2 ? "🥈 Silver" : "🥉 Bronze"}</Badge>}
                <span className="font-bold">{r.score.toLocaleString()} {tab === "global" ? "XP" : "pts"}</span>
              </li>
            ))}
          </ol>
        )}
        {data && data.total > data.limit && <p className="mt-4 text-sm text-ink-700/70 dark:text-mist-200">Showing {data.rows.length} of {data.total} students.</p>}
      </Card>
      <p className="mt-4 text-xs text-ink-700/60 dark:text-mist-200">Tie-break: score, then lifetime XP, then streak, then username. Weekly winners earn champion badges and pending rewards that an administrator verifies.</p>
    </AppShell>
  );
}
