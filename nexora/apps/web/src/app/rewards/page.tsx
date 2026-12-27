"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout";
import { Badge, Card, EmptyState } from "@/components/ui";
import { gamificationApi } from "@/lib/gamification";
import { describeRequestFailure } from "@/lib/api";
import { Gift } from "lucide-react";
import { DailyTasks } from "@/components/DailyTasks";

const STATUS_TONE: Record<string, "amber" | "green" | "red" | "neutral" | "brand"> = {
  pending_verification: "amber", approved: "green", fulfilled: "green", rejected: "red", cancelled: "neutral",
};

export default function RewardsPage() {
  const [rewards, setRewards] = useState<any[]>([]);
  const [prizes, setPrizes] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    gamificationApi.myRewards().then(setRewards).catch((error) => setError(describeRequestFailure(error, "Rewards could not be loaded.")));
    gamificationApi.prizes().then(setPrizes).catch(() => {});
  }, []);

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Gift size={24} /> Rewards &amp; prizes</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Rewards are created by the server when you place in a competition. An administrator verifies and approves each one — nothing is promised until it is approved.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <DailyTasks className="mt-5" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-bold">Your rewards</h2>
          {rewards.length === 0 ? <EmptyState title="No rewards yet" body="Place in a weekly competition or tournament to earn rewards here." /> : (
            <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
              {rewards.map((r) => (
                <li key={r._id} className="py-3">
                  <p className="flex items-center gap-2 font-semibold">{r.prize?.name ?? `${r.sourceType} reward`}{r.placement && <Badge tone="amber">#{r.placement}</Badge>}<Badge tone={STATUS_TONE[r.status] ?? "neutral"}>{r.status.replace("_", " ")}</Badge></p>
                  <p className="text-xs text-ink-700/60 dark:text-mist-200">{r.sourceType} · {r.sourceId} · {new Date(r.createdAt).toLocaleDateString()}</p>
                  {r.note && <p className="text-sm">{r.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-bold">Active prizes</h2>
          {prizes.length === 0 ? <EmptyState title="No active prizes" body="Administrators add prizes here before they can be awarded." /> : (
            <ul className="mt-3 space-y-2">
              {prizes.map((p) => (
                <li key={p._id} className="rounded-xl border border-mist-200 p-3 dark:border-ink-700">
                  <p className="font-semibold">{p.name} <Badge tone="neutral">{p.type}</Badge></p>
                  <p className="text-sm text-ink-700/70 dark:text-mist-200">{p.description}</p>
                  <p className="text-xs text-ink-700/60 dark:text-mist-200">{p.valueNote ?? ""} · stock {p.stock}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
