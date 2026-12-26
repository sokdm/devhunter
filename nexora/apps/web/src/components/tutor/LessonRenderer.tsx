"use client";

import { Component, useState, type ErrorInfo, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Bookmark, BookmarkCheck, Check, CheckCheck, Clock, Copy, GraduationCap, ListChecks, Sparkles, X } from "lucide-react";
import type { ClientBlock, ClientLesson, QuizGrade } from "@nexora/shared";
import { tutorApi, type QuizSubmissionResponse } from "@/lib/tutor";
import {
  AccordionBlock,
  BadgeListBlock,
  ComponentListBlock,
  StepperBlock,
  ComparisonBlock,
  DefinitionBlock,
  ExampleBlock,
  FormulaBlock,
  HeadingBlock,
  ImageBlock,
  KeyPointBlock,
  ParagraphBlock,
  StepsBlock,
  SummaryBlock,
  TabsBlock,
  TipBlock,
  WarningBlock,
} from "./blocks";
import { FlashcardsBlock } from "./flashcards";
import { InteractiveDiagram, StructuredDiagram } from "./diagram";
import { QuizBlock } from "./quiz";
import { SimulationBlock } from "./simulation";
import { RichText } from "./rich-text";

const ChartBlock = dynamic(() => import("./chart"), {
  ssr: false,
  loading: () => (
    <div className="h-64 animate-pulse rounded-2xl border border-mist-200 bg-mist-100 dark:border-ink-700 dark:bg-ink-800" aria-label="Loading chart" />
  ),
});

class BlockBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    if (process.env.NODE_ENV !== "production") console.error("Lesson block failed to render", error, info);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function BlockFallback({ block }: { block: ClientBlock }) {
  const text =
    "text" in block && typeof block.text === "string"
      ? block.text
      : "title" in block && typeof block.title === "string"
        ? `${block.title} — this part of the lesson could not be displayed.`
        : "This part of the lesson could not be displayed.";
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
      <p className="flex items-center gap-2 font-semibold"><AlertCircle size={15} aria-hidden /> Display fallback</p>
      <p className="mt-1">{text}</p>
    </div>
  );
}

function Leaf({ block }: { block: ClientBlock }) {
  switch (block.type) {
    case "paragraph":
    case "text":
      return <ParagraphBlock block={block} />;
    case "definition":
      return <DefinitionBlock block={block} />;
    case "key_point":
      return <KeyPointBlock block={block} />;
    case "example":
      return <ExampleBlock block={block} />;
    case "warning":
      return <WarningBlock block={block} />;
    case "tip":
      return <TipBlock block={block} />;
    case "formula":
      return <FormulaBlock block={block} />;
    case "image":
      return <ImageBlock block={block} />;
    case "summary":
      return <SummaryBlock block={block} />;
    default:
      return <BlockFallback block={block} />;
  }
}

