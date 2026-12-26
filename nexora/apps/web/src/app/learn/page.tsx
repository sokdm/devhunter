"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { learningApi } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";

interface Course { id: string; title: string; subject: string; category?: string; level: string; xpReward: number; lessonCount: number; description?: string }

export default function LearnPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [subject, setSubject] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [enrolled, setEnrolled] = useState<Record<string, boolean>>({});

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await learningApi.courses(subject ? `&subject=${encodeURIComponent(subject)}` : "");
      const list = (res as unknown as { data?: Course[] }).data ?? [];
      setCourses(list);
      if (!list.length) setError("No published courses yet. An administrator can add them from the admin console.");
    } catch (loadError) {
      setCourses([]);
      setError(describeRequestFailure(loadError, "The course catalogue could not be loaded."));
    }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [subject]);
  const subjects = [...new Set(courses.map((c) => c.subject))];

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Learning centre</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Structured courses by subject and category. Enroll, follow the path, and continue where you stopped.</p>
      {error && (
        <p role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <span className="flex-1">{error}</span>
          <button onClick={() => void load()} className="rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white">Retry</button>
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => setSubject("")} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!subject ? "bg-brand-600 text-white" : "bg-mist-100 dark:bg-ink-800"}`}>All subjects</button>
        {subjects.map((s) => <button key={s} onClick={() => setSubject(s)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${subject === s ? "bg-brand-600 text-white" : "bg-mist-100 dark:bg-ink-800"}`}>{s}</button>)}
      </div>
      {loading ? <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Skeleton className="h-44" /><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
        : courses.length === 0 ? <div className="mt-6"><EmptyState title="No courses in this subject yet" body="Try another subject, or check back soon." /></div>
        : <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{courses.map((c) => (
          <Card key={c.id} className="flex flex-col">
            <div className="flex items-center justify-between"><Badge tone="brand">{c.subject}</Badge><Badge tone="neutral">{c.category ?? "academic"}</Badge></div>
            <h2 className="mt-3 font-bold">{c.title}</h2>
            {c.description && <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{c.description}</p>}
            <p className="mt-4 text-xs font-semibold text-ink-700/60 dark:text-mist-200">{c.lessonCount} lessons · {c.level.replace("_", " ")} · +{c.xpReward} XP</p>
            <div className="mt-4 flex gap-2">
              <Link href={`/courses/${c.id}`} className="flex-1 rounded-full bg-brand-600 px-4 py-2 text-center text-sm font-semibold text-white">View path</Link>
              <button
                onClick={async () => {
                  try {
                    setError("");
                    await learningApi.enroll(c.id);
                    setEnrolled((state) => ({ ...state, [c.id]: true }));
                  } catch (enrollError) {
                    setError(describeRequestFailure(enrollError, `Could not enroll in ${c.title}.`));
                  }
                }}
                className="rounded-full bg-mist-100 px-4 py-2 text-sm font-semibold dark:bg-ink-800"
              >
                {enrolled[c.id] ? "Enrolled ✓" : "Enroll"}
              </button>
            </div>
          </Card>
        ))}</div>}
    </AppShell>
  );
}
