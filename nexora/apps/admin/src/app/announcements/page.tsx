"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminGamificationApi } from "@/lib/api";

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({ title: "", body: "", type: "all", country: "", scheduledAt: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () => adminGamificationApi.announcements().then(setItems).catch(() => setError("Admin access required."));
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await adminGamificationApi.createAnnouncement({
        title: form.title, body: form.body,
        audience: { type: form.type, country: form.type === "country" ? form.country : undefined, userIds: [] },
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : undefined,
      });
      setMessage("Announcement created."); load();
    } catch { setError("Could not create announcement."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">Announcements</h1>
      <p className="mt-1 text-sm text-white/70">Tournament deadlines, weekly winners, prize news and platform updates. Recipients' notification preferences are respected; browser push sends when VAPID keys are configured.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 p-5">
          <h2 className="font-bold text-white">New announcement</h2>
          <form onSubmit={create} className="mt-4 space-y-3">
            <label className="block text-sm">Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" required /></label>
            <label className="block text-sm">Body<textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={4} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" required /></label>
            <label className="block text-sm">Audience
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2">
                <option value="all">All students</option><option value="country">One country</option><option value="users">Selected users</option><option value="group">One group</option>
              </select>
            </label>
            {form.type === "country" && <label className="block text-sm">Country<input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" /></label>}
            <label className="block text-sm">Schedule (optional)<input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" /></label>
            <button className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Create</button>
          </form>
        </section>
        <section className="rounded-2xl border border-white/10 p-5">
          <h2 className="font-bold text-white">Sent &amp; scheduled</h2>
          <ul className="mt-3 divide-y divide-white/10">
            {items.map((a) => (
              <li key={a._id} className="py-3 text-sm">
                <strong>{a.title}</strong> <span className="text-white/50">· {a.status} · {a.audience?.type}{a.recipients ? ` · ${a.recipients} recipients` : ""}</span>
                <span className="block text-white/60">{a.body}</span>
                {a.status !== "sent" && <button onClick={async () => { await adminGamificationApi.sendAnnouncement(a._id); load(); }} className="mt-2 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold">Send now</button>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminShell>
  );
}
