"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { Flame, Play, Timer, Trophy } from "lucide-react";
import { learningApi } from "@/lib/learning";

interface Quiz { id: string; title: string; subject: string; type: string; timeLimitSeconds: number; passMark: number; description?: string }

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState("all");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    learningApi.quizzes()
      .then((r) => { if (active) setQuizzes((r as unknown as { data?: Quiz[] }).data ?? []); })
      .catch(() => { if (active) setError("Trivia rounds could not be loaded. Check your connection and try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const subjects = Array.from(new Set(quizzes.map((q) => q.subject)));
  const visible = subject === "all" ? quizzes : quizzes.filter((q) => q.subject === subject);
  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Flame size={24} className="text-accent-500" /> Trivia</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Quick-fire rounds: one question at a time, 25 seconds each, streak bonus for momentum. Answers are auto-saved and marked on the server — scores cannot be edited from the browser.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setSubject("all")} className={`rounded-full px-3 py-1 text-xs font-semibold ${subject === "all" ? "bg-brand-600 text-white" : "border border-mist-200 text-ink-700 dark:border-ink-700 dark:text-mist-200"}`}>All subjects</button>
        {subjects.map((s) => (
          <button key={s} onClick={() => setSubject(s)} className={`rounded-full px-3 py-1 text-xs font-semibold ${subject === s ? "bg-brand-600 text-white" : "border border-mist-200 text-ink-700 dark:border-ink-700 dark:text-mist-200"}`}>{s}</button>
        ))}
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
      ) : quizzes.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No trivia rounds yet" body="An administrator publishes rounds from the admin console → Quizzes. Rounds appear here as soon as they are published, along with the starter question bank." />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((q) => (
            <Card key={q.id} className="flex flex-col">
              <div className="flex items-center justify-between"><Badge tone="brand">{q.subject}</Badge><Badge tone="neutral">{q.type}</Badge></div>
              <h2 className="mt-3 font-bold">{q.title}</h2>
              {q.description && <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{q.description}</p>}
              <p className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-ink-700/60 dark:text-mist-200">
                <span className="inline-flex items-center gap-1"><Timer size={13} /> {q.timeLimitSeconds > 0 ? `${Math.round(q.timeLimitSeconds / 60)} min round` : "Untimed practice"}</span>
                <span className="inline-flex items-center gap-1"><Trophy size={13} /> Pass {q.passMark}%</span>
              </p>
              <Link href={`/quizzes/${q.id}`} className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-center text-sm font-semibold text-white"><Play size={15} /> Play trivia</Link>
            </Card>
          ))}
          {!visible.length && <EmptyState title={quizzes.length ? "No rounds for that subject" : "No trivia rounds yet"} body={quizzes.length ? "Pick another subject or play the all-subject mix." : "Admins publish quizzes from the question bank — create one and it appears here instantly."} />}
        </div>
      )}
    </AppShell>
  );
}
