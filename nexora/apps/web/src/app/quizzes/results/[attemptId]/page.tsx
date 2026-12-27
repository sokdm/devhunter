"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Badge, Card, Skeleton } from "@/components/ui";
import { learningApi } from "@/lib/learning";

export default function QuizResultsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<{ percentage: number; score: number; maxScore: number; passed: boolean; answers?: Record<string, unknown>; questions: { stem: string; type?: string; correctAnswer: string | string[]; explanation?: string; result?: { correct: boolean | null; marksAwarded: number; maxMarks: number } }[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { learningApi.quizResults(attemptId).then(setData).catch(() => setError("Result not found.")); }, [attemptId]);
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!data) return <AppShell><Skeleton className="h-64" /></AppShell>;
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold">Your result</h1>
            <Badge tone={data.passed ? "green" : "amber"}>{data.passed ? "Passed" : "Keep practising"}</Badge>
          </div>
          <p className="mt-3 text-4xl font-extrabold">{data.percentage}%</p>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">{data.score} of {data.maxScore} marks. Marked on the server.</p>
        </Card>
        {data.questions.map((q, i) => (
          <Card key={i}>
            <p className="font-semibold">{i + 1}. {q.stem}</p>
            {q.result?.correct === null ? <p className="mt-2 text-sm text-ink-700/75 dark:text-mist-200">Written answer — awaiting manual marking. Model answer: {String(q.correctAnswer)}</p>
              : <p className="mt-2 text-sm font-semibold">{q.result?.correct ? "✓ Correct" : "✗ Not correct"} — {q.result?.marksAwarded}/{q.result?.maxMarks} marks</p>}
            <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">
              <strong>{q.type === "multi_select" ? "Correct answers" : "Correct answer"}:</strong>{" "}
              {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(", ") : String(q.correctAnswer)}
            </p>
            {(() => {
              const given = data?.answers?.[String(i)] ?? data?.answers?.[`q${i}`];
              if (given === undefined || given === null || given === "") return null;
              return (
                <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200/80">
                  <strong>You chose:</strong> {Array.isArray(given) ? given.join(", ") : String(given)}
                </p>
              );
            })()}
            {q.explanation && <p className="mt-2 text-sm text-ink-700/85 dark:text-mist-200"><strong>Explanation:</strong> {q.explanation}</p>}
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
