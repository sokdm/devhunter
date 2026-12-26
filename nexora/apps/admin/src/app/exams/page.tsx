"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminLearningApi } from "@/lib/api";

export default function AdminExamsPage() {
  const [exams, setExams] = useState<{ id: string; title: string; category: string; subject: string; status: string; opensAt: string }[]>([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ title: "", category: "WAEC", subject: "Mathematics", opensAt: "", closesAt: "", durationSeconds: 3600 });
  useEffect(() => { adminLearningApi.exams().then((r) => setExams(r.data ?? [])).catch(() => setMessage("Failed to load examinations.")); }, []);
  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Examinations</h1>
      <p className="mt-1 text-sm text-white/70">Create examinations with sections and schedules. Use original or authorised question content only.</p>
      {message && <p className="mt-4 rounded-xl bg-amber-950 px-4 py-3 text-sm text-amber-200">{message}</p>}
      <form className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await adminLearningApi.createExam({ ...form, opensAt: new Date(form.opensAt).toISOString(), closesAt: new Date(form.closesAt).toISOString(), sections: [{ title: "Section A — Objective", questionIds: [] }], status: "draft" });
          setMessage("Examination draft created. Add questions and publish it before the window opens.");
        } catch (err) { setMessage(err instanceof Error ? err.message : "Failed to create examination."); }
      }}>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="Examination title" className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 sm:col-span-2" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5"><option>WAEC</option><option>NECO</option><option>JAMB</option><option>SAT</option><option>general_school</option><option>international</option></select>
        <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required placeholder="Subject" className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5" />
        <label className="text-sm">Opens<input type="datetime-local" value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} required className="mt-1 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5" /></label>
        <label className="text-sm">Closes<input type="datetime-local" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} required className="mt-1 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5" /></label>
        <button className="rounded-full bg-brand-600 px-5 py-2.5 font-semibold sm:col-span-2">Create draft</button>
      </form>
      <div className="mt-6 space-y-2">
        {exams.map((e) => <p key={e.id} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm"><span className="font-semibold">{e.title}</span> — {e.category} · {e.subject} · {e.status} · opens {new Date(e.opensAt).toLocaleString()}</p>)}
      </div>
    </AdminShell>
  );
}
