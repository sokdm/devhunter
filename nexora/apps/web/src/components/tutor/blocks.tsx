"use client";

import { useId, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  Info,
  Lightbulb,
  ListChecks,
  Sparkles,
  Target,
} from "lucide-react";
import { Formula, RichText } from "./rich-text";
import type { BlockInteraction, ClientBlock, ClientBlockOf } from "./types";

const cardBase = "rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:bg-ink-900 sm:p-5";

const TONES = {
  info: {
    wrap: "border-blue-200 bg-blue-50/70 dark:border-blue-900/60 dark:bg-blue-950/30",
    chip: "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-200",
    icon: "text-blue-600 dark:text-blue-300",
    title: "text-blue-900 dark:text-blue-100",
    Icon: Info,
    label: "Information",
  },
  success: {
    wrap: "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30",
    chip: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-200",
    icon: "text-emerald-600 dark:text-emerald-300",
    title: "text-emerald-900 dark:text-emerald-100",
    Icon: Check,
    label: "Key idea",
  },
  tip: {
    wrap: "border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30",
    chip: "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200",
    icon: "text-amber-600 dark:text-amber-300",
    title: "text-amber-900 dark:text-amber-100",
    Icon: Lightbulb,
    label: "Tip",
  },
  warning: {
    wrap: "border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30",
    chip: "bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200",
    icon: "text-red-600 dark:text-red-300",
    title: "text-red-900 dark:text-red-100",
    Icon: AlertTriangle,
    label: "Watch out",
  },
  advanced: {
    wrap: "border-violet-200 bg-violet-50/70 dark:border-violet-900/60 dark:bg-violet-950/30",
    chip: "bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-200",
    icon: "text-violet-600 dark:text-violet-300",
    title: "text-violet-900 dark:text-violet-100",
    Icon: Sparkles,
    label: "Advanced",
  },
  neutral: {
    wrap: "border-mist-200 bg-mist-50 dark:border-ink-700 dark:bg-ink-900",
    chip: "bg-mist-100 text-ink-700 dark:bg-ink-800 dark:text-mist-200",
    icon: "text-ink-700 dark:text-mist-200",
    title: "text-ink-900 dark:text-white",
    Icon: Info,
    label: "Note",
  },
} as const;

