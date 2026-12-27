"use client";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminQuizApi, type BankQuestion, type BankStats, type QuizAnalytics } from "@/lib/api";

/**
 * Quiz bank monitoring.
 *
 * Admins never write or upload questions: students' requests generate them, the
 * platform validates and verifies them, and this screen watches quality —
 * approve, flag or reject what the verifier was unsure about, and pre-fill the
 * bank for a topic students keep asking for.
 */

const STATUS_TABS = ["all", "draft", "flagged", "published", "rejected"] as const;

export default function AdminQuizBankPage() {
  const [stats, setStats] = useState<BankStats | null>(null);
  const [analytics, setAnalytics] = useState<QuizAnalytics | null>(null);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [status, setStatus] = useState<(typeof STATUS_TABS)[number]>("draft");
  const [query, setQuery] = useState("");
  const [total, setTotal] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [expand, setExpand] = useState({ subject: "", topic: "", classLevel: "", difficulty: "medium", count: 10 });
  const [expanding, setExpanding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nextStats, nextAnalytics, page] = await Promise.all([
        adminQuizApi.stats(),
        adminQuizApi.analytics().catch(() => null),
        adminQuizApi.questions({ status, q: query }).catch(() => null),
      ]);
      setStats(nextStats);
      setAnalytics(nextAnalytics);
      setQuestions(page?.data ?? []);
      setTotal(page?.meta.total ?? 0);
      setError("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The quiz bank could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [status, query]);

  useEffect(() => { void load(); }, [load]);

  async function decide(id: string, action: "approve" | "flag" | "reject") {
    try {
      await adminQuizApi.moderate(id, action);
      setMessage(`Question ${action === "approve" ? "approved and published" : action === "flag" ? "flagged for review" : "rejected"}.`);
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That action failed.");
    }
  }

  async function runExpand(event: React.FormEvent) {
    event.preventDefault();
    setExpanding(true);
    setError("");
    try {
      const result = await adminQuizApi.expand({ ...expand, classLevel: expand.classLevel || undefined });
      setMessage(`Bank expanded for ${expand.subject} · ${expand.topic}: ${result.generated} new question(s), ${result.reused} already existed.`);
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The bank could not be expanded.");
    } finally {
      setExpanding(false);
    }
  }

  const cards = stats
    ? [
        { label: "Generated questions", value: stats.totals.generated },
        { label: "Published & servable", value: stats.totals.published },
        { label: "Awaiting review", value: stats.totals.drafts },
        { label: "Flagged", value: stats.totals.flagged },
        { label: "Last 24 hours", value: stats.totals.generatedLast24h },
        { label: "Served accuracy", value: `${stats.calibration.accuracy}%` },
      ]
    : [];

  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Quiz bank</h1>
      <p className="mt-1 text-sm text-white/70">
        Quizzes are generated automatically when students ask for them. Review what the verifier was unsure about, watch the bank grow, and pre-fill topics students keep requesting — no manual authoring.
      </p>

      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">
          <span>{error}</span>
          <button onClick={() => void load()} className="font-semibold underline">Try again</button>
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {(loading && !stats ? Array.from({ length: 6 }) : cards).map((card, index) => (
          <div key={index} className="rounded-2xl border border-white/10 p-4">
            {loading && !stats ? (
              <div className="h-10 animate-pulse rounded bg-white/10" />
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-white/50">{(card as { label: string }).label}</p>
                <p className="mt-1 text-2xl font-extrabold text-white">{(card as { value: string | number }).value}</p>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 p-4">
          <h2 className="font-bold text-white">Bank by subject</h2>
          {!stats?.subjects.length ? (
            <p className="mt-2 text-sm text-white/60">No generated questions yet — they appear as students build quizzes.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm text-white/80">
              {stats.subjects.slice(0, 10).map((row) => (
                <li key={row.subject} className="flex items-center justify-between gap-2">
                  <span className="truncate">{row.subject}</span>
                  <span className="whitespace-nowrap text-xs text-white/60">{row.published} live · {row.draft} review · {row.flagged} flagged</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-white/10 p-4">
          <h2 className="font-bold text-white">Quiz analytics</h2>
          {!analytics ? (
            <p className="mt-2 text-sm text-white/60">Analytics are unavailable right now.</p>
          ) : (
            <>
              <p className="mt-2 text-sm text-white/80">{analytics.totals.attempts} attempts · {analytics.totals.attemptsLast7d} in the last 7 days · average {analytics.totals.averagePercentage}%</p>
              <p className="mt-1 text-sm text-white/80">Daily challenge today: {analytics.totals.dailyParticipantsToday} finished of {analytics.totals.dailyStartedToday} started.</p>
              <div className="mt-3 grid gap-2 text-xs text-white/70 sm:grid-cols-2">
                <div>
                  <p className="font-bold uppercase tracking-wide text-white/50">Strongest topics</p>
                  <ul className="mt-1 space-y-0.5">{analytics.strongestTopics.slice(0, 5).map((row) => <li key={`${row.subject}-${row.topic}`}>{row.topic} · {row.accuracy}%</li>)}</ul>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wide text-white/50">Weakest topics</p>
                  <ul className="mt-1 space-y-0.5">{analytics.weakestTopics.slice(0, 5).map((row) => <li key={`${row.subject}-${row.topic}`}>{row.topic} · {row.accuracy}%</li>)}</ul>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <form onSubmit={runExpand} className="mt-6 grid gap-3 rounded-2xl border border-white/10 p-4 md:grid-cols-6">
        <h2 className="font-bold text-white md:col-span-6">Expand the bank for a topic</h2>
        <input required value={expand.subject} onChange={(event) => setExpand({ ...expand, subject: event.target.value })} placeholder="Subject" className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
        <input required value={expand.topic} onChange={(event) => setExpand({ ...expand, topic: event.target.value })} placeholder="Topic" className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
        <input value={expand.classLevel} onChange={(event) => setExpand({ ...expand, classLevel: event.target.value })} placeholder="Class (optional)" className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
        <select value={expand.difficulty} onChange={(event) => setExpand({ ...expand, difficulty: event.target.value })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white">
          <option value="easy">easy</option>
          <option value="medium">medium</option>
          <option value="hard">hard</option>
        </select>
        <input type="number" min={3} max={30} value={expand.count} onChange={(event) => setExpand({ ...expand, count: Number(event.target.value) })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
        <button disabled={expanding} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {expanding ? "Generating…" : "Expand bank"}
        </button>
      </form>

      <div className="mt-6 rounded-2xl border border-white/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-white">Quality queue ({total})</h2>
          <div className="flex flex-wrap gap-2">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search stem, subject, topic" className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-white" />
            <div className="flex flex-wrap gap-1">
              {STATUS_TABS.map((tab) => (
                <button key={tab} onClick={() => setStatus(tab)} className={`rounded-full px-3 py-1 text-xs font-semibold ${status === tab ? "bg-brand-600 text-white" : "border border-white/15 text-white/70"}`}>{tab}</button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2"><div className="h-16 animate-pulse rounded bg-white/10" /><div className="h-16 animate-pulse rounded bg-white/10" /></div>
        ) : questions.length === 0 ? (
          <p className="mt-3 text-sm text-white/60">Nothing in this queue. Approved questions are served to students immediately.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {questions.map((question) => (
              <li key={question.id} className="rounded-xl border border-white/10 p-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                  <span className="rounded-full bg-white/10 px-2 py-0.5">{question.status}</span>
                  <span>{question.subject} · {question.topic}</span>
                  {question.classLevel && <span>· {question.classLevel}</span>}
                  <span>· {question.difficulty} · {question.type}</span>
                  {question.quality && <span>· quality {question.quality.score}% ({question.quality.verifiedBy ?? "unverified"})</span>}
                  <span>· served {question.served}x</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-white">{question.stem}</p>
                <ul className="mt-1 space-y-0.5 text-xs text-white/75">
                  {question.options.map((option) => {
                    const answers = Array.isArray(question.correctAnswer) ? question.correctAnswer : [question.correctAnswer];
                    const correct = answers.some((answer) => String(answer) === option);
                    return <li key={option} className={correct ? "font-bold text-emerald-300" : ""}>{correct ? "✓ " : "· "}{option}</li>;
                  })}
                </ul>
                {question.explanation && <p className="mt-1 text-xs text-white/60">Why: {question.explanation}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={() => void decide(question.id, "approve")} className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">Approve</button>
                  <button onClick={() => void decide(question.id, "flag")} className="rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white">Flag</button>
                  <button onClick={() => void decide(question.id, "reject")} className="rounded-full bg-red-700 px-3 py-1 text-xs font-semibold text-white">Reject</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 p-4">
        <h2 className="font-bold text-white">Recent generation runs</h2>
        {!stats?.generations.length ? (
          <p className="mt-2 text-sm text-white/60">No generation has run in the last 24 hours.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-xs text-white/75">
            {stats.generations.slice(0, 12).map((run) => (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-1">
                <span>{run.subject} · {run.topic} · {run.difficulty}</span>
                <span className="text-white/50">{run.generated} written / {run.requested} asked · {run.rejected} rejected · {Math.round(run.durationMs / 1000)}s · {run.source}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminShell>
  );
}
