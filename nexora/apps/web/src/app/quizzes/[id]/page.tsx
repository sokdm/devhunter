"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Skeleton } from "@/components/ui";
import { QuestionInput } from "@/components/QuestionPlayer";
import { learningApi, type SafeQuestion } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";
import { Check, Flame, Lock, SkipForward, Sparkles, Timer, X } from "lucide-react";

const QUESTION_SECONDS = 25;

/**
 * Trivia-style player: one question at a time, a short per-question clock, a
 * streak counter and instant lock-in. Marking stays on the server — the timer
 * only decides when an answer is locked, never what it is worth.
 */
export default function TriviaPlayerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [questions, setQuestions] = useState<SafeQuestion[]>([]);
  const [attemptId, setAttemptId] = useState("");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  // Per-question pace: the quiz's own budget when it is timed, otherwise the
  // classic 25-second trivia beat.
  const [questionSeconds, setQuestionSeconds] = useState(QUESTION_SECONDS);
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_SECONDS);
  const [quizSecondsLeft, setQuizSecondsLeft] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [locked, setLocked] = useState<Record<number, boolean>>({});
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitted = useRef(false);

  useEffect(() => {
    learningApi.startQuiz(id).then((r) => {
      setQuestions(r.questions); setAttemptId(r.attemptId);
      if (r.timeLimitSeconds > 0) {
        setQuizSecondsLeft(Math.max(0, Math.floor((new Date(r.deadline ?? Date.now()).getTime() - Date.now()) / 1000)));
        setQuestionSeconds(Math.max(10, Math.round(r.timeLimitSeconds / Math.max(1, r.questions.length))));
      }
    }).catch((error) => setError(describeRequestFailure(error, "This quiz could not be loaded."))).finally(() => setLoaded(true));
  }, [id]);

  const persist = useCallback((next: Record<string, unknown>) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { if (attemptId) learningApi.saveQuizAnswers(attemptId, next).catch(() => {}); }, 500);
  }, [attemptId]);

  const submit = useCallback(async (finalAnswers: Record<string, unknown>) => {
    if (!attemptId || submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    try {
      await learningApi.saveQuizAnswers(attemptId, finalAnswers).catch(() => {});
      const result = await learningApi.submitQuiz(attemptId);
      router.push(`/quizzes/results/${result.id}`);
    } catch {
      submitted.current = false;
      setError("Submission failed — your answers are saved. Try again.");
      setSubmitting(false);
    }
  }, [attemptId, router]);

  const advance = useCallback((nextAnswers: Record<string, unknown>, fromIndex: number) => {
    setLocked((l) => ({ ...l, [fromIndex]: true }));
    if (fromIndex >= questions.length - 1) { void submit(nextAnswers); return; }
    window.setTimeout(() => {
      setIndex(fromIndex + 1);
      setSecondsLeft(questionSeconds);
    }, 420);
  }, [questions.length, submit, questionSeconds]);

  // Per-question clock.
  useEffect(() => {
    if (!questions.length || submitting) return;
    if (secondsLeft <= 0) {
      const answered = answers[String(index)] !== undefined;
      if (answered) setStreak((s) => s + 1);
      advance(answers, index);
      return;
    }
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [secondsLeft, questions.length, index, answers, advance, submitting]);

  // Overall clock (only when the quiz itself is timed).
  useEffect(() => {
    if (quizSecondsLeft === null) return;
    if (quizSecondsLeft <= 0) { void submit(answers); return; }
    const t = window.setTimeout(() => setQuizSecondsLeft((s) => (s === null ? null : s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [quizSecondsLeft, answers, submit]);

  function choose(value: unknown) {
    const next = { ...answers, [String(index)]: value };
    setAnswers(next);
    persist(next);
    setStreak((s) => s + 1);
    advance(next, index);
  }

  function lockIn() {
    const value = answers[String(index)];
    if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) return;
    advance(answers, index);
  }

  function skip() {
    advance(answers, index);
  }

  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!loaded) return <AppShell><div className="mx-auto max-w-3xl"><Skeleton className="h-72" /></div></AppShell>;
  if (!questions.length) {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl rounded-2xl border border-mist-200 bg-white p-6 text-center dark:border-ink-700 dark:bg-ink-900">
          <h1 className="text-lg font-extrabold text-ink-900 dark:text-white">This round has no questions yet</h1>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">An administrator needs to publish questions to this round. Pick another round in the meantime.</p>
          <Link href="/quizzes" className="mt-4 inline-flex rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Back to trivia</Link>
        </div>
      </AppShell>
    );
  }

  const q = questions[index];
  const progress = Math.round(((index + (locked[index] ? 1 : 0)) / questions.length) * 100);
  const isChoice = q.type === "multiple_choice" || q.type === "mcq" || q.type === "true_false";
  const timerRatio = questionSeconds ? secondsLeft / questionSeconds : 1;
  const clock = quizSecondsLeft !== null
    ? `${Math.floor(quizSecondsLeft / 60)}:${String(quizSecondsLeft % 60).padStart(2, "0")}`
    : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Sparkles size={22} className="text-brand-500" /> {clock ? "Timed quiz" : "Trivia round"}</h1>
            <p className="text-xs text-ink-700/65 dark:text-mist-200">{q.topic} · {q.difficulty} · {q.marks} mark(s)</p>
          </div>
          <div className="flex items-center gap-2">
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-bold text-accent-700 dark:bg-accent-950/60 dark:text-accent-200"><Flame size={13} /> {streak}</span>
            )}
            {clock && <span className="rounded-full bg-mist-100 px-3 py-1 text-xs font-bold text-ink-800 dark:bg-ink-800 dark:text-mist-100">{clock}</span>}
          </div>
        </div>

        <div className="h-1.5 overflow-hidden rounded-full bg-mist-200 dark:bg-ink-800" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Round progress">
          <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all" style={{ width: `${progress}%` }} />
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-ink-700/60 dark:text-mist-200">
          <span>Question {index + 1} of {questions.length}</span>
          <span className="flex items-center gap-1" aria-live="polite"><Timer size={13} /> {secondsLeft}s left</span>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-mist-200 bg-white p-6 shadow-sm dark:border-ink-700 dark:bg-ink-900">
          <div
            className={`absolute inset-x-0 top-0 h-1 transition-all duration-1000 ${timerRatio < 0.25 ? "bg-red-500" : timerRatio < 0.5 ? "bg-amber-500" : "bg-brand-500"}`}
            style={{ width: `${Math.max(0, Math.min(100, timerRatio * 100))}%` }}
          />
          <p className="text-lg font-bold leading-snug text-ink-900 dark:text-white">{q.stem}</p>
          <div className="mt-4">
            {isChoice ? (
              <ul className="grid gap-2">
                {(q.type === "true_false" ? ["True", "False"] : q.options ?? []).map((option, optionIndex) => {
                  const value = option;
                  const selected = answers[String(index)] === value || (Array.isArray(answers[String(index)]) && (answers[String(index)] as string[]).includes(value));
                  return (
                    <li key={`${optionIndex}-${option}`}>
                      <button
                        type="button"
                        onClick={() => choose(value)}
                        className={`w-full rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                          selected
                            ? "border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-950/60 dark:text-brand-100"
                            : "border-mist-200 bg-mist-50/60 hover:border-brand-300 hover:bg-brand-50/50 dark:border-ink-700 dark:bg-ink-800/60 dark:text-mist-100 dark:hover:border-brand-700"
                        }`}
                      >
                        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-ink-700 ring-1 ring-mist-200 dark:bg-ink-900 dark:text-mist-200 dark:ring-ink-700">{String.fromCharCode(65 + optionIndex)}</span>
                        {option}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <>
                <QuestionInput question={q} value={answers[String(index)]} onChange={(value) => { const next = { ...answers, [String(index)]: value }; setAnswers(next); persist(next); }} />
                <button type="button" onClick={lockIn} className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={answers[String(index)] === undefined}>
                  <Lock size={15} /> Lock in answer
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 text-ink-700/60 dark:text-mist-200">
            {locked[index] ? <><Check size={13} className="text-emerald-600" /> Answer locked</> : <><X size={13} /> Not answered yet</>}
          </span>
          <button type="button" onClick={skip} disabled={submitting} className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-3 py-1.5 font-semibold text-ink-700 hover:bg-mist-100 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
            <SkipForward size={13} /> Skip
          </button>
        </div>

        <p className="text-center text-[11px] text-ink-700/50 dark:text-mist-300">Correct answers are revealed on the results screen. Marking happens on the server.</p>
      </div>
    </AppShell>
  );
}
