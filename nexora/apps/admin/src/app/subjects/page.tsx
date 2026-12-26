"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminLearningApi } from "@/lib/api";

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<{ id: string; name: string; category: string; description?: string }[]>([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("academic");
  const [message, setMessage] = useState("");
  useEffect(() => { adminLearningApi.subjects().then((r) => setSubjects(r.data ?? [])).catch(() => setMessage("Failed to load subjects.")); }, []);
  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Subjects</h1>
      <p className="mt-1 text-sm text-white/70">Administrators can create additional subjects. Students see active subjects in the learning centre.</p>
      {message && <p className="mt-4 rounded-xl bg-amber-950 px-4 py-3 text-sm text-amber-200">{message}</p>}
      <form className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/5 p-4" onSubmit={async (e) => { e.preventDefault(); try { await adminLearningApi.createSubject({ name, category }); setName(""); setMessage("Subject created."); } catch (err) { setMessage(err instanceof Error ? err.message : "Failed to create subject."); } }}>
        <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Subject name" className="flex-1 rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5">
          <option value="academic">Academic</option><option value="programming">Programming</option><option value="technology">Technology</option><option value="business">Business</option><option value="entrepreneurship">Entrepreneurship</option><option value="languages">Languages</option><option value="professional_skills">Professional skills</option>
        </select>
        <button className="rounded-full bg-brand-600 px-5 py-2.5 font-semibold">Add subject</button>
      </form>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((s) => <div key={s.id} className="rounded-2xl border border-white/10 bg-white/5 p-4"><p className="font-bold">{s.name}</p><p className="mt-1 text-sm text-white/60">{s.category}</p></div>)}
      </div>
    </AdminShell>
  );
}
