"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminLearningApi } from "@/lib/api";

export default function AdminQuizzesPage() {
  const [queue, setQueue] = useState<{ id: string; type: string; subject: string; topic: string; difficulty: string; stem: string; options: string[]; correctAnswer: string | string[]; explanation?: string }[]>([]);
  const [quizzes, setQuizzes] = useState<{ id: string; title: string; subject: string; status: string; type: string }[]>([]);
  const [message, setMessage] = useState("");
  const [round, setRound] = useState({ title: "", subject: "Mathematics", topic: "", type: "timed", timeLimitSeconds: 300, passMark: 50, questionCount: 10, selection: "random" });
  const [creating, setCreating] = useState(false);
  async function createRound(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await adminLearningApi.createQuiz({ ...round, status: "published" });
      await adminLearningApi.publishQuiz(created.id);
      setMessage(`Trivia round “${created.title}” published — it is playable now.`);
      setRound((r) => ({ ...r, title: "", topic: "" }));
      load().catch(() => setMessage("Failed to load quiz data. Sign in as admin."));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The round could not be created.");
    } finally { setCreating(false); }
  }
  async function load() {
    try { setQueue((await adminLearningApi.reviewQueue()) ?? []); setQuizzes((await adminLearningApi.quizzes()).data ?? []); } catch { setMessage("Failed to load quiz data. Sign in as admin."); }
  }
  useEffect(() => { load().catch(() => setMessage("Failed to load quiz data. Sign in as admin.")); }, []);
  async function decide(id: string, decision: "publish" | "reject") {
    await adminLearningApi.reviewQuestion(id, decision);
    setMessage(`Question ${decision === "publish" ? "published" : "rejected"}.`);
    load().catch(() => setMessage("Failed to load quiz data. Sign in as admin."));
  }
  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Quizzes &amp; questions</h1>
      <p className="mt-1 text-sm text-white/70">AI-generated questions stay as drafts until a reviewer approves them here. Nothing AI-generated becomes official material without review.</p>
      {message && <p className="mt-4 rounded-xl bg-amber-950 px-4 py-3 text-sm text-amber-200">{message}</p>}
      <form onSubmit={createRound} className="mt-6 grid gap-3 rounded-2xl border border-white/10 p-5 md:grid-cols-3">
        <h2 className="font-bold text-white md:col-span-3">Create a trivia round</h2>
        <input required minLength={3} placeholder="Round title" value={round.title} onChange={(e) => setRound({ ...round, title: e.target.value })} className="rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        <input required placeholder="Subject" value={round.subject} onChange={(e) => setRound({ ...round, subject: e.target.value })} className="rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        <input placeholder="Topic (optional)" value={round.topic} onChange={(e) => setRound({ ...round, topic: e.target.value })} className="rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        <select value={round.type} onChange={(e) => setRound({ ...round, type: e.target.value })} className="rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white">
          <option value="timed">Timed trivia</option><option value="practice">Practice</option><option value="exam_prep">Exam prep</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-white/70">Questions
          <input type="number" min={1} max={100} value={round.questionCount} onChange={(e) => setRound({ ...round, questionCount: Number(e.target.value) })} className="w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="flex items-center gap-2 text-xs text-white/70">Whole round (sec)
          <input type="number" min={0} max={14400} value={round.timeLimitSeconds} onChange={(e) => setRound({ ...round, timeLimitSeconds: Number(e.target.value) })} className="w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <button disabled={creating} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 md:col-span-3 md:justify-self-start">{creating ? "Publishing…" : "Publish trivia round"}</button>
        <p className="text-xs text-white/50 md:col-span-3">Questions are drawn from the published bank (random selection). Approve drafts below to make them playable.</p>
      </form>
      <h2 className="mt-8 text-lg font-bold">Review queue ({queue.length})</h2>
      <div className="mt-3 space-y-3">
        {queue.map((q) => (
          <div key={q.id} className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-sm text-white/60">{q.subject} · {q.topic} · {q.type} · {q.difficulty}</p>
            <p className="mt-2 font-semibold">{q.stem}</p>
            {q.options?.length > 0 && <p className="mt-2 text-sm text-white/70">Options: {q.options.join(" · ")}</p>}
            <p className="mt-1 text-sm">Answer: {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(", ") : q.correctAnswer}</p>
            {q.explanation && <p className="mt-1 text-sm text-white/60">Explanation: {q.explanation}</p>}
            <div className="mt-4 flex gap-2">
              <button onClick={() => decide(q.id, "publish")} className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold">Approve &amp; publish</button>
              <button onClick={() => decide(q.id, "reject")} className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold">Reject</button>
            </div>
          </div>
        ))}
        {!queue.length && <p className="text-white/60">No drafts awaiting review.</p>}
      </div>
      <h2 className="mt-10 text-lg font-bold">Published quizzes</h2>
      <div className="mt-3 space-y-2">
        {quizzes.map((q) => <p key={q.id} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm"><span className="font-semibold">{q.title}</span> — {q.subject} · {q.type} · {q.status}</p>)}
      </div>
    </AdminShell>
  );
}
