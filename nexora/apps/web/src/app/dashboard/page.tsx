"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { DailyTasks } from "@/components/DailyTasks";
import { DailyChallengeCard } from "@/components/quiz/DailyChallengeCard";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, ProgressBar, Skeleton } from "@/components/ui";
import { ArrowUpRight, Bot, Flame, Rocket, Sparkles, Trophy, Users, Zap } from "lucide-react";
import type { DashboardData } from "@nexora/shared";
import { api, authApi, describeRequestFailure, type SessionUser } from "@/lib/api";
import GamificationCard from "@/components/GamificationCard";


export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loginReward, setLoginReward] = useState(0);
  const [error, setError] = useState("");
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await api.get<{ data: DashboardData }>("/dashboard");
      // API envelope is unwrapped by api.get, so res is the dashboard payload itself.
      const payload = (res as unknown as { data?: DashboardData })?.data ?? (res as unknown as DashboardData);
      setData(payload); setIsDemo(payload.source === "demo");
    } catch (cause) {
      setData(null); setIsDemo(false);
      setError(describeRequestFailure(cause, "Your dashboard could not be loaded. Check the API connection and try again."));
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  // The upgrade panel needs the student's current tier so the plan they are on
  // is marked instead of advertised back to them as an upgrade.
  useEffect(() => { authApi.me().then((r) => setUser(r.user)).catch(() => {}); }, []);

  useEffect(() => {
    try {
      const stored = Number(window.sessionStorage.getItem("nexora-daily-reward") ?? 0);
      if (stored > 0) { setLoginReward(stored); window.sessionStorage.removeItem("nexora-daily-reward"); }
    } catch { /* ignore */ }
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={data?.greetingName ?? user?.displayName ?? "N"} size={56} />
            <div>
              <h1 className="text-2xl font-extrabold">{data ? `Welcome back, ${data.greetingName}` : user ? `Welcome back, ${user.displayName}` : "Your learning dashboard"}</h1>
              <p className="text-sm text-ink-700/75 dark:text-mist-200">{data ? isDemo ? "Demo preview data." : "Here is your day at a glance." : "Your learning progress will appear here."}</p>
            </div>
          </div>
          <Button href="/tutor" variant="secondary" className="w-full sm:w-auto"><Bot size={17} /> Ask the AI tutor</Button>
        </div>

        {loginReward > 0 && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            <Zap size={16} aria-hidden /> +{loginReward} XP for showing up today. Come back tomorrow to keep the streak alive.
          </p>
        )}

        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200"><span>{error}</span><button onClick={() => void load()} className="font-semibold underline">Try again</button></div>}

        <GamificationCard />
        {loading && <div className="grid gap-4 sm:grid-cols-4"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}

        {data && (
          <>
            {data.dailyGoal && (
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><h2 className="font-bold">Today&apos;s goal</h2><p className="text-sm text-ink-700/75 dark:text-mist-200">{data.dailyGoal.completedToday} of {data.dailyGoal.targetLessons} lessons · {data.dailyGoal.minutesToday} of {data.dailyGoal.targetMinutes} minutes</p></div>
                  <ProgressBar value={data.dailyGoal.completedToday} max={data.dailyGoal.targetLessons} />
                </div>
                {data.continueLearning && <p className="mt-3 text-sm"><Link href={`/lessons/${data.continueLearning.id}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">Continue: {data.continueLearning.title}</Link></p>}
              </Card>
            )}
            {(data.revisionReminders?.length ?? 0) > 0 && (
              <Card>
                <h2 className="font-bold">Revision reminders</h2>
                <ul className="mt-3 space-y-2 text-sm">{data.revisionReminders!.map((r) => <li key={r.id}>{r.title} <span className="text-ink-700/70 dark:text-mist-200">— {r.reason}</span></li>)}</ul>
              </Card>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card><div className="flex items-center gap-2 text-sm font-medium"><Zap className="text-brand-500" size={17} /> Total XP</div><p className="mt-2 text-3xl font-extrabold">{(Number(data.totalXp) || 0).toLocaleString()}</p><p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200">Level {data.level} · {data.levelName}</p></Card>
              <Card><div className="flex items-center gap-2 text-sm font-medium"><Flame className="text-accent-500" size={17} /> Daily streak</div><p className="mt-2 text-3xl font-extrabold">{Number(data.currentStreak) || 0} days</p><p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200">Keep it alive today</p></Card>
              <Card><div className="flex items-center gap-2 text-sm font-medium"><Trophy className="text-amber-500" size={17} /> Weekly rank</div><p className="mt-2 text-3xl font-extrabold">{data.weeklyRank ? `#${data.weeklyRank}` : "—"}</p><p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200">{data.weeklyRank ? "Based on stored XP" : "No ranking yet"}</p></Card>
              <Card><div className="flex items-center gap-2 text-sm font-medium"><Sparkles className="text-violet-500" size={17} /> Next level</div><p className="mt-2 text-3xl font-extrabold">{data.xpToNextLevel > 0 ? `${data.xpToNextLevel} XP` : "Max"}</p><p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200">to advance</p></Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <DailyTasks />
                <Card>
                  <div className="flex items-center justify-between"><h2 className="font-bold">Recommended lessons</h2><Button href="/learn" variant="ghost">Browse all</Button></div>
                  <ul className="mt-4 space-y-3">{data.recommendedLessons.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-mist-200 px-4 py-3 dark:border-ink-700">
                      <div><p className="font-semibold">{l.title}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">{l.subject} · {l.lessons} lessons</p></div>
                      <Badge tone="brand">+{l.xpReward} XP</Badge>
                    </li>
                  ))}</ul>
                </Card>
              </div>
              <div className="space-y-6">
                <DailyChallengeCard compact />
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-bold">Your plan</h2>
                      <p className="mt-1 text-xs text-ink-700/70 dark:text-mist-200">
                        You are on <span className="font-semibold capitalize">{user?.plan ?? "free"}</span>.
                        More tutor messages and deeper reasoning are one tap away.
                      </p>
                    </div>
                    <Rocket size={18} className="shrink-0 text-brand-500" aria-hidden />
                  </div>
                  {/* The catalogue itself stays behind this button — the dashboard
                      shows the day's work, not the shop. */}
                  <Link
                    href="/pricing"
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-500"
                  >
                    Upgrade plan <ArrowUpRight size={13} />
                  </Link>
                  <Link href="/pricing" className="mt-2 block text-center text-[11px] text-ink-700/60 hover:underline dark:text-mist-200">
                    Compare what each plan includes
                  </Link>
                </Card>
                <Card>
                  <h2 className="font-bold">Recent achievements</h2>
                  {data.recentAchievements.length === 0 ? <div className="mt-4"><EmptyState title="No achievements yet" body="Complete your first lesson to earn your first badge. We never show fabricated achievements." /></div> : <ul className="mt-4 space-y-2">{data.recentAchievements.map((a) => <li key={a}>{a}</li>)}</ul>}
                </Card>
                <Card>
                  <h2 className="font-bold">Upcoming competitions</h2>
                  <ul className="mt-4 space-y-3">{data.upcomingCompetitions.map((c) => (
                    <li key={c.id} className="flex items-start gap-3"><Trophy className="mt-0.5 text-amber-500" size={18} /><div><p className="font-semibold">{c.title}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">{c.subject} · Starts in ~{c.startsInDays} days · {c.format}</p></div></li>
                  ))}</ul>
                  <p className="mt-4 text-xs text-ink-700/60 dark:text-mist-200">No winners are shown — competitions have not closed yet.</p>
                </Card>
                <Card>
                  <h2 className="flex items-center gap-2 font-bold"><Users size={17} /> Community activity</h2>
                  <p className="mt-2 text-sm text-ink-700/80 dark:text-mist-200">Community chat and study groups arrive with the realtime release. Your profile is already ready to share.</p>
                  <Button href="/community" variant="secondary" className="mt-4">Preview community</Button>
                </Card>
              </div>
            </div>
            <p className="text-xs text-ink-700/60 dark:text-mist-200">Data source: {isDemo ? "demo (API unavailable)" : "live API"} · Signed in via HttpOnly cookies.</p>
          </>
        )}
      </div>
    </AppShell>
  );
}
