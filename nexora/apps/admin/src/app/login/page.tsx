"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminApi } from "@/lib/api";
import { CLIENT_API_BASE } from "@/lib/api-base";

export default function AdminLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [connection, setConnection] = useState<{ ok: boolean; text: string } | null>(null);

  async function checkConnection() {
    setChecking(true);
    setConnection(null);
    try {
      const res = await fetch(`${CLIENT_API_BASE}/health`, { credentials: "include", cache: "no-store" });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string }; data?: { status?: string; database?: string } };
      if (res.ok && body.success !== false) {
        setConnection({ ok: true, text: `API reachable${body.data?.database ? ` · database ${body.data.database}` : ""}.` });
      } else if (res.status === 503) {
        setConnection({ ok: false, text: body.error?.message ?? "API_URL is not set on this service. Add it in Render (Environment) and restart." });
      } else {
        setConnection({ ok: false, text: `Health check returned ${res.status}${body.error?.message ? ` — ${body.error.message}` : ""}.` });
      }
    } catch {
      setConnection({ ok: false, text: "The admin server could not be reached from this browser. Check the service is running." });
    } finally {
      setChecking(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const res = await adminApi.login({ identifier, password }) as { user?: { role: string }; mfaRequired?: boolean; challengeToken?: string };
      if (res.mfaRequired && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        return;
      }
      if (!res.user || (res.user.role !== "admin" && res.user.role !== "super_admin")) throw new Error("This account does not have admin access.");
      router.push("/");
    } catch (err) { setError(err instanceof Error ? err.message : "Login failed"); }
    finally { setBusy(false); }
  }

  async function submitMfa(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const res = await adminApi.verifyMfa({ challengeToken, code }) as { user?: { role: string } };
      if (!res.user || (res.user.role !== "admin" && res.user.role !== "super_admin")) throw new Error("This account does not have admin access.");
      router.push("/");
    } catch (err) { setError(err instanceof Error ? err.message : "Verification failed"); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <form onSubmit={challengeToken ? submitMfa : submit} className="w-full rounded-2xl border border-white/10 bg-white/5 p-6">
        <div className="flex items-center gap-3"><img src="/logo.png" alt="" width={36} height={36} className="rounded-lg" /><h1 className="text-xl font-extrabold">Nexora Admin</h1></div>
        <p className="mt-2 text-sm text-white/70">{challengeToken ? "Enter the 6-digit code from your authenticator app." : "Admin and super-admin accounts only."}</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
        {!challengeToken ? (
          <div className="mt-5 space-y-4">
            <label className="block text-sm">Email or username<input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" className="mt-1 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5" /></label>
            <label className="block text-sm">Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" className="mt-1 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5" /></label>
            <button type="submit" disabled={busy} className="w-full rounded-full bg-brand-600 py-2.5 font-semibold disabled:opacity-60">{busy ? "Checking…" : "Log in"}</button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <label className="block text-sm">Authenticator code<input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required inputMode="numeric" autoComplete="one-time-code" className="mt-1 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-center text-lg tracking-[0.4em]" /></label>
            <button type="submit" disabled={busy} className="w-full rounded-full bg-brand-600 py-2.5 font-semibold disabled:opacity-60">{busy ? "Verifying…" : "Verify and log in"}</button>
            <button type="button" onClick={() => { setChallengeToken(null); setCode(""); }} className="w-full text-sm text-white/70 underline">Back to password</button>
          </div>
        )}
        <div className="mt-5 border-t border-white/10 pt-4 text-xs text-white/60">
          <div className="flex items-center justify-between gap-3">
            <span>Sign-in goes through this service&apos;s own <code className="rounded bg-white/10 px-1">/api/v1</code> proxy.</span>
            <button type="button" onClick={checkConnection} disabled={checking} className="shrink-0 rounded-full border border-white/20 px-3 py-1 font-semibold text-white/80 disabled:opacity-60">
              {checking ? "Checking…" : "Check API"}
            </button>
          </div>
          {connection && (
            <p role="status" className={`mt-2 rounded-xl px-3 py-2 ${connection.ok ? "bg-emerald-950 text-emerald-200" : "bg-red-950 text-red-200"}`}>{connection.text}</p>
          )}
        </div>
      </form>
    </main>
  );
}
