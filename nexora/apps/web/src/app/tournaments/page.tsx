"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { gamificationApi } from "@/lib/gamification";
import { describeRequestFailure } from "@/lib/api";
import { Swords } from "lucide-react";

export default function TournamentsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    gamificationApi.tournaments().then(setItems).catch((error) => setError(describeRequestFailure(error, "Tournaments could not be loaded.")));
    gamificationApi.myEntries().then(setEntries).catch(() => {});
  }, []);

  const register = async (id: string) => {
    try { await gamificationApi.registerTournament(id); setEntries((s) => [...s, { tournament: { _id: id } }]); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Swords size={24} /> Tournaments</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Daily, weekly, monthly and subject tournaments. Register, sit the paper when it goes live, and results are scored and verified on the server.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {entries.length > 0 && (
        <Card className="mt-5">
          <h2 className="font-bold">Your entries</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {entries.map((e: any) => <li key={e._id}>{e.tournament?.name ?? "Tournament"} — {e.status}{e.percentage ? ` · ${e.percentage}%` : ""}{e.rank ? ` · rank #${e.rank}` : ""}</li>)}
          </ul>
        </Card>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.length === 0 ? <EmptyState title="No tournaments yet" body="Administrators publish tournaments here — check back soon." /> : items.map((t) => (
          <Card key={t._id}>
            <p className="flex items-center gap-2 font-bold">{t.name} <Badge tone="neutral">{t.category}</Badge></p>
            <p className="mt-1 line-clamp-2 text-sm text-ink-700/70 dark:text-mist-200">{t.description}</p>
            <p className="mt-2 text-xs text-ink-700/60 dark:text-mist-200">{t.subject} · starts {new Date(t.startsAt).toLocaleString()} · {t.participantCount ?? ""} entries · status: {t.status}</p>
            <div className="mt-4 flex gap-2">
              <Button href={`/tournaments/${t._id}`}>View</Button>
              {["published", "registration"].includes(t.status) && <Button variant="secondary" onClick={() => register(t._id)}>Register</Button>}
            </div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
