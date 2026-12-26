"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Layers, RotateCcw, Shuffle } from "lucide-react";
import { RichText } from "./rich-text";
import type { ClientBlockOf } from "./types";

export function FlashcardsBlock({ block }: { block: ClientBlockOf<"flashcards"> }) {
  const [order, setOrder] = useState<number[]>(() => block.cards.map((_, index) => index));
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState<Set<number>>(new Set());

  const cardIndex = order[position] ?? 0;
  const card = block.cards[cardIndex];
  const progress = Math.round((reviewed.size / block.cards.length) * 100);

  function move(delta: number) {
    setFlipped(false);
    setPosition((current) => (current + delta + order.length) % order.length);
  }

  function reveal() {
    setFlipped((current) => !current);
    if (!flipped) setReviewed((current) => new Set(current).add(cardIndex));
  }

  function shuffle() {
    setOrder((current) => {
      const next = [...current];
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(((Math.random() * 1000) % (i + 1)));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    setPosition(0);
    setFlipped(false);
  }

  function reset() {
    setOrder(block.cards.map((_, index) => index));
    setPosition(0);
    setFlipped(false);
    setReviewed(new Set());
  }

  if (!card) return null;

  return (
    <section className="rounded-2xl border border-mist-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:border-ink-700 dark:bg-ink-900 sm:p-5" aria-label={block.title ?? "Flashcards"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-200"><Layers size={15} aria-hidden /></span>
          <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Flashcards"}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={shuffle} className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-2.5 py-1 text-[11px] font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
            <Shuffle size={11} aria-hidden /> Shuffle
          </button>
          <button type="button" onClick={reset} aria-label="Reset flashcards" className="rounded-full border border-mist-200 p-1.5 text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
            <RotateCcw size={12} aria-hidden />
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-ink-700/70 dark:text-mist-200">
        Card {position + 1} of {order.length} · {reviewed.size} reviewed
      </p>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-mist-100 dark:bg-ink-800" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Flashcards reviewed">
        <div className="h-full rounded-full bg-amber-400 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="mt-3 [perspective:1200px]">
        <button
          type="button"
          onClick={reveal}
          aria-label={flipped ? `Answer: ${card.back}. Click to hide.` : `Question: ${card.front}. Click to reveal the answer.`}
          className={`min-h-[9rem] w-full rounded-2xl border p-4 text-left transition-transform duration-300 [transform-style:preserve-3d] ${
            flipped
              ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30"
              : "border-brand-200 bg-gradient-to-br from-brand-50 to-white dark:border-brand-900/60 dark:from-brand-950/40 dark:to-ink-900"
          }`}
        >
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-ink-700/60 dark:text-mist-200/70">
            {flipped ? "Answer" : "Question"} — tap to {flipped ? "hide" : "reveal"}
          </span>
          <span aria-live="polite" className="block text-[0.9375rem] leading-relaxed text-ink-900 dark:text-white">
            <RichText>{flipped ? card.back : card.front}</RichText>
          </span>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => move(-1)} className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
          <ChevronLeft size={13} aria-hidden /> Previous
        </button>
        <button type="button" onClick={() => { reveal(); }} className="rounded-full bg-mist-100 px-3 py-1.5 text-xs font-semibold text-ink-900 transition hover:bg-mist-200 dark:bg-ink-800 dark:text-white dark:hover:bg-ink-700">
          {flipped ? "Hide answer" : "Reveal answer"}
        </button>
        <button type="button" onClick={() => move(1)} className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-3 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
          Next <ChevronRight size={13} aria-hidden />
        </button>
      </div>
    </section>
  );
}
