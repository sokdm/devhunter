"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminApi } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      </form>
    </main>
  );
}
