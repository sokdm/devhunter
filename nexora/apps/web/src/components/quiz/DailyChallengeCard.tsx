"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Loader2, Sparkles, Trophy } from "lucide-react";
import { Button, Card, Skeleton } from "@/components/ui";
import { quizLabApi, type DailyChallenge } from "@/lib/quizLab";
import { describeRequestFailure } from "@/lib/api";

/**
 * One challenge per student per UTC day. It is deterministic for everybody, so
 * the leaderboard is fair, and the server refuses to build a second one.
 */
export function DailyChallengeCard({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<DailyChallenge | null>(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{ rows: { rank: number; displayName: string; percentage: number; me: boolean }[]; mine: { rank: number; percentage: number } | null; participants: number } | null>(null);

  useEffect(() => {
    let active = true;
    quizLabApi.daily()
      .then((data) => { if (active) setState(data); })
      .catch(() => { if (active) setError("The daily challenge could not load."); });
    quizLabApi.leaderboard()
      .then((data) => { if (active) setLeaderboard(data); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function start() {
    setStarting(true);
    setError("");
    try {
      const result = await quizLabApi.startDaily();
      router.push(`/quizzes/${result.quizId}`);
    } catch (failure) {
      setError(describeRequestFailure(failure, "The challenge could not start. Try again in a moment."));
      setStarting(false);
    }
  }

  if (!state && !error) return <Card><Skeleton className="h-40" /></Card>;

  return (
    <Card>
      <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarCheck size={18} className="text-emerald-500" /> Daily challenge</h2>
      {error && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
      {state && (
        <>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">
            {state.spec.subject} · {state.spec.topic} · {state.spec.difficulty} · {state.spec.count} questions
          </p>
          {state.completed ? (
            <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              Completed today — {state.percentage}%{state.awardedXp ? ` · +${state.awardedXp} XP` : ""}. Come back tomorrow for a new one.
            </div>
          ) : (
            <Button onClick={start} disabled={starting} className="mt-3 inline-flex w-full items-center justify-center gap-2">
              {starting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {starting ? "Preparing…" : "Start today's challenge"}
            </Button>
          )}
          {!compact && leaderboard && leaderboard.rows.length > 0 && (
            <div className="mt-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">
                <Trophy size={13} /> Today&apos;s top scores
              </p>
              <ol className="mt-2 space-y-1 text-sm">
                {leaderboard.rows.slice(0, 5).map((row) => (
                  <li key={row.rank} className={`flex items-center justify-between rounded-lg px-2 py-1 ${row.me ? "bg-brand-50 font-semibold dark:bg-brand-950/50" : ""}`}>
                    <span>#{row.rank} {row.displayName}</span>
                    <span>{row.percentage}%</span>
                  </li>
                ))}
              </ol>
              {leaderboard.mine && <p className="mt-2 text-xs text-ink-700/70 dark:text-mist-200">You are #{leaderboard.mine.rank} today.</p>}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
