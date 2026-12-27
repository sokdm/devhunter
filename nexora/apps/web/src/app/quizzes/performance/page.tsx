"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { ArrowLeft, ChartLine, Target, TrendingDown, TrendingUp } from "lucide-react";
import { quizLabApi, type QuizPerformance, type TopicPerformance } from "@/lib/quizLab";
import { describeRequestFailure } from "@/lib/api";
import { QuizLabBuilder } from "@/components/quiz/QuizLabBuilder";

function accuracyTone(accuracy: number) {
  if (accuracy >= 80) return "green" as const;
  if (accuracy >= 50) return "amber" as const;
  return "red" as const;
}

function TopicRow({ stat, action }: { stat: TopicPerformance; action?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <p className="truncate font-semibold">{stat.topic}</p>
        <p className="text-xs text-ink-700/60 dark:text-mist-200">{stat.subject} · {stat.attempts} {stat.attempts === 1 ? "quiz" : "quizzes"}</p>
      </div>
      <div className="flex items-center gap-2">
        <Badge tone={accuracyTone(stat.accuracy)}>{stat.accuracy}%</Badge>
        {action}
      </div>
    </li>
  );
}

export default function QuizPerformancePage() {
  const [data, setData] = useState<QuizPerformance | null>(null);
  const [error, setError] = useState("");
  const [practise, setPractise] = useState<{ subject: string; topic: string; difficulty: "easy" | "medium" | "hard" } | null>(null);

  useEffect(() => {
    quizLabApi.performance()
      .then(setData)
      .catch((failure) => setError(describeRequestFailure(failure, "Your performance could not be loaded. Try again.")));
  }, []);

  return (
    <AppShell>
      <Link href="/quizzes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-300"><ArrowLeft size={15} /> Back to quizzes</Link>
      <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold"><ChartLine size={24} className="text-brand-600" /> Quiz performance</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Accuracy by topic, your weakest areas and what to practise next. Everything is marked on the server, so these numbers cannot be edited from the browser.</p>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {!data && !error && <div className="mt-4 grid gap-4 sm:grid-cols-2"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>}

      {data && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Overall accuracy", value: `${data.totals.accuracy}%` },
              { label: "Quizzes finished", value: data.totals.quizzes.toLocaleString() },
              { label: "Questions answered", value: data.totals.total.toLocaleString() },
              { label: "Time practising", value: `${Math.round(data.totals.timeSpentSeconds / 60)} min` },
            ].map((card) => (
              <Card key={card.label}>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">{card.label}</p>
                <p className="mt-1 text-2xl font-extrabold">{card.value}</p>
              </Card>
            ))}
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="flex items-center gap-2 font-bold"><TrendingDown size={17} className="text-red-500" /> Weak topics</h2>
              <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">Below 70% accuracy — start here.</p>
              {data.weakTopics.length === 0 ? (
                <p className="mt-3 text-sm text-ink-700/70 dark:text-mist-200">No weak topics yet. Take a quiz to build your profile.</p>
              ) : (
                <ul className="mt-2 divide-y divide-mist-100 dark:divide-ink-800">
                  {data.weakTopics.map((stat) => (
                    <TopicRow
                      key={`${stat.subject}-${stat.topic}`}
                      stat={stat}
                      action={
                        <button
                          onClick={() => setPractise({ subject: stat.subject, topic: stat.topic, difficulty: stat.accuracy < 40 ? "easy" : "medium" })}
                          className="rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Practise
                        </button>
                      }
                    />
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h2 className="flex items-center gap-2 font-bold"><TrendingUp size={17} className="text-emerald-500" /> Strong topics</h2>
              <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">80% and above — keep them warm.</p>
              {data.strongTopics.length === 0 ? (
                <p className="mt-3 text-sm text-ink-700/70 dark:text-mist-200">Nothing at 80% yet — your strongest topics will appear here.</p>
              ) : (
                <ul className="mt-2 divide-y divide-mist-100 dark:divide-ink-800">
                  {data.strongTopics.map((stat) => <TopicRow key={`${stat.subject}-${stat.topic}`} stat={stat} />)}
                </ul>
              )}
            </Card>
          </div>

          {practise && (
            <div className="mt-5">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Target size={15} className="text-brand-600" /> Practising {practise.topic} ({practise.difficulty})</p>
              <QuizLabBuilder initial={{ subject: practise.subject, topic: practise.topic, difficulty: practise.difficulty, count: 10 }} />
            </div>
          )}

          <Card className="mt-5">
            <h2 className="font-bold">Recommended next</h2>
            {data.recommendations.length === 0 ? (
              <p className="mt-2 text-sm text-ink-700/70 dark:text-mist-200">Take a quiz to unlock personalised recommendations.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {data.recommendations.map((rec) => (
                  <li key={`${rec.kind}-${rec.subject}-${rec.topic}`} className="rounded-xl border border-mist-100 px-3 py-2 dark:border-ink-800">
                    <p className="font-semibold">{rec.subject} · {rec.topic} <span className="text-xs font-normal uppercase tracking-wide text-ink-700/60 dark:text-mist-200">{rec.difficulty}</span></p>
                    <p className="text-sm text-ink-700/80 dark:text-mist-200">{rec.reason}</p>
                    <button
                      onClick={() => setPractise({ subject: rec.subject, topic: rec.topic, difficulty: rec.difficulty })}
                      className="mt-1 text-xs font-bold text-brand-700 underline dark:text-brand-300"
                    >
                      Build this quiz
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="mt-5">
            <h2 className="font-bold">Recent quizzes</h2>
            {data.recent.length === 0 ? (
              <div className="mt-2"><EmptyState title="No quizzes yet" body="Build your first quiz and your history appears here." /></div>
            ) : (
              <ul className="mt-2 divide-y divide-mist-100 dark:divide-ink-800">
                {data.recent.map((attempt) => (
                  <li key={attempt.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{attempt.title}</p>
                      <p className="text-xs text-ink-700/60 dark:text-mist-200">{attempt.subject}{attempt.submittedAt ? ` · ${new Date(attempt.submittedAt).toLocaleDateString()}` : ""}</p>
                    </div>
                    <Link href={`/quizzes/results/${attempt.id}`} className="text-sm font-bold text-brand-700 dark:text-brand-300">{attempt.percentage}%</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {data.topics.length > 0 && (
            <Card className="mt-5">
              <h2 className="font-bold">Every topic</h2>
              <ul className="mt-2 divide-y divide-mist-100 dark:divide-ink-800">
                {data.topics.map((stat) => <TopicRow key={`all-${stat.subject}-${stat.topic}`} stat={stat} />)}
              </ul>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
