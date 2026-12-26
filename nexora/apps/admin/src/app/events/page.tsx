"use client";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminEventsApi, adminGamificationApi, adminLearningApi, type AdminEvent } from "@/lib/api";
import { CalendarDays, Loader2, Plus, Swords, Trophy } from "lucide-react";

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science", "English", "Economics", "Government", "Literature", "Geography"];

function localInputValue(offsetMinutes: number) {
  const d = new Date(Date.now() + offsetMinutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kind: "competition" as "competition" | "tournament" | "battle-ready",
    title: "",
    subject: "Mathematics",
    description: "",
    prizeDescription: "",
    startsAt: localInputValue(60),
    durationMinutes: 60,
  });

  const [rounds, setRounds] = useState<{ id: string; title: string; subject: string }[]>([]);
  const [tournament, setTournament] = useState({ roundId: "", name: "", startsAt: localInputValue(60 * 24), durationMinutes: 90, maxParticipants: 200 });
  const [creatingTournament, setCreatingTournament] = useState(false);

  const load = useCallback(() => {
    adminEventsApi.list().then((d) => setEvents(d.competitions ?? [])).catch((e: Error) => setError(e.message));
    adminLearningApi.quizzes().then((d) => setRounds(d.data ?? [])).catch(() => undefined);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const format = form.kind === "tournament" ? "Tournament · knockout rounds" : form.kind === "battle-ready" ? "1v1 battle arena" : "Timed quiz · global leaderboard";
      await adminEventsApi.create({
        title: form.title,
        subject: form.subject,
        description: form.description || undefined,
        prizeDescription: form.prizeDescription || undefined,
        format,
        startsAt: new Date(form.startsAt).toISOString(),
        durationMinutes: Number(form.durationMinutes),
      });
      setNotice(`“${form.title}” published. It is visible to students immediately.`);
      setForm((f) => ({ ...f, title: "", description: "", prizeDescription: "" }));
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The event could not be created.");
    } finally { setSaving(false); }
  }

  async function setStatus(event: AdminEvent, status: "upcoming" | "live" | "ended") {
    try { await adminEventsApi.setStatus(event.id, status); load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Status change failed."); }
  }

  async function createTournament(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setNotice("");
    if (!tournament.roundId) { setError("Pick the trivia round this tournament will use."); return; }
    setCreatingTournament(true);
    try {
      const quiz = await adminLearningApi.quizDetail(tournament.roundId);
      if (!quiz.questionIds?.length) { setError("That round has no questions yet — add and approve questions first."); return; }
      const startsAt = new Date(tournament.startsAt);
      const endsAt = new Date(startsAt.getTime() + tournament.durationMinutes * 60_000);
      const now = new Date();
      await adminGamificationApi.createTournament({
        name: tournament.name || `${quiz.subject} Knockout`,
        description: `Tournament built from the ${quiz.title} question set.`,
        subject: quiz.subject,
        category: "weekly",
        registrationStartsAt: now.toISOString(),
        registrationEndsAt: startsAt.toISOString(),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        maxParticipants: Number(tournament.maxParticipants),
        questionIds: quiz.questionIds,
        timeLimitSeconds: 600,
        passMark: 50,
      });
      setNotice(`Tournament created from “${quiz.title}”. Open Tournaments to publish it and run rounds.`);
      setTournament((t) => ({ ...t, name: "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The tournament could not be created.");
    } finally { setCreatingTournament(false); }
  }

  return (
    <AdminShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white"><CalendarDays size={24} /> Events</h1>
      <p className="mt-1 text-sm text-white/70">Create competitions, tournaments and battle-ready events. Students see them on the dashboard and the competitions page as soon as they are saved.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{notice}</p>}

      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-2xl border border-white/10 p-5 md:grid-cols-2">
        <h2 className="flex items-center gap-2 font-bold text-white md:col-span-2"><Plus size={18} /> New event</h2>
        <label className="text-sm text-white/80">Type
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as typeof form.kind })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white">
            <option value="competition">Weekly competition</option>
            <option value="tournament">Tournament</option>
            <option value="battle-ready">Battle-ready challenge</option>
          </select>
        </label>
        <label className="text-sm text-white/80">Subject
          <select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white">
            {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm text-white/80 md:col-span-2">Title
          <input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Friday Physics Sprint" className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80">Starts at
          <input required type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80">Duration (minutes)
          <input required type="number" min={5} max={20160} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80 md:col-span-2">Description
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80 md:col-span-2">Prize
          <input value={form.prizeDescription} onChange={(e) => setForm({ ...form, prizeDescription: e.target.value })} placeholder="Top 3 earn the Physics champion badge" className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <button disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 md:col-span-2 md:justify-self-start">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Publish event
        </button>
      </form>

      <form onSubmit={createTournament} className="mt-6 grid gap-3 rounded-2xl border border-white/10 p-5 md:grid-cols-2">
        <h2 className="flex items-center gap-2 font-bold text-white md:col-span-2"><Swords size={18} /> New tournament</h2>
        <label className="text-sm text-white/80 md:col-span-2">Question set (from your trivia rounds)
          <select value={tournament.roundId} onChange={(e) => setTournament({ ...tournament, roundId: e.target.value })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white">
            <option value="">Select a round…</option>
            {rounds.map((r) => <option key={r.id} value={r.id}>{r.title} — {r.subject}</option>)}
          </select>
        </label>
        <label className="text-sm text-white/80">Tournament name
          <input value={tournament.name} onChange={(e) => setTournament({ ...tournament, name: e.target.value })} placeholder="Mathematics Knockout" className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80">Starts at
          <input type="datetime-local" value={tournament.startsAt} onChange={(e) => setTournament({ ...tournament, startsAt: e.target.value })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80">Duration (minutes)
          <input type="number" min={5} value={tournament.durationMinutes} onChange={(e) => setTournament({ ...tournament, durationMinutes: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <label className="text-sm text-white/80">Max participants
          <input type="number" min={2} max={10000} value={tournament.maxParticipants} onChange={(e) => setTournament({ ...tournament, maxParticipants: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-white/15 bg-ink-900 px-3 py-2 text-white" />
        </label>
        <button disabled={creatingTournament} className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 md:col-span-2 md:justify-self-start">
          {creatingTournament ? <Loader2 size={16} className="animate-spin" /> : <Swords size={16} />} Create tournament
        </button>
      </form>

      <section className="mt-8 space-y-3">
        <h2 className="flex items-center gap-2 font-bold text-white"><Trophy size={18} /> Scheduled events</h2>
        {events.map((event) => (
          <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-4">
            <div>
              <p className="font-bold text-white">{event.title}</p>
              <p className="text-sm text-white/60">{event.subject} · {event.status} · {new Date(event.startsAt).toLocaleString()} → {new Date(event.endsAt).toLocaleString()}</p>
            </div>
            <div className="flex gap-2">
              {(["upcoming", "live", "ended"] as const).map((status) => (
                <button key={status} onClick={() => void setStatus(event, status)} className={`rounded-full px-3 py-1 text-xs font-semibold ${event.status === status ? "bg-brand-600 text-white" : "border border-white/20 text-white/70 hover:bg-white/10"}`}>{status}</button>
              ))}
            </div>
          </div>
        ))}
        {events.length === 0 && <p className="text-white/60">No events yet. Create one above — it appears for students instantly.</p>}
      </section>

      <p className="mt-6 flex items-center gap-2 text-xs text-white/50"><Swords size={14} /> Tournament rounds (publish → registration → active → rewards) are managed in the Tournaments tab; battles run in the student battle arena.</p>
    </AdminShell>
  );
}
