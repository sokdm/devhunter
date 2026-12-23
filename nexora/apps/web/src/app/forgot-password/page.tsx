"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Loader2, MailCheck, Mail, RotateCcw, ShieldCheck, Timer } from "lucide-react";
import { AuthLayout, AuthAlert } from "@/components/AuthLayout";
import { Button, Input, Label } from "@/components/ui";
import { authApi } from "@/lib/api";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy || cooldown > 0) return;
    setBusy(true);
    await authApi.forgotPassword(email).catch(() => { /* never reveal whether the account exists */ });
    setBusy(false);
    setSent(true);
    setCooldown(60);
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="No worries — it happens. Enter your account email and we’ll send a 6-digit code to reset it." image="/images/coding-students.jpg" imageAlt="Students learning together">
      {!sent ? (
        <div className="space-y-5">
          <form onSubmit={send} className="space-y-5">
            <div>
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" className="pl-10" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-700/60 dark:text-mist-200">The 6-digit code expires in <strong>10 minutes</strong> and can only be used once.</p>
            </div>
            <Button type="submit" className="w-full py-3 text-base" disabled={busy || !email.trim()}>
              {busy ? <><Loader2 size={18} className="animate-spin" /> Sending…</> : <><KeyRound size={17} /> Send reset code</>}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-700/60 dark:text-mist-200">
              <ShieldCheck size={14} className="text-emerald-500" /> We never send your password — only a one-time code.
            </p>
          </form>
          <div className="flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-mist-200 dark:bg-ink-700" /><span className="text-xs font-semibold uppercase tracking-wider text-ink-700/50 dark:text-mist-200">Remembered it?</span><span className="h-px flex-1 bg-mist-200 dark:bg-ink-700" />
          </div>
          <Link href="/login" className="flex items-center justify-center gap-2 rounded-full bg-mist-100 px-5 py-3 text-sm font-semibold dark:bg-ink-800"><ArrowLeft size={16} /> Back to log in</Link>
        </div>
      ) : (
        <div className="space-y-5 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-pop dark:bg-emerald-950 dark:text-emerald-300"><MailCheck size={30} /></span>
          <h2 className="text-xl font-extrabold">Check your inbox</h2>
          <AuthAlert tone="success" message={`If an account exists for ${email}, a 6-digit reset code is on its way. It expires in 10 minutes.`} />
          <Button href={`/reset-password?email=${encodeURIComponent(email)}`} className="w-full py-3">Enter the code <ArrowLeft size={16} className="rotate-180" /></Button>
          <div className="rounded-xl bg-mist-100 px-4 py-3 text-left text-sm leading-relaxed text-ink-700 dark:bg-ink-800 dark:text-mist-200">
            <p className="font-semibold">Didn’t get it?</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>Check your spam or promotions folder.</li>
              <li>Make sure the email address is correct.</li>
              <li>Wait a minute — inboxes can be slow.</li>
            </ul>
          </div>
          <Button type="button" variant="secondary" className="w-full py-3" disabled={cooldown > 0 || busy} onClick={() => send()}>
            {cooldown > 0 ? <><Timer size={16} /> Resend in {cooldown}s</> : <><RotateCcw size={16} /> Resend code</>}
          </Button>
          <Button href="/login" className="w-full py-3">Back to log in</Button>
          <p className="text-xs text-ink-700/60 dark:text-mist-200">Still stuck? <Link href="/contact" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">Contact support</Link></p>
        </div>
      )}
    </AuthLayout>
  );
}
