"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { AuthLayout, AuthAlert } from "@/components/AuthLayout";
import { PasswordField } from "@/components/PasswordField";
import { Button } from "@/components/ui";
import { authApi } from "@/lib/api";

function Inner() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true); setError("");
    try { await authApi.resetPassword({ token, password }); setDone(true); }
    catch { setError("This link is invalid or has expired. Request a new reset link."); }
    finally { setBusy(false); }
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Make it strong and unique — you’ll use it every time you log in." image="/images/science-lab.jpg" imageAlt="Student in a science laboratory">
      {!token && <div className="mb-5"><AuthAlert tone="info" message="This link is missing its token. Request a new reset link from the forgotten password page." /></div>}
      {done ? (
        <div className="space-y-5 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-pop dark:bg-emerald-950 dark:text-emerald-300"><CheckCircle2 size={30} /></span>
          <AuthAlert tone="success" message="Password updated successfully. You can now log in with your new password." />
          <Button href="/login" className="w-full py-3">Log in now <ArrowRight size={16} /></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          {error && <AuthAlert message={error} />}
          <PasswordField id="new-password" label="New password" value={password} onChange={setPassword} autoComplete="new-password" showStrength minLength={8} />
          <PasswordField id="confirm-password" label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8} />
          <p className="text-xs text-ink-700/60 dark:text-mist-200">Tip: combine words with a number and symbol, e.g. “learn-2026!” — or use a password manager.</p>
          <Button type="submit" className="w-full py-3 text-base" disabled={!token || busy}>
            {busy ? <><Loader2 size={18} className="animate-spin" /> Resetting…</> : "Reset password"}
          </Button>
          <p className="text-center text-sm text-ink-700 dark:text-mist-200">
            Need a new link? <Link href="/forgot-password" className="font-bold text-brand-600 hover:underline dark:text-brand-300">Request one</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="flex min-h-dvh items-center justify-center"><p className="text-sm text-ink-700/70 dark:text-mist-200">Loading…</p></main>}><Inner /></Suspense>;
}
