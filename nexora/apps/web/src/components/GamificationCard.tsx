"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, Badge, ProgressBar, Button } from "@/components/ui";
import { gamificationApi } from "@/lib/gamification";
import { Flame, Trophy, Crown, Swords } from "lucide-react";
import { describeRequestFailure } from "@/lib/api";

export default function GamificationCard() {
  const [summary, setSummary] = useState<any>(null);
  const [missions, setMissions] = useState<any>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimError, setClaimError] = useState("");
  const [claimNotice, setClaimNotice] = useState("");

  useEffect(() => {
    gamificationApi.summary().then(setSummary).catch(() => {});
    gamificationApi.missions().then(setMissions).catch(() => {});
  }, []);

  const claim = async (missionId: string) => {
    setClaiming(missionId); setClaimError(""); setClaimNotice("");
    try {
      const result = await gamificationApi.claimMission(missionId) as { xpAwarded?: number; alreadyClaimed?: boolean };
      setClaimNotice(result.alreadyClaimed ? "This reward was already claimed." : `+${result.xpAwarded ?? 0} XP added to your account.`);
      const [nextMissions, nextSummary] = await Promise.all([gamificationApi.missions(), gamificationApi.summary()]);
      setMissions(nextMissions); setSummary(nextSummary);
    } catch (error) { setClaimError(describeRequestFailure(error, "That reward could not be claimed. Please try again.")); }
    finally { setClaiming(null); }
  };

  if (!summary) return null;
  const { level, streak, points, league, tier, badges } = summary;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <p className="flex items-center gap-2 font-bold"><Trophy size={18} /> Level {level.level} — {level.name}</p>
        <ProgressBar value={level.progressPercent} max={100} label={level.nextLevel ? `${level.xp.toLocaleString()} / ${level.nextLevel.xpRequired.toLocaleString()} XP to ${level.nextLevel.name}` : "Max level"} />
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone="amber">🔥 {streak.currentStreak} day streak</Badge>
          <Badge tone="brand">{league} league</Badge>
          <Badge tone="green">{tier.name}</Badge>
          <span className="text-ink-700/70 dark:text-mist-200">Weekly: {points.weekly} pts · Monthly: {points.monthly} pts</span>
        </p>
        <div className="mt-4 flex gap-2">
          <Button href="/leaderboard" variant="secondary">Leaderboards</Button>
          <Button href="/battle" variant="secondary"><Swords size={15} /> Battle</Button>
          <Button href="/tournaments" variant="secondary">Tournaments</Button>
        </div>
        {badges.length > 0 && (
          <p className="mt-4 flex flex-wrap gap-1.5">{badges.slice(0, 8).map((b: any) => <Badge key={b.key} tone="amber">{b.icon} {b.name}</Badge>)}</p>
        )}
      </Card>
      <Card>
        <p className="flex items-center gap-2 font-bold"><Flame size={18} /> Daily missions <span className="text-xs font-medium text-ink-700/60 dark:text-mist-200">({missions?.dayKey})</span></p>
        {claimError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-200">{claimError}</p>}
        {claimNotice && <p role="status" className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{claimNotice}</p>}
        {!missions ? <p className="mt-2 text-sm text-ink-700/70 dark:text-mist-200">Loading…</p> : missions.missions.map((m: any) => (
          <div key={m.id} className="mt-3 flex items-center gap-3">
            <div className="flex-1">
              <p className="text-sm font-semibold">{m.title} <span className="font-normal text-ink-700/60 dark:text-mist-200">+{m.xp} XP</span></p>
              <ProgressBar value={m.progress} max={m.target} />
            </div>
            {m.completed && !m.claimed && <Button disabled={claiming === m.id} onClick={() => void claim(m.id)}>{claiming === m.id ? "Claiming…" : "Claim"}</Button>}
            {m.claimed && <Badge tone="green">Done</Badge>}
          </div>
        ))}
      </Card>
    </div>
  );
}
