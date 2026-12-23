"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminApi } from "@/lib/api";

export default function AdminSecurityPage() {
  const [me, setMe] = useState<any>(null);
  const [pending, setPending] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { adminApi.me().then(setMe).catch(() => setError("Admin access required.")); }, []);

  const enroll = async () => {
    try { setPending(await adminApi.mfaEnroll()); setError(""); }
    catch (e: any) { setError(e.message ?? "Could not start enrolment."); }
  };
  const verifyAndEnable = async () => {
    try { await adminApi.mfaConfirm(code); setMessage("Multi-factor authentication enabled."); setPending(null); setMe(await adminApi.me()); }
    catch (e: any) { setError(e.message ?? "Invalid code."); }
  };
  const disable = async () => {
    if (!confirm("Disable multi-factor authentication on this account?")) return;
    try { await adminApi.mfaDisable(password); setMessage("Multi-factor authentication disabled."); setMe(await adminApi.me()); }
    catch (e: any) { setError(e.message ?? "Invalid password."); }
  };

  return (
    <AdminShell>
      <h1 className="text-2xl font-bold text-white">Account security</h1>
      <p className="mt-1 text-sm text-white/70">Two-factor authentication (TOTP) protects administrator accounts. Secrets are stored encrypted on the server.</p>
      {message && <p className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <section className="mt-6 max-w-xl rounded-2xl border border-white/10 p-5">
        <p className="text-sm text-white/70">Signed in as <strong className="text-white">{me?.user?.username ?? "…"}</strong> · MFA: {me?.user?.mfaEnabled ? <span className="text-emerald-300 font-semibold">enabled</span> : <span className="text-amber-300 font-semibold">disabled</span>}</p>
        {!me?.user?.mfaEnabled && !pending && (
          <button onClick={enroll} className="mt-4 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Enable two-factor authentication</button>
        )}
        {pending && (
          <div className="mt-4 space-y-3">
            <p className="text-sm">1. Open your authenticator app and add this account. If scanning is unavailable, enter the secret manually:</p>
            <p className="rounded-lg bg-white/5 px-3 py-2 font-mono text-sm break-all">{pending.secret}</p>
            <p className="text-xs break-all text-white/60">{pending.otpauthUrl}</p>
            <label className="block text-sm">2. Enter the 6-digit code to confirm:
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" />
            </label>
            <button onClick={verifyAndEnable} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold">Confirm and enable</button>
          </div>
        )}
        {me?.user?.mfaEnabled && (
          <div className="mt-4 space-y-3">
            <label className="block text-sm">Re-enter your password to disable:
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2" />
            </label>
            <button onClick={disable} className="rounded-full border border-red-500/50 px-5 py-2 text-sm font-semibold text-red-300">Disable two-factor authentication</button>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
