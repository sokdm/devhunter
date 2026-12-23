"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { learningApi } from "@/lib/learning";

interface Quiz { id: string; title: string; subject: string; type: string; timeLimitSeconds: number; passMark: number; description?: string }

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    learningApi.quizzes().then((r) => setQuizzes((r as unknown as { data?: Quiz[] }).data ?? [])).catch(() => setError("Quizzes are unavailable right now."));
  }, []);
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Quizzes</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Answers are auto-saved and marked on the server — scores cannot be edited from the browser.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {quizzes.length === 0 && !error ? <div className="mt-6"><Skeleton className="h-40" /></div> : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((q) => (
            <Card key={q.id} className="flex flex-col">
              <div className="flex items-center justify-between"><Badge tone="brand">{q.subject}</Badge><Badge tone="neutral">{q.type}</Badge></div>
              <h2 className="mt-3 font-bold">{q.title}</h2>
              {q.description && <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{q.description}</p>}
              <p className="mt-4 text-xs font-semibold text-ink-700/60 dark:text-mist-200">{q.timeLimitSeconds > 0 ? `${Math.round(q.timeLimitSeconds / 60)} min · ` : "Untimed · "}Pass mark {q.passMark}%</p>
              <Link href={`/quizzes/${q.id}`} className="mt-4 rounded-full bg-brand-600 px-4 py-2 text-center text-sm font-semibold text-white">Start quiz</Link>
            </Card>
          ))}
          {!quizzes.length && <EmptyState title="No published quizzes yet" body="Teachers and admins publish quizzes from the question bank." />}
        </div>
      )}
    </AppShell>
  );
}
