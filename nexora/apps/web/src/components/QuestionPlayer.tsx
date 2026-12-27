"use client";
import type { SafeQuestion } from "@/lib/learning";

export function QuestionInput({ question, value, onChange }: { question: SafeQuestion; value: unknown; onChange: (v: unknown) => void }) {
  if (question.type === "multiple_choice" || question.type === "true_false") {
    const options = question.type === "true_false" ? ["True", "False"] : question.options;
    return (
      <div className="mt-3 space-y-2">
        {options.map((opt) => (
          <label key={opt} className="flex cursor-pointer items-center gap-2 rounded-xl border border-mist-200 px-3 py-2.5 text-sm hover:border-brand-400 dark:border-ink-700">
            <input type="radio" checked={value === opt} onChange={() => onChange(opt)} className="accent-brand-600" /> {opt}
          </label>
        ))}
      </div>
    );
  }
  if (question.type === "multi_select") {
    const chosen = Array.isArray(value) ? (value as string[]) : [];
    return (
      <div className="mt-3 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-700/60 dark:text-mist-200">Select every correct answer</p>
        {question.options.map((opt) => {
          const checked = chosen.includes(opt);
          return (
            <label key={opt} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm hover:border-brand-400 dark:border-ink-700 ${checked ? "border-brand-500 bg-brand-50 dark:bg-brand-950/40" : "border-mist-200"}`}>
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onChange(checked ? chosen.filter((item) => item !== opt) : [...chosen, opt])}
                className="accent-brand-600"
              />
              {opt}
            </label>
          );
        })}
      </div>
    );
  }
  if (question.type === "fill_blank") {
    return <input value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className="mt-3 w-full rounded-xl border border-mist-200 bg-white px-3 py-2.5 text-sm dark:border-ink-700 dark:bg-ink-900" placeholder="Your answer…" aria-label="Fill in the blank" />;
  }
  if (question.type === "written") {
    return <textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} rows={5} className="mt-3 w-full rounded-xl border border-mist-200 bg-white px-3 py-2.5 text-sm dark:border-ink-700 dark:bg-ink-900" placeholder="Write your answer — this is marked by a teacher." aria-label="Written answer" />;
  }
  if (question.type === "matching") {
    const pairs = value as Record<string, string> | undefined;
    const rights = question.matchRights ?? [];
    return (
      <div className="mt-3 space-y-2">
        {(question.options ?? []).map((o) => {
          const left = o;
          return (
            <div key={left} className="flex items-center gap-3 text-sm">
              <span className="w-24 font-semibold">{left}</span>
              <select value={pairs?.[left] ?? ""} onChange={(e) => onChange({ ...(pairs ?? {}), [left]: e.target.value })} className="flex-1 rounded-lg border border-mist-200 bg-white px-2 py-2 dark:border-ink-700 dark:bg-ink-900" aria-label={`Match ${left}`}>
                <option value="">Choose…</option>
                {rights.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
}
