"use client";
import { useEffect, useState } from "react";
import { CLIENT_API_BASE, fetchWithSession } from "@/lib/api-base";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout";
import { Badge, Card, Skeleton } from "@/components/ui";
const API_URL = CLIENT_API_BASE;
export default function ExamResultsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<{ percentage: number; score: number; maxScore: number; passed: boolean; manuallyMarked: boolean; status: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetchWithSession(`${API_URL}/exams/attempts/${attemptId}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Not found");
      setData(j.data);
    }).catch(() => setError("Result not found."));
  }, [attemptId]);
  if (error) return <AppShell><p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p></AppShell>;
  if (!data) return <AppShell><Skeleton className="h-64" /></AppShell>;
  return (
    <AppShell>
      <Card className="mx-auto max-w-2xl text-center">
        <Badge tone={data.passed ? "green" : "amber"}>{data.passed ? "Passed" : "Not yet passed"}</Badge>
        <p className="mt-4 text-5xl font-extrabold">{data.percentage}%</p>
        <p className="mt-2 text-sm text-ink-700/75 dark:text-mist-200">{data.score} of {data.maxScore} marks · {data.status}</p>
        {data.manuallyMarked && <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">Some written answers are awaiting manual marking — your final result may change.</p>}
      </Card>
    </AppShell>
  );
}