function ToneChip({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  const config = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${config.chip}`}>
      <config.Icon size={12} aria-hidden /> {children}
    </span>
  );
}

export function HeadingBlock({ block }: { block: ClientBlockOf<"heading"> }) {
  const Tag = block.level === 3 ? "h4" : "h3";
  return (
    <Tag className={`${block.level === 3 ? "text-base" : "text-lg"} mt-1 font-bold tracking-tight text-ink-900 dark:text-white`}>
      {block.text}
    </Tag>
  );
}

export function ParagraphBlock({ block }: { block: ClientBlockOf<"paragraph"> | ClientBlockOf<"text"> }) {
  const tone = block.tone ?? "neutral";
  if (tone === "neutral") return <RichText>{block.text}</RichText>;
  const config = TONES[tone];
  return (
    <div className={`${cardBase} ${config.wrap}`}>
      <div className="mb-2"><ToneChip tone={tone}>{config.label}</ToneChip></div>
      <RichText>{block.text}</RichText>
    </div>
  );
}

export function DefinitionBlock({ block }: { block: ClientBlockOf<"definition"> }) {
  return (
    <div className={`${cardBase} border-blue-200/80 bg-gradient-to-br from-blue-50 to-white dark:border-blue-900/60 dark:from-blue-950/40 dark:to-ink-900`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <BookOpenCheck size={16} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700/80 dark:text-blue-300">Definition</p>
          <p className="text-base font-bold text-ink-900 dark:text-white">{block.term}</p>
        </div>
      </div>
      <div className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-800 dark:text-mist-100">
        <RichText>{block.definition}</RichText>
      </div>
      {block.example && (
        <div className="mt-3 rounded-xl bg-white/70 p-3 text-sm dark:bg-ink-950/40">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-ink-700/60 dark:text-mist-200/70">Example</p>
          <RichText>{block.example}</RichText>
        </div>
      )}
    </div>
  );
}

export function KeyPointBlock({ block }: { block: ClientBlockOf<"key_point"> }) {
  return (
    <div className={`${cardBase} border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20`}>
      <div className="mb-2 flex items-center gap-2">
        <Target size={16} className="text-emerald-600 dark:text-emerald-300" aria-hidden />
        <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Key points"}</p>
      </div>
      <ul className="space-y-2">
        {block.points.map((point, index) => (
          <li key={index} className="flex gap-2.5">
            <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">{index + 1}</span>
            <span className="text-[0.9375rem] leading-relaxed text-ink-800 dark:text-mist-100"><RichText>{point}</RichText></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExampleBlock({ block }: { block: ClientBlockOf<"example"> }) {
  return (
    <div className={`${cardBase} border-mist-200 dark:border-ink-700`}>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
          <ListChecks size={15} aria-hidden />
        </span>
        <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Worked example"}</p>
      </div>
      {block.problem && <div className="text-[0.9375rem] text-ink-800 dark:text-mist-100"><RichText>{block.problem}</RichText></div>}
      {block.text && <div className="mt-2"><RichText>{block.text}</RichText></div>}
      {block.steps?.length ? (
        <ol className="mt-3 space-y-2 border-l-2 border-brand-200 pl-4 dark:border-brand-800">
          {block.steps.map((step, index) => (
            <li key={index} className="relative text-[0.9375rem] text-ink-800 dark:text-mist-100">
              <span className="absolute -left-[1.42rem] flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white">{index + 1}</span>
              <RichText>{step}</RichText>
            </li>
          ))}
        </ol>
      ) : null}
      {block.answer && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
          <Check size={16} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden />
          <div className="text-[0.9375rem] text-ink-800 dark:text-mist-100"><RichText>{block.answer}</RichText></div>
        </div>
      )}
    </div>
  );
}

export function WarningBlock({ block }: { block: ClientBlockOf<"warning"> }) {
  return (
    <div className={`${cardBase} ${TONES.warning.wrap}`} role="note">
      <div className="mb-1.5 flex items-center gap-2">
        <AlertTriangle size={16} className={TONES.warning.icon} aria-hidden />
        <p className={`font-semibold ${TONES.warning.title}`}>{block.title ?? "Common mistake"}</p>
      </div>
      <RichText>{block.text}</RichText>
    </div>
  );
}

export function TipBlock({ block }: { block: ClientBlockOf<"tip"> }) {
  return (
    <div className={`${cardBase} ${TONES.tip.wrap}`} role="note">
      <div className="mb-1.5 flex items-center gap-2">
        <Lightbulb size={16} className={TONES.tip.icon} aria-hidden />
        <p className={`font-semibold ${TONES.tip.title}`}>{block.title ?? "Tip"}</p>
      </div>
      <RichText>{block.text}</RichText>
    </div>
  );
}

export function FormulaBlock({ block }: { block: ClientBlockOf<"formula"> }) {
  return (
    <div className={`${cardBase} border-violet-200/70 dark:border-violet-900/50`}>
      <div className="mb-2"><ToneChip tone="advanced">Formula</ToneChip></div>
      <Formula latex={block.latex} />
      {block.description && <div className="mt-2 text-sm"><RichText>{block.description}</RichText></div>}
      {block.variables?.length ? (
        <dl className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
          {block.variables.map((variable) => (
            <div key={variable.symbol} className="flex items-baseline gap-2 rounded-lg bg-mist-50 px-2.5 py-1.5 dark:bg-ink-800">
              <dt className="shrink-0"><Formula latex={variable.symbol} display={false} className="!border-0 !bg-transparent !p-0 !ring-0" /></dt>
              <dd className="text-ink-700 dark:text-mist-200">{variable.meaning}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {block.steps?.length ? (
        <ol className="mt-3 space-y-2">
          {block.steps.map((step, index) => (
            <li key={index} className="rounded-xl bg-mist-50 p-2.5 dark:bg-ink-800">
              <Formula latex={step.latex} className="!border-0 !bg-transparent !p-0 !ring-0" />
              {step.note && <p className="mt-1 text-xs text-ink-700 dark:text-mist-200">{step.note}</p>}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

export function SummaryBlock({ block }: { block: ClientBlockOf<"summary"> }) {
  return (
    <div className={`${cardBase} border-brand-200 bg-brand-50/60 dark:border-brand-900/60 dark:bg-brand-950/30`}>
      <div className="mb-2 flex items-center gap-2">
        <Sparkles size={16} className="text-brand-600 dark:text-brand-300" aria-hidden />
        <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Summary"}</p>
      </div>
      <ul className="space-y-1.5">
        {block.points.map((point, index) => (
          <li key={index} className="flex gap-2 text-[0.9375rem] text-ink-800 dark:text-mist-100">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />
            <RichText>{point}</RichText>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ComparisonBlock({ block }: { block: ClientBlockOf<"comparison"> }) {
  return (
    <div className={cardBase}>
      {block.title && <p className="mb-3 font-semibold text-ink-900 dark:text-white">{block.title}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-1/4 border-b border-mist-200 px-2.5 py-2 text-left text-xs font-bold uppercase tracking-wider text-ink-700/70 dark:border-ink-700 dark:text-mist-200/80" />
              {block.columns.map((column) => (
                <th key={column} scope="col" className="border-b border-mist-200 px-2.5 py-2 text-left font-semibold text-ink-900 dark:border-ink-700 dark:text-white">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.label} className="align-top">
                <th scope="row" className="border-b border-mist-100 px-2.5 py-2 text-left font-semibold text-ink-900 dark:border-ink-800 dark:text-white">
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <td key={index} className="border-b border-mist-100 px-2.5 py-2 text-ink-700 dark:border-ink-800 dark:text-mist-200">
                    <RichText>{value}</RichText>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function StepsBlock({ block, interaction }: { block: ClientBlockOf<"steps">; interaction?: BlockInteraction }) {
  const [active, setActive] = useState(0);
  const total = block.steps.length;
  const step = block.steps[active];
  const progress = Math.round(((active + 1) / total) * 100);
  function go(next: number) {
    const clamped = Math.max(0, Math.min(total - 1, next));
    setActive(clamped);
    if (clamped === total - 1) interaction?.onComplete?.(interaction.index ?? -1);
  }
  return (
    <div className={cardBase}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-ink-900 dark:text-white">{block.title ?? "Step by step"}</p>
        <span className="text-xs font-semibold text-ink-700/70 dark:text-mist-200">Step {active + 1} of {total}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist-100 dark:bg-ink-800" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Step progress">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-3 rounded-xl bg-mist-50 p-3.5 dark:bg-ink-800" aria-live="polite">
        <p className="text-sm font-bold text-ink-900 dark:text-white">{step.title}</p>
        {step.body && <div className="mt-1 text-[0.9375rem]"><RichText>{step.body}</RichText></div>}
        {step.formula && <div className="mt-2"><Formula latex={step.formula} /></div>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => go(active - 1)} disabled={active === 0}
          className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-3 py-1.5 text-sm font-semibold text-ink-700 transition hover:bg-mist-50 disabled:opacity-40 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
          <ChevronLeft size={15} aria-hidden /> Back
        </button>
        <div className="flex gap-1" aria-hidden>
          {block.steps.map((_, index) => (
            <button key={index} type="button" tabIndex={-1} onClick={() => go(index)}
              className={`h-1.5 rounded-full transition-all ${index === active ? "w-5 bg-brand-600" : "w-1.5 bg-mist-300 dark:bg-ink-700"}`} />
          ))}
        </div>
        <button type="button" onClick={() => go(active + 1)} disabled={active === total - 1}
          className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-40">
          Next <ArrowRight size={15} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function AccordionBlock({ block, interaction }: { block: ClientBlockOf<"accordion">; interaction?: BlockInteraction }) {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();
  return (
    <div className={cardBase}>
      {block.title && <p className="mb-2 font-semibold text-ink-900 dark:text-white">{block.title}</p>}
      <div className="divide-y divide-mist-100 dark:divide-ink-800">
        {block.items.map((item, index) => {
          const expanded = open === index;
          return (
            <div key={index} className="py-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(expanded ? null : index);
                  if (!expanded) interaction?.onComplete?.(interaction.index ?? -1);
                }}
                aria-expanded={expanded}
                aria-controls={`${baseId}-panel-${index}`}
                id={`${baseId}-button-${index}`}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2.5 text-left text-sm font-semibold text-ink-900 transition hover:text-brand-700 dark:text-white dark:hover:text-brand-300"
              >
                <span className="flex items-center gap-2"><CircleHelp size={15} className="shrink-0 text-brand-500" aria-hidden />{item.title}</span>
                <ChevronDown size={16} className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {expanded && (
                <div id={`${baseId}-panel-${index}`} role="region" aria-labelledby={`${baseId}-button-${index}`} className="px-1 pb-3 pl-7">
                  <RichText>{item.body}</RichText>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TabsBlock({ block, renderLeaf }: { block: ClientBlockOf<"tabs">; renderLeaf: (block: ClientBlock) => React.ReactNode }) {
  const [active, setActive] = useState(0);
  const baseId = useId();
  const tab = block.tabs[active] ?? block.tabs[0];
  return (
    <div className={cardBase}>
      <div role="tablist" aria-label="Explanations" className="flex flex-wrap gap-1 rounded-xl bg-mist-100 p-1 dark:bg-ink-800">
        {block.tabs.map((entry, index) => (
          <button
            key={entry.label}
            role="tab"
            type="button"
            id={`${baseId}-tab-${index}`}
            aria-selected={active === index}
            aria-controls={`${baseId}-panel`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") setActive((index + 1) % block.tabs.length);
              if (event.key === "ArrowLeft") setActive((index - 1 + block.tabs.length) % block.tabs.length);
            }}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition ${active === index ? "bg-white text-ink-900 shadow-sm dark:bg-ink-950 dark:text-white" : "text-ink-700 hover:text-ink-900 dark:text-mist-200 dark:hover:text-white"}`}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${active}`} className="mt-3 space-y-3">
        {tab.blocks.map((leaf, index) => (
          <div key={index}>{renderLeaf(leaf)}</div>
        ))}
      </div>
    </div>
  );
}

export function ImageBlock({ block }: { block: ClientBlockOf<"image"> }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const hasUrl = Boolean(block.url) && !failed;
  return (
    <figure className={cardBase}>
      {hasUrl ? (
        <div className="relative overflow-hidden rounded-xl bg-mist-100 dark:bg-ink-800">
          {!loaded && <div className="absolute inset-0 animate-pulse bg-mist-100 dark:bg-ink-800" aria-hidden />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.url}
            alt={block.alt}
            loading="lazy"
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`max-h-80 w-full object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        </div>
      ) : (
        <IllustrationFallback alt={block.alt} description={block.description} />
      )}
      {block.caption && <figcaption className="mt-2 text-sm text-ink-700 dark:text-mist-200">{block.caption}</figcaption>}
      {block.credit && <p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200/60">{block.credit}</p>}
    </figure>
  );
}

