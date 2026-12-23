"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card } from "@/components/ui";
import { gamificationApi } from "@/lib/gamification";
import { Clock } from "lucide-react";

export default function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [t, setT] = useState<any>(null);
  const [paper, setPaper] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [result, setResult] = useState<any>(null);
  const startedAt = useState(() => Date.now())[0];

  useEffect(() => { gamificationApi.tournament(id).then(setT).catch((e) => setError(e.message)); }, [id]);

  const loadPaper = async () => {
    try { setPaper(await gamificationApi.tournamentPaper(id)); } catch (e: any) { setError(e.message); }
  };
  const submit = async () => {
    try {
      const r = await gamificationApi.submitTournament(id, answers, Math.round((Date.now() - startedAt) / 1000));
      setResult(r); setPaper(null);
    } catch (e: any) { setError(e.message); }
  };

  if (!t) return <AppShell>{error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p> : <p className="text-sm text-ink-700/70 dark:text-mist-200">Loading…</p>}</AppShell>;

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t.name}</h1>
      <p className="mt-2 flex flex-wrap gap-2 text-sm text-ink-700/75 dark:text-mist-200">
        <Badge tone="neutral">{t.category}</Badge><Badge tone="brand">{t.subject}</Badge><Badge tone="amber">{t.status}</Badge>
        <span>Registration {new Date(t.registrationStartsAt).toLocaleString()} → {new Date(t.registrationEndsAt).toLocaleString()}</span>
        <span><Clock size={13} className="inline" /> {t.timeLimitSeconds}s · pass mark {t.passMark}%</span>
      </p>
      {t.description && <p className="mt-3 max-w-2xl text-sm text-ink-700/80 dark:text-mist-200">{t.description}</p>}
      <p className="mt-3 text-sm text-ink-700/70 dark:text-mist-200">{t.participantCount} / {t.maxParticipants} participants. Eligibility: level {t.eligibility?.minLevel ?? 1}+{t.eligibility?.requiresVerifiedEmail ? " · verified email" : ""}{t.eligibility?.countries?.length ? ` · ${t.eligibility.countries.join(", ")}` : ""}. Answers are marked on the server only.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {result && <Card className="mt-5"><p className="font-bold">Result: {result.percentage}% ({result.correct}/{result.total}) — {result.status}</p><p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">XP was awarded by the server according to your configured rules.</p></Card>}
      {!paper && (
        <div className="mt-5 flex gap-2">
          {["published", "registration"].includes(t.status) && <Button onClick={async () => { try { await gamificationApi.registerTournament(id); } catch (e: any) { setError(e.message); } }}>Register</Button>}
          {["active", "registration"].includes(t.status) && <Button onClick={loadPaper}>Open paper</Button>}
        </div>
      )}
      {paper && (
        <Card className="mt-5">
          <h2 className="font-bold">{paper.tournament.name} — answer sheet</h2>
          {paper.questions.map((q: any, qi: number) => (
            <div key={q.id} className="mt-4 rounded-xl border border-mist-200 p-3 dark:border-ink-700">
              <p className="font-semibold">Q{qi + 1}. {q.stem}</p>
              <div className="mt-2 space-y-1">
                {q.options.map((opt: string) => (
                  <label key={opt} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-mist-50 dark:hover:bg-ink-800">
                    <input type="radio" name={q.id} checked={answers[q.id] === opt} onChange={() => setAnswers((a) => ({ ...a, [q.id]: opt }))} /> {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <Button className="mt-5" onClick={submit}>Submit answers</Button>
        </Card>
      )}
    </AppShell>
  );
}
