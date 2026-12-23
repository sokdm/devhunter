"use client";
import { useState } from "react";
import { CheckCircle2, Image as ImageIcon, PlayCircle, Volume2, XCircle } from "lucide-react";
import type { LessonBlock } from "@/lib/learning";
import { Badge, Card } from "./ui";

function Exercise({ ex }: { ex: NonNullable<LessonBlock["exercise"]> }) {
  const [answer, setAnswer] = useState<string | Record<string, string>>("");
  const [checked, setChecked] = useState(false);
  const [pairState, setPairState] = useState<Record<string, string>>({});
  const isMatching = ex.kind === "matching";
  const current = isMatching ? pairState : (answer as string);
  function grade() {
    setChecked(true);
  }
  function isCorrect() {
    if (isMatching) {
      const expected = (ex.correctAnswer as string[] | undefined) ?? [];
      return expected.length > 0 && expected.every((pair) => {
        const [left, right] = pair.split("::");
        return pairState[left] === right;
      });
    }
    if (ex.kind === "written") return null; // written answers are discussed with the tutor / manually marked
    const accepted = Array.isArray(ex.correctAnswer) ? ex.correctAnswer : [ex.correctAnswer ?? ""];
    return accepted.some((a) => String(current).trim().toLowerCase() === String(a).trim().toLowerCase());
  }
  const correct = checked ? isCorrect() : null;
  return (
    <div className="rounded-xl bg-mist-50 p-4 dark:bg-ink-800">
      <p className="font-semibold">{ex.prompt}</p>
      {ex.kind === "multiple_choice" && (
        <div className="mt-3 space-y-2">
          {(ex.options ?? []).map((opt) => (
            <label key={opt} className="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" name={`ex-${ex.prompt}`} checked={answer === opt} onChange={() => setAnswer(opt)} className="accent-brand-600" /> {opt}</label>
          ))}
        </div>
      )}
      {ex.kind === "true_false" && (
        <div className="mt-3 flex gap-4 text-sm">
          {["True", "False"].map((v) => <label key={v} className="flex cursor-pointer items-center gap-2"><input type="radio" checked={answer === v} onChange={() => setAnswer(v)} className="accent-brand-600" /> {v}</label>)}
        </div>
      )}
      {(ex.kind === "fill_blank" || ex.kind === "written") && (
        <input value={answer as string} onChange={(e) => setAnswer(e.target.value)} className="mt-3 w-full rounded-xl border border-mist-200 bg-white px-3 py-2.5 text-sm dark:border-ink-700 dark:bg-ink-900" placeholder={ex.kind === "written" ? "Write your answer…" : "Your answer…"} />
      )}
      {isMatching && (
        <div className="mt-3 space-y-2">
          {(ex.pairs ?? []).map((pair) => (
            <div key={pair.left} className="flex items-center gap-3 text-sm">
              <span className="w-16 font-semibold">{pair.left}</span>
              <select value={pairState[pair.left] ?? ""} onChange={(e) => setPairState({ ...pairState, [pair.left]: e.target.value })} className="flex-1 rounded-lg border border-mist-200 bg-white px-2 py-2 dark:border-ink-700 dark:bg-ink-900" aria-label={`Match ${pair.left}`}>
                <option value="">Choose…</option>
                {(ex.pairs ?? []).map((p) => <option key={p.right} value={p.right}>{p.right}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
      {ex.kind === "step_by_step" && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-700 dark:text-mist-200">
          {ex.steps?.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={grade} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Check answer</button>
        {correct === true && <span className="flex items-center gap-1 text-sm font-semibold text-emerald-600"><CheckCircle2 size={17} /> Correct</span>}
        {correct === false && <span className="flex items-center gap-1 text-sm font-semibold text-red-600"><XCircle size={17} /> Not yet — try again</span>}
        {correct === null && <span className="text-sm text-ink-700/75 dark:text-mist-200">Written answers are reviewed with the AI tutor — explain your thinking out loud.</span>}
        {checked && ex.explanation && <p className="w-full text-sm text-ink-700/85 dark:text-mist-200"><strong>Why:</strong> {ex.explanation}</p>}
      </div>
    </div>
  );
}

export function LessonBlocks({ blocks }: { blocks: LessonBlock[] }) {
  if (!blocks.length) return <p className="text-sm text-ink-700/75 dark:text-mist-200">This lesson has no structured content yet. Its objectives are listed above.</p>;
  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        if (block.type === "text") return <Card key={i}><p className="leading-relaxed">{block.text}</p></Card>;
        if (block.type === "image") return (
          <Card key={i}>
            {block.url ? <img src={block.url} alt={block.caption ?? ""} className="max-h-72 w-full rounded-xl object-cover" /> : <ImageIcon className="text-mist-300" size={40} />}
            {block.caption && <p className="mt-2 text-sm text-ink-700/75 dark:text-mist-200">{block.caption}</p>}
          </Card>
        );
        if (block.type === "video") return (
          <Card key={i}>
            {block.url ? <video controls className="w-full rounded-xl" src={block.url} /> : <p className="flex items-center gap-2 text-sm"><PlayCircle /> Video coming soon — the lesson text above covers the same ideas.</p>}
            {block.caption && <p className="mt-2 text-sm text-ink-700/75 dark:text-mist-200">{block.caption}</p>}
          </Card>
        );
        if (block.type === "audio") return (
          <Card key={i}>
            {block.url ? <audio controls className="w-full" src={block.url} /> : <p className="flex items-center gap-2 text-sm"><Volume2 /> Audio coming soon.</p>}
          </Card>
        );
        if (block.type === "diagram") return (
          <Card key={i} className="border-dashed">
            <Badge tone="brand">Diagram</Badge>
            <p className="mt-3 whitespace-pre-wrap font-mono text-sm">{block.text}</p>
            {block.caption && <p className="mt-2 text-sm text-ink-700/75 dark:text-mist-200">{block.caption}</p>}
          </Card>
        );
        if (block.type === "exercise" && block.exercise) return <Card key={i}><Exercise ex={block.exercise} /></Card>;
        return null;
      })}
    </div>
  );
}
