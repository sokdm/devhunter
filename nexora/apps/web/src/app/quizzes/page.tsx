"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { ChartLine, Flame, Play, Timer, Trophy } from "lucide-react";
import { learningApi } from "@/lib/learning";
import { QuizLabBuilder } from "@/components/quiz/QuizLabBuilder";
import { DailyChallengeCard } from "@/components/quiz/DailyChallengeCard";

interface Quiz { id: string; title: string; subject: string; type: string; timeLimitSeconds: number; passMark: number; description?: string }

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    learningApi.quizzes()
      .then((r) => { setQuizzes((r as unknown as { data?: Quiz[] }).data ?? []); setError(""); })
      .catch(() => setError("Trivia rounds could not be loaded. Check your connection and try again."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const subjects = Array.from(new Set(quizzes.map((q) => q.subject)));
  const visible = subject === "all" ? quizzes : quizzes.filter((q) => q.subject === subject);

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Flame size={24} className="text-accent-500" /> Quizzes</h1>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">
            Build your own quiz on any topic, take today&apos;s challenge, or play a trivia round. Every answer is marked on the server with a full explanation.
          </p>
        </div>
        <Link href="/quizzes/performance" className="inline-flex items-center gap-2 rounded-full border border-mist-200 px-4 py-2 text-sm font-semibold text-ink-800 dark:border-ink-700 dark:text-mist-100">
          <ChartLine size={16} /> My performance
        </Link>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <QuizLabBuilder />
        <DailyChallengeCard />
      </div>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Trophy size={18} className="text-amber-500" /> Trivia rounds</h2>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSubject("all")} className={`rounded-full px-3 py-1 text-xs font-semibold ${subject === "all" ? "bg-brand-600 text-white" : "border border-mist-200 text-ink-700 dark:border-ink-700 dark:text-mist-200"}`}>All subjects</button>
            {subjects.map((item) => (
              <button key={item} onClick={() => setSubject(item)} className={`rounded-full px-3 py-1 text-xs font-semibold ${subject === item ? "bg-brand-600 text-white" : "border border-mist-200 text-ink-700 dark:border-ink-700 dark:text-mist-200"}`}>{item}</button>
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
            {error} <button onClick={load} className="font-semibold underline">Try again</button>
          </p>
        )}
        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
        ) : quizzes.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No trivia rounds yet" body="Build a quiz above — it works right now, no admin needed. Published trivia rounds also appear here." />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((quiz) => (
              <Card key={quiz.id} className="flex flex-col">
                <div className="flex items-center justify-between"><Badge tone="brand">{quiz.subject}</Badge><Badge tone="neutral">{quiz.type}</Badge></div>
                <h3 className="mt-3 font-bold">{quiz.title}</h3>
                {quiz.description && <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{quiz.description}</p>}
                <p className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-ink-700/60 dark:text-mist-200">
                  <span className="inline-flex items-center gap-1"><Timer size={13} /> {quiz.timeLimitSeconds > 0 ? `${Math.round(quiz.timeLimitSeconds / 60)} min round` : "Untimed practice"}</span>
                  <span className="inline-flex items-center gap-1"><Trophy size={13} /> Pass {quiz.passMark}%</span>
                </p>
                <Link href={`/quizzes/${quiz.id}`} className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-center text-sm font-semibold text-white"><Play size={15} /> Play trivia</Link>
              </Card>
            ))}
            {!visible.length && <EmptyState title="No rounds for that subject" body="Pick another subject or build your own quiz above." />}
          </div>
        )}
      </section>
    </AppShell>
  );
}
