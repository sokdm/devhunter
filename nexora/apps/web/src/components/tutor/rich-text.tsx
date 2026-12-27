"use client";

import katex from "katex";
import { useMemo, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/**
 * Safe rich text for tutor content.
 *
 * - react-markdown without `rehype-raw`: raw HTML in model output is escaped,
 *   never injected, so `<script>`/`onerror` payloads render as text.
 * - KaTeX is rendered with `trust: false`, so \href, \url and \includegraphics
 *   cannot be used to smuggle links or remote assets into a lesson.
 */

export function Math({ latex, display = false }: { latex: string; display?: boolean }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
        strict: "ignore",
        trust: false,
        maxExpand: 1200,
        macros: { "\\R": "\\mathbb{R}" },
      });
    } catch {
      return "";
    }
  }, [latex, display]);
  if (!html) {
    return <code className="rounded bg-mist-100 px-1.5 py-0.5 text-[0.9em] dark:bg-ink-800">{latex}</code>;
  }
  return (
    <span
      className={display ? "block overflow-x-auto py-1 text-center" : "inline-block max-w-full overflow-x-auto align-middle"}
      // KaTeX output is generated locally from a validated LaTeX string with trust disabled.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

const proseClasses =
  "text-[13px] leading-relaxed text-ink-800 dark:text-mist-100 sm:text-sm [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0";

export function RichText({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`${proseClasses} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, trust: false, strict: "ignore" }]]}
        components={{
          a: ({ href, children: linkChildren }) => {
            const safe = typeof href === "string" && /^https?:\/\//i.test(href);
            if (!safe) return <span>{linkChildren}</span>;
            return (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-brand-600 underline decoration-brand-300 underline-offset-2 hover:text-brand-700 dark:text-brand-300">
                {linkChildren}
              </a>
            );
          },
          code: ({ className: codeClass, children: codeChildren, ...props }) => {
            const isBlock = Boolean(codeClass?.includes("language-")) || String(codeChildren).includes("\n");
            if (isBlock) {
              return (
                <code className="block whitespace-pre-wrap break-words font-mono text-[0.82rem] leading-relaxed text-mist-100" {...props}>
                  {codeChildren}
                </code>
              );
            }
            return (
              <code className="rounded bg-mist-100 px-1.5 py-0.5 font-mono text-[0.85em] text-ink-900 dark:bg-ink-800 dark:text-mist-100" {...props}>
                {codeChildren}
              </code>
            );
          },
          pre: ({ children: preChildren }) => (
            <pre className="my-3 overflow-x-auto rounded-xl border border-ink-700/40 bg-ink-950 p-3.5 text-mist-100">{preChildren}</pre>
          ),
          ul: ({ children: listChildren }) => <ul className="my-2 list-disc space-y-1 pl-5 marker:text-brand-500">{listChildren}</ul>,
          ol: ({ children: listChildren }) => <ol className="my-2 list-decimal space-y-1 pl-5 marker:font-semibold marker:text-brand-500">{listChildren}</ol>,
          li: ({ children: itemChildren }) => <li className="pl-0.5">{itemChildren}</li>,
          strong: ({ children: strongChildren }) => <strong className="font-semibold text-ink-900 dark:text-white">{strongChildren}</strong>,
          em: ({ children: emChildren }) => <em className="italic">{emChildren}</em>,
          blockquote: ({ children: quoteChildren }) => (
            <blockquote className="my-3 border-l-2 border-brand-300 pl-3 italic text-ink-700 dark:border-brand-700 dark:text-mist-200">{quoteChildren}</blockquote>
          ),
          table: ({ children: tableChildren }) => (
            <div className="my-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm">{tableChildren}</table>
            </div>
          ),
          th: ({ children: headChildren }) => (
            <th className="border-b border-mist-200 px-2.5 py-1.5 text-left font-semibold dark:border-ink-700">{headChildren}</th>
          ),
          td: ({ children: cellChildren }) => <td className="border-b border-mist-100 px-2.5 py-1.5 align-top dark:border-ink-800">{cellChildren}</td>,
          hr: () => <hr className="my-4 border-mist-200 dark:border-ink-700" />,
          h1: ({ children: headingChildren }) => <p className="mt-3 mb-1 text-lg font-bold text-ink-900 dark:text-white">{headingChildren}</p>,
          h2: ({ children: headingChildren }) => <p className="mt-3 mb-1 text-base font-bold text-ink-900 dark:text-white">{headingChildren}</p>,
          h3: ({ children: headingChildren }) => <p className="mt-3 mb-1 text-[0.95rem] font-semibold text-ink-900 dark:text-white">{headingChildren}</p>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export function Formula({ latex, display = true, className = "" }: { latex: string; display?: boolean; className?: string }) {
  return (
    <div className={`overflow-x-auto rounded-xl bg-white/70 px-3 py-2.5 ring-1 ring-inset ring-mist-200 dark:bg-ink-950/60 dark:ring-ink-700 ${className}`}>
      <Math latex={latex} display={display} />
    </div>
  );
}

export function InlineLabel({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-bold uppercase tracking-wider text-ink-700/60 dark:text-mist-200/70">{children}</span>;
}