export interface LessonViewProps {
  lesson: ClientLesson;
  lessonId?: string;
  onFollowUp?: (prompt: string) => void;
  onQuizGraded?: (grade: QuizGrade) => void;
  onBookmark?: (bookmarked: boolean) => void;
  bookmarked?: boolean;
  quizSubmitOverride?: (answers: Record<string, unknown>) => Promise<QuizSubmissionResponse>;
  showHeader?: boolean;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch { /* clipboard unavailable — nothing to show */ }
      }}
      aria-label="Copy this lesson as text"
      className="inline-flex items-center gap-1.5 rounded-full border border-mist-200 px-2.5 py-1 text-[11px] font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800"
    >
      {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />} {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** Renders a validated lesson document. Unknown or failed blocks degrade safely. */
export function LessonView({ lesson, lessonId, onFollowUp, onQuizGraded, onBookmark, bookmarked, quizSubmitOverride, showHeader = true }: LessonViewProps) {
  const quizBlocks = lesson.blocks.filter((block): block is Extract<ClientBlock, { type: "quiz" }> => block.type === "quiz");
  const hasQuiz = quizBlocks.length > 0;
  const [practiceOpen, setPracticeOpen] = useState(false);
  const quizQuestionCount = quizBlocks.reduce((total, block) => total + block.publicQuiz.questions.length, 0);
  return (
    <article className="space-y-3.5" aria-label={lesson.title}>
      {showHeader && (
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold tracking-tight text-ink-900 dark:text-white">{lesson.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {lesson.subject && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">{lesson.subject}</span>}
              {lesson.level && <span className="rounded-full bg-mist-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-ink-700 dark:bg-ink-800 dark:text-mist-200">{lesson.level}</span>}
              <span className="inline-flex items-center gap-1 text-[11px] text-ink-700/60 dark:text-mist-200/70">
                <Clock size={11} aria-hidden /> {lesson.blocks.length} blocks
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <CopyButton text={lesson.plainText ?? lesson.blocks.map((b) => ("text" in b ? b.text : "")).join("\n\n")} />
          {onBookmark && (
            <button
              type="button"
              onClick={() => onBookmark(!bookmarked)}
              aria-pressed={Boolean(bookmarked)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                bookmarked
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  : "border-mist-200 text-ink-700 hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800"
              }`}
            >
              {bookmarked ? <BookmarkCheck size={12} aria-hidden /> : <Bookmark size={12} aria-hidden />} {bookmarked ? "Saved" : "Save"}
            </button>
          )}
          </div>
        </header>
      )}

      {lesson.intro && <RichText className="text-ink-700 dark:text-mist-200">{lesson.intro}</RichText>}

      {lesson.removedBlocks?.length ? (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
          <Sparkles size={13} className="mt-0.5 shrink-0" aria-hidden />
          Some richer parts of this explanation ({Array.from(new Set(lesson.removedBlocks)).join(", ")}) are not included in your current plan.
        </p>
      ) : null}

      {lesson.blocks.map((block, index) => (
        <BlockBoundary key={`${block.type}-${index}`} fallback={<BlockFallback block={block} />}>
          {block.type === "heading" ? <HeadingBlock block={block} /> : null}
          {block.type === "paragraph" || block.type === "text" ? <ParagraphBlock block={block} /> : null}
          {block.type === "definition" ? <DefinitionBlock block={block} /> : null}
          {block.type === "key_point" ? <KeyPointBlock block={block} /> : null}
          {block.type === "example" ? <ExampleBlock block={block} /> : null}
          {block.type === "warning" ? <WarningBlock block={block} /> : null}
          {block.type === "tip" ? <TipBlock block={block} /> : null}
          {block.type === "formula" ? <FormulaBlock block={block} /> : null}
          {block.type === "summary" ? <SummaryBlock block={block} /> : null}
          {block.type === "comparison" ? <ComparisonBlock block={block} /> : null}
          {block.type === "image" ? <ImageBlock block={block} /> : null}
          {block.type === "steps" ? <StepsBlock block={block} interaction={{ index }} /> : null}
          {block.type === "accordion" ? <AccordionBlock block={block} interaction={{ index }} /> : null}
          {block.type === "tabs" ? <TabsBlock block={block} renderLeaf={(leaf) => <Leaf block={leaf} />} /> : null}
          {block.type === "diagram" ? <StructuredDiagram block={block} interaction={{ index }} /> : null}
          {block.type === "interactive_diagram" ? <InteractiveDiagram block={block} interaction={{ index }} /> : null}
          {block.type === "chart" ? <ChartBlock block={block} /> : null}
          {block.type === "simulation" ? <SimulationBlock block={block} /> : null}
          {block.type === "badge_list" ? <BadgeListBlock block={block} /> : null}
          {block.type === "component_list" ? <ComponentListBlock block={block} /> : null}
          {block.type === "stepper" ? <StepperBlock block={block} interaction={{ index }} /> : null}
          {block.type === "flashcards" ? <FlashcardsBlock block={block} /> : null}
          {block.type === "quiz" ? (
            <button
              type="button"
              onClick={() => setPracticeOpen(true)}
              className="flex w-full items-center gap-3 rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-4 text-left transition hover:border-brand-300 hover:shadow-sm dark:border-brand-900/60 dark:from-brand-950/30 dark:to-ink-900"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white"><ListChecks size={18} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink-900 dark:text-white">{block.publicQuiz.title ?? "Practice"}</span>
                <span className="block text-xs text-ink-700/70 dark:text-mist-200">
                  {block.publicQuiz.questions.length} question{block.publicQuiz.questions.length === 1 ? "" : "s"} · opens in the practice panel
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white">Practice</span>
            </button>
          ) : null}
        </BlockBoundary>
      ))}

      {(lesson.followUps.length > 0 || (hasQuiz === false && onFollowUp)) && (
        <div className="rounded-2xl border border-mist-200 bg-mist-50/60 p-3.5 dark:border-ink-700 dark:bg-ink-900/60">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">
            <GraduationCap size={13} aria-hidden /> Continue learning
          </p>
          <div className="flex flex-wrap gap-1.5">
            {lesson.followUps.map((followUp) => (
              <button
                key={followUp}
                type="button"
                onClick={() => onFollowUp?.(followUp)}
                className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 dark:border-brand-800 dark:bg-ink-900 dark:text-brand-200 dark:hover:bg-brand-950/40"
              >
                {followUp}
              </button>
            ))}
            {!hasQuiz && onFollowUp && (
              <button
                type="button"
                onClick={() => onFollowUp("Test my knowledge with a quiz on this lesson")}
                className="rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-500"
              >
                Test my knowledge
              </button>
            )}
          </div>
        </div>
      )}

      {practiceOpen && quizBlocks.length > 0 && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-950/60 sm:items-stretch sm:justify-end" role="dialog" aria-modal="true" aria-label="Practice panel">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close practice" onClick={() => setPracticeOpen(false)} />
          <section className="relative flex h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-mist-50 shadow-2xl dark:bg-ink-950 sm:h-full sm:max-w-md sm:rounded-none">
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-mist-200 bg-white px-4 py-3 dark:border-ink-700 dark:bg-ink-900">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-ink-900 dark:text-white"><CheckCheck size={15} className="text-brand-600" aria-hidden /> Practice</p>
                <p className="text-[11px] text-ink-700/60 dark:text-mist-200">{quizQuestionCount} question{quizQuestionCount === 1 ? "" : "s"} · answers are marked by the tutor</p>
              </div>
              <button type="button" onClick={() => setPracticeOpen(false)} aria-label="Close practice panel" className="rounded-full p-1.5 text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"><X size={18} /></button>
            </header>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
              {quizBlocks.map((block, index) => (
                <QuizBlock
                  key={`practice-${index}`}
                  block={block}
                  lessonId={lessonId}
                  onSubmit={quizSubmitOverride ?? (lessonId ? (answers) => tutorApi.submitQuiz(lessonId, { quizTitle: block.publicQuiz.title, answers }) : undefined)}
                  onGraded={onQuizGraded}
                />
              ))}
            </div>
          </section>
        </div>
      )}
    </article>
  );
}

export default LessonView;
