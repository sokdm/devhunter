"use client";
import { useEffect, useState } from "react";
import { CLIENT_API_BASE, fetchWithSession } from "@/lib/api-base";
import { AppShell } from "@/components/layout";
import { Button, Card, EmptyState } from "@/components/ui";
import { learningApi } from "@/lib/learning";
import { describeRequestFailure } from "@/lib/api";
const API_URL = CLIENT_API_BASE;

interface Notif { id: string; type: string; title: string; body: string; read: boolean; createdAt: string }
const PREFS: { key: string; label: string }[] = [
  { key: "dailyGoals", label: "Daily goals" }, { key: "incompleteLessons", label: "Incomplete lessons" }, { key: "newCourses", label: "New courses" },
  { key: "examSchedules", label: "Examination schedules" }, { key: "examResults", label: "Examination results" }, { key: "revision", label: "Recommended revision" }, { key: "aiUpdates", label: "AI tutor updates" },
  { key: "friendRequests", label: "Friend requests and acceptances" }, { key: "groupActivity", label: "Group invitations and membership changes" },
  { key: "repliesAndReactions", label: "Mentions, replies and reactions" }, { key: "announcements", label: "Moderator announcements and community updates" },
];

export default function NotificationsPage() {
  const [items, setItems] = useState<Notif[]>([]);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  useEffect(() => {
    learningApi.notifications().then(setItems).catch((error) => setError(describeRequestFailure(error, "Notifications could not be loaded.")));
    fetchWithSession(`${API_URL}/notifications/preferences`).then((r) => r.json()).then((j) => setPrefs(j.data ?? {})).catch(() => {});
  }, []);
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Notifications</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Daily goals, revision reminders, examination schedules and results. Web push arrives with the push-notification release.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {items.length === 0 ? <EmptyState title="All caught up" body="Notifications will appear here as you learn." /> : (
            <ul className="divide-y divide-mist-100 dark:divide-ink-800">
              {items.map((n) => (
                <li key={n.id} className={`flex items-start gap-3 py-3 ${n.read ? "opacity-70" : ""}`}>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? "bg-mist-200 dark:bg-ink-700" : "bg-brand-500"}`} />
                  <div className="flex-1"><p className="font-semibold">{n.title}</p><p className="text-sm text-ink-700/80 dark:text-mist-200">{n.body}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">{n.type} · {new Date(n.createdAt).toLocaleString()}</p></div>
                  {!n.read && <Button variant="ghost" onClick={async () => { await learningApi.markNotification(n.id); setItems((s) => s.map((x) => x.id === n.id ? { ...x, read: true } : x)); }}>Mark read</Button>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-bold">Notification preferences</h2>
          <form className="mt-4 space-y-3" onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const body: Record<string, boolean> = {}; PREFS.forEach((p) => { body[p.key] = fd.get(p.key) === "on"; }); await fetchWithSession(`${API_URL}/notifications/preferences`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); setPrefs(body); }}>
            {PREFS.map((p) => <label key={p.key} className="flex items-center justify-between text-sm"><span>{p.label}</span><input type="checkbox" name={p.key} defaultChecked={prefs[p.key] !== false} className="h-4 w-4 accent-brand-600" /></label>)}
            <Button type="submit">Save preferences</Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
