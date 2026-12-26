"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, CheckCheck, CircleHelp, Lightbulb, RotateCcw, Send, Sparkles, X } from "lucide-react";
import type { ClientQuizBlock, QuizGrade } from "@nexora/shared";
import { tutorApi, type QuizSubmissionResponse } from "@/lib/tutor";

interface QuizBlockProps {
  block: ClientQuizBlock;
  lessonId?: string;
  onSubmit?: (answers: Record<string, unknown>) => Promise<QuizSubmissionResponse>;
  onGraded?: (grade: QuizGrade) => void;
}

type AnswerMap = Record<string, unknown>;

const optionBase = "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition";
const optionIdle = "border-mist-200 bg-white hover:border-brand-300 hover:bg-brand-50/40 dark:border-ink-700 dark:bg-ink-900 dark:hover:border-brand-700 dark:hover:bg-brand-950/30";
const optionSelected = "border-brand-500 bg-brand-50 text-ink-900 ring-1 ring-brand-300 dark:border-brand-500 dark:bg-brand-950/40 dark:text-white";

export function QuizBlock({ block, lessonId, onSubmit, onGraded }: QuizBlockProps) {
  const quiz = block.publicQuiz;
  const [answers, setAnswers] = useState<AnswerMap>(() => {
    // Ordering and matching questions need a presentable starting value so a
    // student can submit without touching every control.
    const initial: AnswerMap = {};
    for (const question of block.publicQuiz.questions) {
      if (question.type === "ordering" && question.items) initial[question.id] = [...question.items];
      if (question.type === "matching") initial[question.id] = {};
    }
    return initial;
  });
  const [grade, setGrade] = useState<QuizGrade | null>(null);
  const [result, setResult] = useState<QuizSubmissionResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [hintFor, setHintFor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(1);

  const answeredCount = useMemo(
    () => quiz.questions.filter((question) => {
      const value = answers[question.id];
      if (value === undefined || value === null) return false;
      if (typeof value === "string") return value.trim().length > 0;
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === "object") return Object.values(value as Record<string, unknown>).some((entry) => typeof entry === "string" && entry.length > 0);
      return true; // booleans and indexes (including false / 0) are real answers
    }).length,
    [answers, quiz.questions],
  );
  const progress = Math.round((answeredCount / quiz.questions.length) * 100);
  const submitted = Boolean(grade);

  function setAnswer(id: string, value: unknown) {
    if (submitted) return;
    setAnswers((current) => ({ ...current, [id]: value }));
  }

  function toggleMulti(id: string, index: number) {
    const current = Array.isArray(answers[id]) ? (answers[id] as number[]) : [];
    const next = current.includes(index) ? current.filter((value) => value !== index) : [...current, index].sort((a, b) => a - b);
    setAnswer(id, next);
  }

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      if (!lessonId && !onSubmit) throw new Error("This knowledge check could not be submitted. Reload the lesson and try again.");
      const handler = onSubmit ?? ((payload: AnswerMap) => tutorApi.submitQuiz(lessonId!, { quizTitle: quiz.title, answers: payload }));
      const response = await handler(answers);
      setResult(response);
      setGrade(response.grade);
      onGraded?.(response.grade);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The quiz could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  function retry() {
    setAnswers(() => {
      const initial: AnswerMap = {};
      for (const question of quiz.questions) {
        if (question.type === "ordering" && question.items) initial[question.id] = [...question.items];
        if (question.type === "matching") initial[question.id] = {};
      }
      return initial;
    });
    setGrade(null);
    setResult(null);
    setError("");
    setHintFor(null);
    setAttempt((value) => value + 1);
  }

  const resultFor = (id: string) => grade?.results.find((item) => item.id === id);

  return (
    <section
      className="rounded-2xl border border-brand-200 bg-gradient-to-b from-brand-50/60 to-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-brand-900/60 dark:from-brand-950/30 dark:to-ink-900 sm:p-5"
      aria-label={quiz.title ?? "Knowledge check"}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm"><CheckCheck size={16} aria-hidden /></span>
          <div>
            <p className="font-bold text-ink-900 dark:text-white">{quiz.title ?? "Knowledge check"}</p>
            <p className="text-xs text-ink-700/70 dark:text-mist-200">
              {quiz.questions.length} question{quiz.questions.length === 1 ? "" : "s"} · pass mark {quiz.passingScore}% · attempt {attempt}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-bold text-ink-700 ring-1 ring-mist-200 dark:bg-ink-900 dark:text-mist-200 dark:ring-ink-700">
            {answeredCount}/{quiz.questions.length} answered
          </span>
          <span className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-700 ring-1 ring-brand-200 dark:bg-ink-900 dark:text-brand-200 dark:ring-brand-800">
            {quiz.mode === "practice" ? "Practice" : "Test"}
          </span>
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-ink-700/70 dark:text-mist-200">
          <span>{submitted ? (result ? `Scored ${result.grade.percentage}%` : "Submitted") : `${answeredCount} of ${quiz.questions.length} answered`}</span>
          <span>{progress}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-mist-200 dark:bg-ink-800" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Quiz progress">
          <div className={`h-full rounded-full transition-all duration-300 ${submitted ? "bg-emerald-500" : "bg-gradient-to-r from-brand-500 to-violet-500"}`} style={{ width: `${progress}%` }} />
        </div>
      </div>

      <ol className="mt-4 space-y-4">
        {quiz.questions.map((question, questionIndex) => {
          const outcome = resultFor(question.id);
          const selected = answers[question.id];
          const correct = outcome?.correct;
          return (
            <li key={question.id} className="rounded-xl border border-mist-200 bg-white p-3.5 dark:border-ink-700 dark:bg-ink-900">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-ink-900 dark:text-white">
                  <span className="mr-1.5 text-brand-600 dark:text-brand-300">{questionIndex + 1}.</span>
                  {question.prompt}
                </p>
                {question.hints?.length ? (
                  <button
                    type="button"
                    onClick={() => setHintFor(hintFor === question.id ? null : question.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 px-2 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-50 dark:border-amber-900 dark:text-amber-200 dark:hover:bg-amber-950/40"
                    aria-expanded={hintFor === question.id}
                  >
                    <Lightbulb size={11} aria-hidden /> Hint
                  </button>
                ) : null}
              </div>

              {hintFor === question.id && question.hints?.length ? (
                <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                  {question.hints.join(" · ")}
                </p>
              ) : null}

              <div className="mt-2.5 space-y-2">
                {(question.type === "multiple_choice" || question.type === "true_false") && (question.options ?? ["True", "False"]).map((option, index) => {
                  // True/false answers are submitted as booleans so the server
                  // never has to guess whether index 0 means True or False.
                  const isSelected = question.type === "true_false" ? selected === (index === 0) : Number(selected) === index;
                  const choose = () => (question.type === "true_false" ? setAnswer(question.id, index === 0) : setAnswer(question.id, index));
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={choose}
                      disabled={submitted}
                      aria-pressed={isSelected}
                      className={`${optionBase} ${isSelected ? optionSelected : optionIdle} ${submitted && isSelected ? (correct ? "!border-emerald-500 !bg-emerald-50 dark:!bg-emerald-950/40" : "!border-red-400 !bg-red-50 dark:!bg-red-950/30") : ""}`}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${isSelected ? "border-brand-500 bg-brand-600 text-white" : "border-mist-300 text-ink-700 dark:border-ink-600 dark:text-mist-200"}`}>
                        {String.fromCharCode(65 + index)}
                      </span>
                      <span className="flex-1">{option}</span>
                      {submitted && isSelected && (correct ? <Check size={15} className="text-emerald-600" aria-hidden /> : <X size={15} className="text-red-500" aria-hidden />)}
                    </button>
                  );
                })}

                {question.type === "multiple_select" && (question.options ?? []).map((option, index) => {
                  const list = Array.isArray(selected) ? (selected as number[]) : [];
                  const isSelected = list.includes(index);
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => toggleMulti(question.id, index)}
                      disabled={submitted}
                      aria-pressed={isSelected}
                      className={`${optionBase} ${isSelected ? optionSelected : optionIdle}`}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${isSelected ? "border-brand-500 bg-brand-600 text-white" : "border-mist-300 dark:border-ink-600"}`}>
                        {isSelected ? <Check size={12} aria-hidden /> : null}
                      </span>
                      <span className="flex-1">{option}</span>
                    </button>
                  );
                })}

                {question.type === "fill_blank" && (
                  <input
                    value={typeof selected === "string" ? selected : ""}
                    onChange={(event) => setAnswer(question.id, event.target.value)}
                    disabled={submitted}
                    placeholder="Type your answer…"
                    aria-label={question.prompt}
                    className="w-full rounded-xl border border-mist-200 bg-white px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200 disabled:opacity-70 dark:border-ink-700 dark:bg-ink-950 dark:text-white"
                  />
                )}

                {question.type === "matching" && (
                  <div className="space-y-2">
                    {(question.left ?? []).map((left) => {
                      const mapping = (selected && typeof selected === "object" ? (selected as Record<string, string>) : {}) ?? {};
                      return (
                        <div key={left} className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                          <span className="shrink-0 rounded-lg bg-mist-100 px-2.5 py-1.5 text-xs font-semibold text-ink-900 dark:bg-ink-800 dark:text-white sm:w-2/5">{left}</span>
                          <select
                            value={mapping[left] ?? ""}
                            disabled={submitted}
                            onChange={(event) => setAnswer(question.id, { ...mapping, [left]: event.target.value })}
                            aria-label={`Match ${left}`}
                            className="flex-1 rounded-lg border border-mist-200 bg-white px-2.5 py-1.5 text-sm dark:border-ink-700 dark:bg-ink-950 dark:text-white"
                          >
                            <option value="">Choose…</option>
                            {(question.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}

                {question.type === "ordering" && (
                  <ol className="space-y-2">
                    {(Array.isArray(selected) ? (selected as string[]) : (question.items ?? [])).map((item, index, list) => (
                      <li key={`${item}-${index}`} className="flex items-center gap-2 rounded-lg border border-mist-200 bg-white px-2.5 py-1.5 dark:border-ink-700 dark:bg-ink-950">
                        <span className="text-xs font-bold text-brand-600 dark:text-brand-300">{index + 1}</span>
                        <span className="flex-1 text-sm text-ink-900 dark:text-white">{item}</span>
                        <button
                          type="button"
                          disabled={submitted || index === 0}
                          onClick={() => {
                            const next = [...list];
                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                            setAnswer(question.id, next);
                          }}
                          aria-label={`Move ${item} up`}
                          className="rounded-md p-1 text-ink-700 hover:bg-mist-100 disabled:opacity-30 dark:text-mist-200 dark:hover:bg-ink-800"
                        ><ArrowUp size={14} aria-hidden /></button>
                        <button
                          type="button"
                          disabled={submitted || index === list.length - 1}
                          onClick={() => {
                            const next = [...list];
                            [next[index + 1], next[index]] = [next[index], next[index + 1]];
                            setAnswer(question.id, next);
                          }}
                          aria-label={`Move ${item} down`}
                          className="rounded-md p-1 text-ink-700 hover:bg-mist-100 disabled:opacity-30 dark:text-mist-200 dark:hover:bg-ink-800"
                        ><ArrowDown size={14} aria-hidden /></button>
                      </li>
                    ))}
                  </ol>
                )}

                {question.type === "short_answer" && (
                  <textarea
                    value={typeof selected === "string" ? selected : ""}
                    onChange={(event) => setAnswer(question.id, event.target.value)}
                    disabled={submitted}
                    rows={2}
                    placeholder="Write a short answer…"
                    aria-label={question.prompt}
                    className="w-full rounded-xl border border-mist-200 bg-white px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-200 disabled:opacity-70 dark:border-ink-700 dark:bg-ink-950 dark:text-white"
                  />
                )}
              </div>

              {submitted && outcome && (
                <div className={`mt-2.5 rounded-lg px-2.5 py-2 text-xs ${outcome.correct === true ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100" : outcome.correct === false ? "bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100" : "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"}`}>
                  <p className="font-semibold">
                    {outcome.correct === true ? "Correct" : outcome.correct === false ? "Not quite" : "Model answer"}
                  </p>
                  {outcome.correct !== true && outcome.correctAnswer && <p className="mt-1"><span className="font-semibold">Answer: </span>{outcome.correctAnswer}</p>}
                  {outcome.explanation && <p className="mt-1 opacity-90">{outcome.explanation}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800 dark:bg-red-950/50 dark:text-red-200">{error}</p>}

      {grade ? (
        <div className="mt-4 rounded-xl bg-white p-3.5 ring-1 ring-mist-200 dark:bg-ink-950/60 dark:ring-ink-700" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full ${grade.passed ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-200"}`}>
                {grade.passed ? <Sparkles size={17} aria-hidden /> : <CircleHelp size={17} aria-hidden />}
              </span>
              <div>
                <p className="text-sm font-bold text-ink-900 dark:text-white">
                  {grade.passed ? "Knowledge check passed" : "Keep going"} · {grade.percentage}%
                </p>
                <p className="text-xs text-ink-700/70 dark:text-mist-200">
                  {grade.correctCount} of {grade.total} correct{result?.xpAwarded ? ` · +${result.xpAwarded} XP` : ""}
                  {grade.pendingManual ? ` · ${grade.pendingManual} for your tutor to review` : ""}
                </p>
              </div>
            </div>
            <button type="button" onClick={retry} className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-500">
              <RotateCcw size={12} aria-hidden /> Try again
            </button>
          </div>
          <div className="mt-2 flex gap-1" aria-hidden>
            {grade.results.map((item) => (
              <span key={item.id} className={`h-1.5 flex-1 rounded-full ${item.correct === true ? "bg-emerald-500" : item.correct === false ? "bg-red-400" : "bg-amber-400"}`} />
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-700/70 dark:text-mist-200">
            {answeredCount < quiz.questions.length ? `${quiz.questions.length - answeredCount} unanswered — you can still submit.` : "All questions answered."}
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-60"
          >
            <Send size={14} aria-hidden /> {submitting ? "Marking…" : "Check my answers"}
          </button>
        </div>
      )}
    </section>
  );
}
