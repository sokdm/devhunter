"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { AuthLayout, AuthAlert } from "@/components/AuthLayout";
import { PasswordField } from "@/components/PasswordField";
import { Button, Input, Label } from "@/components/ui";
import { authApi } from "@/lib/api";

function Inner() {
  const [email, setEmail] = useState(useSearchParams().get("email") ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("Passwords do not match.");
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from your email.");
    setBusy(true); setError("");
    try { await authApi.resetPassword({ email, code, password }); setDone(true); }
    catch { setError("That code is invalid or has expired. Request a new code from the forgotten password page."); }
    finally { setBusy(false); }
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Enter the 6-digit code we emailed you, then choose a strong, unique password." image="/images/science-lab.jpg" imageAlt="Student in a science laboratory">
      {done ? (
        <div className="space-y-5 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-pop dark:bg-emerald-950 dark:text-emerald-300"><CheckCircle2 size={30} /></span>
          <AuthAlert tone="success" message="Password updated successfully. You can now log in with your new password." />
          <Button href="/login" className="w-full py-3">Log in now <ArrowRight size={16} /></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          {error && <AuthAlert message={error} />}
          <div>
            <Label htmlFor="email">Email address</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" />
          </div>
          <div>
            <Label htmlFor="code">6-digit code</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
              <Input id="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="pl-10 text-center text-lg tracking-[0.4em]" />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-700/60 dark:text-mist-200">The code expires in 10 minutes and can be used once. After 5 wrong attempts it is blocked.</p>
          </div>
          <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" showStrength minLength={8} />
          <PasswordField id="confirm-password" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8} />
          <p className="text-xs text-ink-700/60 dark:text-mist-200">Tip: combine words with a number and symbol, e.g. “learn-2026!” — or use a password manager.</p>
          <Button type="submit" className="w-full py-3 text-base" disabled={busy || !email.trim() || code.length !== 6}>
            {busy ? <><Loader2 size={18} className="animate-spin" /> Resetting…</> : "Reset password"}
          </Button>
          <p className="text-center text-sm text-ink-700 dark:text-mist-200">
            Code expired? <Link href="/forgot-password" className="font-bold text-brand-600 hover:underline dark:text-brand-300">Request a new code</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="flex min-h-dvh items-center justify-center"><p className="text-sm text-ink-700/70 dark:text-mist-200">Loading…</p></main>}><Inner /></Suspense>;
}