/** Graceful fallback when an illustration cannot be shown — never a broken image. */
function IllustrationFallback({ alt, description }: { alt: string; description?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-mist-300 bg-mist-50 p-4 dark:border-ink-700 dark:bg-ink-800/60">
      <svg viewBox="0 0 320 120" role="img" aria-label={alt} className="mx-auto h-24 w-full max-w-sm text-brand-500">
        <defs>
          <linearGradient id="illustration-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="318" height="118" rx="14" fill="url(#illustration-gradient)" stroke="currentColor" strokeOpacity="0.25" strokeDasharray="4 4" />
        <circle cx="70" cy="60" r="26" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="70" cy="60" r="5" fill="currentColor" />
        <path d="M96 60h44" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
        <rect x="140" y="38" width="120" height="44" rx="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M152 60h96M152 72h60" stroke="currentColor" strokeWidth="2" strokeOpacity="0.5" strokeLinecap="round" />
        <circle cx="70" cy="24" r="3" fill="currentColor" />
        <circle cx="70" cy="96" r="3" fill="currentColor" />
      </svg>
      <p className="mt-2 text-center text-xs font-semibold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">Illustration</p>
      <p className="mt-1 text-center text-sm text-ink-800 dark:text-mist-100">{alt}</p>
      {description && <p className="mt-1 text-center text-xs text-ink-700/70 dark:text-mist-200/80">{description}</p>}
    </div>
  );
}

/* ---------------------------------------- classification / parts blocks */

const BADGE_TONES: Record<string, { chip: string; dot: string }> = {
  info: { chip: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200", dot: "bg-blue-500" },
  success: { chip: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200", dot: "bg-emerald-500" },
  warning: { chip: "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200", dot: "bg-red-500" },
  tip: { chip: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200", dot: "bg-amber-500" },
  advanced: { chip: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-200", dot: "bg-violet-500" },
  neutral: { chip: "border-mist-200 bg-mist-50 text-ink-800 dark:border-ink-700 dark:bg-ink-800 dark:text-mist-200", dot: "bg-slate-400" },
};

const CYCLING_TONES = ["info", "success", "warning", "tip", "advanced", "neutral"] as const;

/** Colour-coded label strip — the STRIDE-style row. */
export function BadgeListBlock({ block }: { block: ClientBlockOf<"badge_list"> }) {
  return (
    <div className={cardBase}>
      {block.title && <p className="font-semibold text-ink-900 dark:text-white">{block.title}</p>}
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {block.badges.map((badge, index) => {
          const tone = BADGE_TONES[badge.tone ?? CYCLING_TONES[index % CYCLING_TONES.length]] ?? BADGE_TONES.neutral;
          return (
            <li key={`${badge.label}-${index}`} className={`flex items-start gap-2 rounded-xl border px-3 py-2 ${tone.chip}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-sm font-bold"><BadgeCheck size={13} aria-hidden /> {badge.label}</span>
                {badge.detail && <span className="mt-0.5 block text-xs opacity-90">{badge.detail}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {block.caption && <p className="mt-3 text-xs text-ink-700/70 dark:text-mist-200/70">{block.caption}</p>}
    </div>
  );
}

/** Numbered, colour-coded parts list. */
export function ComponentListBlock({ block }: { block: ClientBlockOf<"component_list"> }) {
  return (
    <div className={cardBase}>
      {block.title && <p className="font-semibold text-ink-900 dark:text-white">{block.title}</p>}
      <ol className="mt-3 space-y-2">
        {block.items.map((item, index) => {
          const tone = BADGE_TONES[item.tone ?? CYCLING_TONES[index % CYCLING_TONES.length]] ?? BADGE_TONES.neutral;
          return (
            <li key={`${item.name}-${index}`} className="flex items-start gap-3 rounded-xl border border-mist-100 bg-mist-50/60 px-3 py-2 dark:border-ink-800 dark:bg-ink-800/60">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-extrabold ${tone.chip}`} aria-hidden>{index + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink-900 dark:text-white">{item.name}</span>
                {item.detail && <span className="mt-0.5 block text-xs text-ink-700/80 dark:text-mist-200/80">{item.detail}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {block.caption && <p className="mt-3 text-xs text-ink-700/70 dark:text-mist-200/70">{block.caption}</p>}
    </div>
  );
}

/** One-at-a-time interactive stepper (2-5 steps). */
export function StepperBlock({ block, interaction }: { block: ClientBlockOf<"stepper">; interaction?: BlockInteraction }) {
  const [active, setActive] = useState(0);
  const total = block.steps.length;
  const step = block.steps[active];
  const progress = Math.round(((active + 1) / total) * 100);
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(total - 1, next));
    setActive(clamped);
    if (clamped === total - 1) interaction?.onComplete?.(interaction.index ?? -1);
  };
  return (
    <div className={cardBase}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-ink-900 dark:text-white">{block.title}</p>
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">
          Step {active + 1} / {total}
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-1" role="tablist" aria-label={`${block.title} steps`}>
        {block.steps.map((entry, index) => (
          <button
            key={entry.title}
            role="tab"
            aria-selected={index === active}
            onClick={() => go(index)}
            className={`flex-1 truncate rounded-full px-2 py-1.5 text-[11px] font-semibold transition ${
              index === active
                ? "bg-brand-600 text-white"
                : index < active
                  ? "bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-200"
                  : "bg-mist-100 text-ink-700/70 dark:bg-ink-800 dark:text-mist-200/70"
            }`}
          >
            {index + 1}. {entry.title}
          </button>
        ))}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist-100 dark:bg-ink-800" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-3 rounded-xl bg-mist-50 p-3.5 dark:bg-ink-800" aria-live="polite">
        <p className="text-sm font-bold text-ink-900 dark:text-white">{step.title}</p>
        <div className="mt-1 text-[0.9375rem]"><RichText>{step.detail}</RichText></div>
      </div>
      <div className="mt-3 flex justify-between gap-2">
        <button type="button" onClick={() => go(active - 1)} disabled={active === 0}
          className="inline-flex items-center gap-1 rounded-full border border-mist-200 px-3 py-1.5 text-sm font-semibold text-ink-700 transition hover:bg-mist-50 disabled:opacity-40 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
          <ChevronLeft size={15} aria-hidden /> Back
        </button>
        <button type="button" onClick={() => go(active + 1)} disabled={active === total - 1}
          className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-40">
          Next <ArrowRight size={15} aria-hidden />
        </button>
      </div>
      {block.caption && <p className="mt-3 text-xs text-ink-700/70 dark:text-mist-200/70">{block.caption}</p>}
    </div>
  );
}
