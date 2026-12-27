"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, ProgressBar, Skeleton } from "@/components/ui";
import { learningApi } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";

type Analytics = Awaited<ReturnType<typeof learningApi.analytics>>;

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { learningApi.analytics().then(setData).catch((error) => setError(describeRequestFailure(error, "Your analytics could not be loaded."))); }, []);
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!data) return <AppShell><Skeleton className="h-64" /></AppShell>;
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Learning analytics</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Computed from your real attempts, completions and study time. Recommendations use documented rules, not a black-box model.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><p className="text-sm font-medium text-ink-700/70 dark:text-mist-200">Lessons completed</p><p className="mt-2 text-3xl font-extrabold">{data.completedLessons}</p></Card>
        <Card><p className="text-sm font-medium text-ink-700/70 dark:text-mist-200">Quizzes taken</p><p className="mt-2 text-3xl font-extrabold">{data.quizAttempts}</p></Card>
        <Card><p className="text-sm font-medium text-ink-700/70 dark:text-mist-200">Study time</p><p className="mt-2 text-3xl font-extrabold">{Math.round(data.totalStudySeconds / 60)} min</p></Card>
        <Card><p className="text-sm font-medium text-ink-700/70 dark:text-mist-200">Improvement</p><p className="mt-2 text-3xl font-extrabold">{data.improvementPercentPoints === null ? "—" : `${data.improvementPercentPoints > 0 ? "+" : ""}${data.improvementPercentPoints} pts`}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">Second half vs first half of attempts</p></Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-bold">Subject performance</h2>
          {data.subjectPerformance.length === 0 ? <div className="mt-4"><EmptyState title="No subject data yet" body="Take a quiz to build subject statistics." /></div> : (
            <div className="mt-4 space-y-4">{data.subjectPerformance.map((s) => <ProgressBar key={s.subject} value={s.accuracy} max={100} label={`${s.subject} — ${s.accuracy}% (${s.attempts} attempt${s.attempts === 1 ? "" : "s"}, ${Math.round(s.totalTimeSeconds / 60)} min)`} />)}</div>
          )}
        </Card>
        <Card>
          <h2 className="font-bold">Adaptive recommendations</h2>
          <div className="mt-4 space-y-3">
            {data.recommendations.map((r) => <div key={r.title} className="rounded-xl bg-mist-50 p-4 dark:bg-ink-800"><div className="flex items-center gap-2"><Badge tone={r.kind === "revision" ? "amber" : r.kind === "challenge" ? "brand" : "green"}>{r.kind}</Badge><p className="font-semibold">{r.title}</p></div><p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{r.reason}</p></div>)}
          </div>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><h2 className="font-bold">Weak topics</h2><ul className="mt-3 space-y-2 text-sm">{data.weakTopics.map((t) => <li key={t.topic} className="flex justify-between"><span>{t.topic} <span className="text-ink-700/60">({t.subject})</span></span><Badge tone="amber">{t.accuracy}%</Badge></li>)}{!data.weakTopics.length && <li className="text-ink-700/70 dark:text-mist-200">No weak topics flagged yet.</li>}</ul></Card>
        <Card><h2 className="font-bold">Strong topics</h2><ul className="mt-3 space-y-2 text-sm">{data.strongTopics.map((t) => <li key={t.topic} className="flex justify-between"><span>{t.topic} <span className="text-ink-700/60">({t.subject})</span></span><Badge tone="green">{t.accuracy}%</Badge></li>)}{!data.strongTopics.length && <li className="text-ink-700/70 dark:text-mist-200">No strong topics yet — aim for 80%+ on a topic.</li>}</ul></Card>
      </div>
      {data.examResults.length > 0 && (
        <Card className="mt-6"><h2 className="font-bold">Examination results</h2><ul className="mt-3 space-y-2 text-sm">{data.examResults.map((r) => <li key={r.id} className="flex justify-between"><span>{r.status}</span><Badge tone={r.passed ? "green" : "amber"}>{r.percentage}%</Badge></li>)}</ul></Card>
      )}
    </AppShell>
  );
}
