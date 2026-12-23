"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Globe2, Loader2, MailCheck, Sparkles, UserRound } from "lucide-react";
import { AuthLayout, AuthAlert } from "@/components/AuthLayout";
import { PasswordField } from "@/components/PasswordField";
import { Button, Input, Label, Select } from "@/components/ui";
import { EDUCATION_LEVELS, LEARNING_GOALS, SUBJECTS } from "@nexora/shared";
import { authApi, ApiRequestError } from "@/lib/api";

const COUNTRIES = ["Nigeria", "Kenya", "Ghana", "South Africa", "India", "Philippines", "Brazil", "Mexico", "United Kingdom", "United States", "Japan", "Australia", "Canada", "France", "Germany", "Netherlands", "Other"];

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`rounded-full px-3.5 py-2 text-xs font-semibold ring-1 ring-inset transition active:scale-95 ${active ? "bg-brand-600 text-white ring-brand-600 shadow-soft" : "bg-white text-ink-700 ring-mist-200 hover:ring-brand-400 dark:bg-ink-800 dark:text-mist-200 dark:ring-ink-700"}`}>
      {children}
    </button>
  );
}

export default function RegisterPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ username: "", displayName: "", email: "", password: "", confirmPassword: "", country: "", preferredLanguage: "en", educationLevel: "secondary" as string });
  const [subjects, setSubjects] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const toggle = (list: string[], v: string, set: (v: string[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  function nextStep(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Password must be at least 8 characters.");
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    setError("");
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await authApi.register({ username: form.username, displayName: form.displayName, email: form.email, password: form.password, country: form.country || undefined, preferredLanguage: form.preferredLanguage, educationLevel: form.educationLevel, subjectsOfInterest: subjects, learningGoals: goals, acceptTerms: true });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Registration failed. Check that the API is running.");
    } finally { setBusy(false); }
  }

  if (done) {
    return (
      <AuthLayout title="You’re in!" subtitle="Your account has been created. One last step keeps your account secure.">
        <div className="space-y-5 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-pop dark:bg-emerald-950 dark:text-emerald-300"><MailCheck size={30} /></span>
          <AuthAlert tone="success" message="Check your email for a verification link — then complete onboarding to personalise your learning path." />
          <div className="space-y-3">
            <Button href="/onboarding" className="w-full py-3">Continue to onboarding <ArrowRight size={17} /></Button>
            <Button href="/login" variant="secondary" className="w-full py-3">Back to log in</Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={step === 1 ? "Create your account" : "Personalise your path"} subtitle={step === 1 ? "Free core learning — it takes about a minute." : "Tell us what you want to learn. You can change all of this later."} image="/images/mobile-learning.jpg" imageAlt="Student learning on a smartphone">
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className={step >= 1 ? "text-brand-600 dark:text-brand-300" : "text-ink-700/50"}>1 · Account</span>
          <span className={step >= 2 ? "text-brand-600 dark:text-brand-300" : "text-ink-700/50"}>2 · Personalise</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist-100 dark:bg-ink-800">
          <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-500" style={{ width: step === 1 ? "50%" : "100%" }} />
        </div>
      </div>

      {error && <div className="mb-5"><AuthAlert message={error} /></div>}

      {step === 1 ? (
        <form onSubmit={nextStep} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="username">Username</Label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
                <Input id="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} required pattern="[a-zA-Z0-9_]{3,24}" placeholder="ada_learns" className="pl-10" />
              </div>
              <p className="mt-1.5 text-xs text-ink-700/60 dark:text-mist-200">3–24 characters · letters, numbers, underscores</p>
            </div>
            <div>
              <Label htmlFor="displayName">Display name</Label>
              <Input id="displayName" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required placeholder="Ada Lovelace" />
            </div>
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" placeholder="you@example.com" />
          </div>
          <PasswordField id="password" label="Password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="new-password" showStrength minLength={8} />
          <PasswordField id="confirmPassword" label="Confirm password" value={form.confirmPassword} onChange={(v) => setForm({ ...form, confirmPassword: v })} autoComplete="new-password" minLength={8} />
          <Button type="submit" className="w-full py-3 text-base">Continue <ArrowRight size={17} /></Button>
        </form>
      ) : (
        <form onSubmit={submit} className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="country">Country</Label>
              <div className="relative">
                <Globe2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
                <Input id="country" list="nexora-countries" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Choose or type your country" className="pl-10" />
                <datalist id="nexora-countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
            </div>
            <div>
              <Label htmlFor="language">Preferred language</Label>
              <Select id="language" value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}>
                <option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option><option value="yo">Yoruba</option><option value="ha">Hausa</option><option value="ig">Igbo</option><option value="sw">Swahili</option><option value="pt">Portuguese</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="level">Education level</Label>
            <Select id="level" value={form.educationLevel} onChange={(e) => setForm({ ...form, educationLevel: e.target.value })}>
              {EDUCATION_LEVELS.map((l) => <option key={l} value={l}>{l.replace("_", " ")}</option>)}
            </Select>
          </div>
          <fieldset>
            <legend className="mb-2.5 flex items-center gap-2 text-sm font-semibold"><Sparkles size={15} className="text-brand-500" /> Subjects of interest <span className="font-normal text-ink-700/60 dark:text-mist-200">(pick a few)</span></legend>
            <div className="flex flex-wrap gap-2">{SUBJECTS.map((s) => <Chip key={s} active={subjects.includes(s)} onClick={() => toggle(subjects, s, setSubjects)}>{s}</Chip>)}</div>
          </fieldset>
          <fieldset>
            <legend className="mb-2.5 text-sm font-semibold">Learning goals</legend>
            <div className="flex flex-wrap gap-2">{LEARNING_GOALS.map((g) => <Chip key={g} active={goals.includes(g)} onClick={() => toggle(goals, g, setGoals)}>{g}</Chip>)}</div>
          </fieldset>
          <label className="flex items-start gap-2.5 text-sm text-ink-700 dark:text-mist-200">
            <input type="checkbox" required className="mt-1 h-4 w-4 accent-brand-600" />
            <span>I agree to the <Link className="font-semibold text-brand-600 underline dark:text-brand-300" href="/terms">Terms</Link> and <Link className="font-semibold text-brand-600 underline dark:text-brand-300" href="/privacy">Privacy Policy</Link>.</span>
          </label>
          <div className="flex gap-3">
            <Button type="button" variant="secondary" className="px-5" onClick={() => { setError(""); setStep(1); }}><ArrowLeft size={16} /> Back</Button>
            <Button type="submit" className="flex-1 py-3 text-base" disabled={busy}>
              {busy ? <><Loader2 size={18} className="animate-spin" /> Creating account…</> : <>Create account <CheckCircle2 size={17} /></>}
            </Button>
          </div>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-ink-700 dark:text-mist-200">
        Already have an account? <Link className="font-bold text-brand-600 hover:underline dark:text-brand-300" href="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
