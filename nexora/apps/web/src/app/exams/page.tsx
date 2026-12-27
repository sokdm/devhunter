"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui";
import { learningApi } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";

interface Exam { id: string; title: string; category: string; subject: string; opensAt: string; closesAt: string; durationSeconds: number; passMark: number; status: string }

export default function ExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [registered, setRegistered] = useState<Record<string, boolean>>({});
  async function load() {
    setLoading(true); setError("");
    try { setExams(await learningApi.exams()); }
    catch (failure) { setExams([]); setError(describeRequestFailure(failure, "Examinations are unavailable right now.")); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Examinations</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Timed practice exams. Your work saves as you go and submits automatically.</p>
      {error && <p role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"><span>{error}</span><button onClick={() => void load()} className="font-semibold underline">Try again</button></p>}
      {loading ? <div className="mt-6"><Skeleton className="h-40" /></div> : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((e) => (
            <Card key={e.id} className="flex flex-col">
              <div className="flex items-center justify-between"><Badge tone="brand">{e.category}</Badge><Badge tone="neutral">{e.status}</Badge></div>
              <h2 className="mt-3 font-bold">{e.title}</h2>
              <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{e.subject} · {Math.round(e.durationSeconds / 60)} min · Pass {e.passMark}%</p>
              <p className="mt-2 text-xs text-ink-700/60 dark:text-mist-200">Opens {new Date(e.opensAt).toLocaleString()} · Closes {new Date(e.closesAt).toLocaleString()}</p>
              <div className="mt-4 flex gap-2">
                <button onClick={async () => { try { await learningApi.registerExam(e.id); setRegistered((s) => ({ ...s, [e.id]: true })); } catch (error) { setError(describeRequestFailure(error, "Could not register for this examination.")); } }} className="flex-1 rounded-full bg-mist-100 px-4 py-2 text-sm font-semibold dark:bg-ink-800">{registered[e.id] ? "Registered ✓" : "Register"}</button>
                <Link href={`/exams/${e.id}`} className="flex-1 rounded-full bg-brand-600 px-4 py-2 text-center text-sm font-semibold text-white">Open</Link>
              </div>
            </Card>
          ))}
          {!exams.length && <EmptyState title="No examinations scheduled" body="Check back soon for new practice examinations." />}
        </div>
      )}
    </AppShell>
  );
}
