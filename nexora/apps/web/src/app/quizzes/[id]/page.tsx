"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Button, Card, Skeleton } from "@/components/ui";
import { QuestionInput } from "@/components/QuestionPlayer";
import { learningApi, type SafeQuestion } from "@/lib/learning";

export default function QuizPlayerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [questions, setQuestions] = useState<SafeQuestion[]>([]);
  const [attemptId, setAttemptId] = useState("");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    learningApi.startQuiz(id).then((r) => {
      setQuestions(r.questions); setAttemptId(r.attemptId);
      if (r.timeLimitSeconds > 0) setSecondsLeft(Math.floor((new Date(r.deadline ?? Date.now()).getTime() - Date.now()) / 1000));
    }).catch(() => setError("Sign in to start this quiz."));
  }, [id]);

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0) { submit(); return; }
    const t = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(t);
  });

  function updateAnswer(value: unknown) {
    const next = { ...answers, [String(index)]: value };
    setAnswers(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { if (attemptId) learningApi.saveQuizAnswers(attemptId, next).catch(() => {}); }, 600);
  }
  async function submit() {
    if (!attemptId || submitting) return;
    setSubmitting(true);
    try {
      await learningApi.saveQuizAnswers(attemptId, answers).catch(() => {});
      const result = await learningApi.submitQuiz(attemptId);
      router.push(`/quizzes/results/${result.id}`);
    } catch { setError("Submission failed — your answers are saved. Try again."); setSubmitting(false); }
  }
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!questions.length) return <AppShell><Skeleton className="h-64" /></AppShell>;
  const q = questions[index];
  const mm = secondsLeft !== null ? `${Math.floor(Math.max(0, secondsLeft) / 60)}:${String(Math.max(0, secondsLeft) % 60).padStart(2, "0")}` : null;
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Quiz</h1>
          {mm && <span className={`rounded-full px-4 py-2 text-sm font-bold ${secondsLeft !== null && secondsLeft < 60 ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200" : "bg-mist-100 dark:bg-ink-800"}`}>⏱ {mm} left</span>}
        </div>
        <p className="text-sm text-ink-700/75 dark:text-mist-200">Question {index + 1} of {questions.length} · {q.topic} · {q.difficulty} · {q.marks} mark(s) · Autosaved</p>
        <Card>
          <p className="text-lg font-bold">{q.stem}</p>
          <QuestionInput question={q} value={answers[String(index)]} onChange={updateAnswer} />
        </Card>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</Button>
          {index < questions.length - 1
            ? <Button onClick={() => setIndex(index + 1)}>Next</Button>
            : <Button onClick={submit} disabled={submitting}>{submitting ? "Submitting…" : "Submit quiz"}</Button>}
        </div>
        <p className="text-xs text-ink-700/60 dark:text-mist-200">Timed quizzes submit automatically when the timer reaches zero.</p>
      </div>
    </AppShell>
  );
}
