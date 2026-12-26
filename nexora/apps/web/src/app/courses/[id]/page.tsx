"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState, ProgressBar, Skeleton } from "@/components/ui";
import { CheckCircle2, Lock, PlayCircle } from "lucide-react";
import { learningApi, type LessonDoc } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";

export default function CoursePathPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{ course: { id: string; title: string; subject: string; description?: string }; lessons: LessonDoc[]; progressPercent: number; nextLesson: { id: string; title: string } | null } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    learningApi.path(id).then(setData).catch((requestError) => setError(describeRequestFailure(requestError, "We could not load this learning path.")));
  }, [id]);
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!data) return <AppShell><Skeleton className="h-64" /></AppShell>;
  return (
    <AppShell>
      <p className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-300">{data.course.subject}</p>
      <h1 className="mt-1 text-3xl font-extrabold">{data.course.title}</h1>
      {data.course.description && <p className="mt-2 text-ink-700/80 dark:text-mist-200">{data.course.description}</p>}
      <div className="mt-5 max-w-xl"><ProgressBar value={data.progressPercent} max={100} label={`${data.progressPercent}% complete`} /></div>
      {data.nextLesson && <p className="mt-4"><Link href={`/lessons/${data.nextLesson.id}`} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white"><PlayCircle size={17} /> Continue: {data.nextLesson.title}</Link></p>}
      <div className="mt-8 space-y-3">
        {data.lessons.length === 0 ? <EmptyState title="No lessons published yet" body="This course is being prepared." /> : data.lessons.map((lesson) => (
          <Card key={lesson.id} className={`flex items-center gap-4 ${lesson.state === "locked" ? "opacity-70" : ""}`}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist-100 font-bold dark:bg-ink-800">{lesson.order}</span>
            <div className="flex-1">
              <p className="font-bold">{lesson.title}</p>
              <p className="text-xs text-ink-700/60 dark:text-mist-200">{lesson.durationMinutes} min · +{lesson.xpReward} XP{lesson.prerequisites.length ? ` · requires ${lesson.prerequisites.length} previous lesson(s)` : ""}</p>
            </div>
            {lesson.state === "completed" ? <span className="flex items-center gap-1 text-sm font-semibold text-emerald-600"><CheckCircle2 size={17} /> Done</span>
              : lesson.state === "locked" ? <span className="flex items-center gap-1 text-sm font-semibold text-ink-700/60 dark:text-mist-200"><Lock size={16} /> Locked</span>
              : <Link href={`/lessons/${lesson.id}`} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Open</Link>}
          </Card>
        ))}
      </div>
      <p className="mt-6 text-xs text-ink-700/60 dark:text-mist-200">Lessons unlock only when their prerequisites are completed — the rule is enforced by the server.</p>
    </AppShell>
  );
}
