"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, Skeleton } from "@/components/ui";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { LessonBlocks } from "@/components/LessonBlocks";
import { learningApi, type LessonDoc } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const startedAt = useRef(Date.now());
  const [lesson, setLesson] = useState<LessonDoc | null>(null);
  const [error, setError] = useState("");
  const [bookmarked, setBookmarked] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    startedAt.current = Date.now();
    learningApi.lesson(id).then((l) => { setLesson(l); setBookmarked(Boolean(l.bookmarked)); }).catch(() => setError("Lesson not found."));
    learningApi.startLesson(id).catch(() => {});
  }, [id]);

  async function complete() {
    setSaving(true);
    try {
      await learningApi.completeLesson(id, Math.round((Date.now() - startedAt.current) / 1000));
      router.push("/learn");
    } catch (error) { setError(describeRequestFailure(error, "Lesson completion could not be saved.")); } finally { setSaving(false); }
  }
  async function toggleBookmark() {
    try { await learningApi.bookmark(id, !bookmarked); setBookmarked((v) => !v); } catch (error) { setError(describeRequestFailure(error, "The bookmark could not be saved.")); }
  }
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!lesson) return <AppShell><Skeleton className="h-64" /></AppShell>;
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-300">Lesson {lesson.order}</p>
            <h1 className="mt-1 text-3xl font-extrabold">{lesson.title}</h1>
            <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">{lesson.durationMinutes} min · +{lesson.xpReward} XP</p>
          </div>
          <button onClick={toggleBookmark} className="flex items-center gap-2 rounded-full bg-mist-100 px-4 py-2 text-sm font-semibold dark:bg-ink-800" aria-pressed={bookmarked}>
            {bookmarked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />} {bookmarked ? "Bookmarked" : "Bookmark"}
          </button>
        </div>
        {lesson.objectives.length > 0 && (
          <Card><h2 className="font-bold">Learning objectives</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{lesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul></Card>
        )}
        <LessonBlocks blocks={lesson.blocks} />
        <div className="flex flex-wrap gap-3">
          <Button onClick={complete} disabled={saving}>{saving ? "Saving…" : "Mark lesson complete"}</Button>
          <Button href="/tutor" variant="secondary">Ask the AI tutor about this</Button>
        </div>
        <p className="text-xs text-ink-700/60 dark:text-mist-200">Completion and XP are recorded by the server. Exercises above give instant practice feedback; quizzes are graded by the quiz engine.</p>
      </div>
    </AppShell>
  );
}
