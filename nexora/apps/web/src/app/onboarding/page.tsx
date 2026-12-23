"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PublicHeader, Footer } from "@/components/layout";
import { Button, Card, Input, Label, Select } from "@/components/ui";
import { EDUCATION_LEVELS, LEARNING_GOALS, SUBJECTS } from "@nexora/shared";
import { authApi } from "@/lib/api";

export default function OnboardingPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", displayName: "", country: "", preferredLanguage: "en", educationLevel: "secondary", avatarUrl: "", showCountry: true });
  const [subjects, setSubjects] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { authApi.me().then((r) => { const u = r.user; setForm((f) => ({ ...f, username: u.username, displayName: u.displayName, country: u.country ?? "", preferredLanguage: u.preferredLanguage ?? "en", educationLevel: u.educationLevel ?? "secondary", avatarUrl: u.avatarUrl ?? "" })); setSubjects(u.subjectsOfInterest ?? []); setGoals(u.learningGoals ?? []); if (u.onboardingCompleted) router.push("/dashboard"); }).catch(() => setError("Please log in first.")); }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const { user } = await authApi.onboarding({ ...form, avatarUrl: form.avatarUrl || undefined, subjectsOfInterest: subjects, learningGoals: goals });
      router.push(user.onboardingCompleted ? "/dashboard" : "/dashboard");
    } catch (err) { setError(err instanceof Error ? err.message : "Onboarding failed"); setBusy(false); }
  }
  const toggle = (list: string[], v: string, set: (v: string[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <div className="min-h-screen"><PublicHeader />
      <main className="mx-auto max-w-2xl px-4 py-12"><Card>
        <h1 className="text-2xl font-extrabold">Personalise your Nexora</h1>
        <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Two minutes now, better recommendations forever. You can change all of this later — and hide your country if you prefer.</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="username">Username</Label><Input id="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} required /></div>
            <div><Label htmlFor="displayName">Display name</Label><Input id="displayName" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="country">Country</Label><Input id="country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
            <div><Label htmlFor="language">Preferred language</Label><Select id="language" value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}><option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option><option value="yo">Yoruba</option><option value="ha">Hausa</option><option value="ig">Igbo</option></Select></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="level">Education level</Label><Select id="level" value={form.educationLevel} onChange={(e) => setForm({ ...form, educationLevel: e.target.value })}>{EDUCATION_LEVELS.map((l) => <option key={l} value={l}>{l.replace("_", " ")}</option>)}</Select></div>
            <div><Label htmlFor="avatar">Avatar image URL (optional)</Label><Input id="avatar" type="url" value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://…" /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.showCountry} onChange={(e) => setForm({ ...form, showCountry: e.target.checked })} /> Show my country on my public profile</label>
          <fieldset><legend className="mb-2 text-sm font-medium">Subjects of interest</legend><div className="flex flex-wrap gap-2">{SUBJECTS.map((s) => <button type="button" key={s} onClick={() => toggle(subjects, s, setSubjects)} aria-pressed={subjects.includes(s)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${subjects.includes(s) ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-mist-200 dark:bg-ink-800 dark:ring-ink-700"}`}>{s}</button>)}</div></fieldset>
          <fieldset><legend className="mb-2 text-sm font-medium">Learning goals</legend><div className="flex flex-wrap gap-2">{LEARNING_GOALS.map((g) => <button type="button" key={g} onClick={() => toggle(goals, g, setGoals)} aria-pressed={goals.includes(g)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${goals.includes(g) ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-mist-200 dark:bg-ink-800 dark:ring-ink-700"}`}>{g}</button>)}</div></fieldset>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Saving…" : "Finish onboarding"}</Button>
        </form>
      </Card></main>
      <Footer />
    </div>
  );
}
