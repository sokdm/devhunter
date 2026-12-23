"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Button, Card, Skeleton } from "@/components/ui";
import { QuestionInput } from "@/components/QuestionPlayer";
import { learningApi, type SafeQuestion } from "@/lib/learning";

export default function ExamPlayerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [attemptId, setAttemptId] = useState("");
  const [questions, setQuestions] = useState<SafeQuestion[]>([]);
  const [sections, setSections] = useState<{ index: number; title: string; instructions?: string; questionIds: string[] }[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    learningApi.startExam(id).then((r) => {
      setAttemptId(r.attemptId); setQuestions(r.questions); setSections(r.sections);
      if (r.deadline) setSecondsLeft(Math.floor((new Date(r.deadline).getTime() - Date.now()) / 1000));
    }).catch(() => setError("Register first, then sign in to start this examination."));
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
    saveTimer.current = setTimeout(() => { if (attemptId) learningApi.saveExamAnswers(attemptId, next, sections.findIndex((s) => s.questionIds.includes(questions[index]?.id))).catch(() => {}); }, 600);
  }
  async function submit() {
    if (!attemptId || submitting) return;
    setSubmitting(true);
    try {
      await learningApi.saveExamAnswers(attemptId, answers).catch(() => {});
      const result = await learningApi.submitExam(attemptId);
      router.push(`/exams/results/${result.id}`);
    } catch { setError("Submission failed — your answers are auto-saved. Try again."); setSubmitting(false); }
  }
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!questions.length) return <AppShell><Skeleton className="h-64" /></AppShell>;
  const q = questions[index];
  const section = sections.find((s) => s.questionIds.includes(q.id));
  const mm = secondsLeft !== null ? `${Math.floor(Math.max(0, secondsLeft) / 60)}:${String(Math.max(0, secondsLeft) % 60).padStart(2, "0")}` : null;
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Examination</h1>
          {mm && <span className={`rounded-full px-4 py-2 text-sm font-bold ${secondsLeft !== null && secondsLeft < 300 ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200" : "bg-mist-100 dark:bg-ink-800"}`}>⏱ {mm} left</span>}
        </div>
        {section && <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">{section.title}{section.instructions ? ` — ${section.instructions}` : ""}</p>}
        <p className="text-sm text-ink-700/75 dark:text-mist-200">Question {index + 1} of {questions.length} · {q.topic} · Autosaved</p>
        <Card><p className="text-lg font-bold">{q.stem}</p><QuestionInput question={q} value={answers[String(index)]} onChange={updateAnswer} /></Card>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</Button>
          {index < questions.length - 1 ? <Button onClick={() => setIndex(index + 1)}>Next</Button> : <Button onClick={submit} disabled={submitting}>{submitting ? "Submitting…" : "Submit examination"}</Button>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {questions.map((qq, i) => (
            <button key={qq.id} onClick={() => setIndex(i)} aria-label={`Question ${i + 1}`} className={`h-9 w-9 rounded-full text-sm font-bold ${i === index ? "bg-brand-600 text-white" : answers[String(i)] !== undefined ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-mist-100 dark:bg-ink-800"}`}>{i + 1}</button>
          ))}
        </div>
        <p className="text-xs text-ink-700/60 dark:text-mist-200">Answers auto-save as you go. The examination submits automatically when time expires.</p>
      </div>
    </AppShell>
  );
}
