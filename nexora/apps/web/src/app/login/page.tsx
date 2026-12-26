"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Mail, ShieldCheck, UserRound } from "lucide-react";
import { AuthLayout, AuthAlert } from "@/components/AuthLayout";
import { PasswordField } from "@/components/PasswordField";
import { Button, Input, Label } from "@/components/ui";
import { authApi, describeRequestFailure } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("nexora-remember-identifier");
      if (saved) { setIdentifier(saved); setRemember(true); }
    } catch { /* storage unavailable */ }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      try {
        if (remember) window.localStorage.setItem("nexora-remember-identifier", identifier.trim());
        else window.localStorage.removeItem("nexora-remember-identifier");
      } catch { /* ignore */ }
      const { dailyReward } = await authApi.login({ identifier, password });
      if (dailyReward && dailyReward.xpAwarded > 0) {
        try { window.sessionStorage.setItem("nexora-daily-reward", String(dailyReward.xpAwarded)); } catch { /* ignore */ }
      }
      router.push("/dashboard");
    } catch (err) {
      setError(describeRequestFailure(err, "Login failed. Please try again."));
    } finally { setBusy(false); }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Pick up right where you left off — your streak, lessons and competitions are waiting.">
      <div className="space-y-5">
        {error && <AuthAlert message={error} />}
        {capsLock && <AuthAlert tone="info" message="Caps Lock is on — passwords are case-sensitive." />}
        <form onSubmit={submit} className="space-y-5">
          <div>
            <Label htmlFor="identifier">Email or username</Label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mist-300" size={17} />
              <Input id="identifier" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" placeholder="you@example.com" className="pl-10" />
            </div>
          </div>
          <div>
            <PasswordField id="password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" required
              onKeyDown={(e: React.KeyboardEvent) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)} />
            <p className="mt-2 text-right">
              <Link href="/forgot-password" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">Forgot your password?</Link>
            </p>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-ink-700 dark:text-mist-200">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Remember me on this device
          </label>
          <Button type="submit" className="w-full py-3 text-base" disabled={busy}>
            {busy ? <><Loader2 size={18} className="animate-spin" /> Signing you in…</> : "Log in"}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-700/60 dark:text-mist-200">
            <ShieldCheck size={14} className="text-emerald-500" /> Tip: use a password you don&apos;t use anywhere else.
          </p>
        </form>
        <div className="flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-mist-200 dark:bg-ink-700" /><span className="text-xs font-semibold uppercase tracking-wider text-ink-700/50 dark:text-mist-200">New here?</span><span className="h-px flex-1 bg-mist-200 dark:bg-ink-700" />
        </div>
        <Button href="/register" variant="secondary" className="w-full py-3">Create a free account</Button>
        <p className="text-center text-xs text-ink-700/60 dark:text-mist-200">
          <Mail size={13} className="mr-1 inline align-middle" /> Having trouble? <Link href="/contact" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">Contact support</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
