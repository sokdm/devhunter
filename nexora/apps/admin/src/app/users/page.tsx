"use client";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminApi, adminGamificationApi, type AdminUser } from "@/lib/api";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    adminApi.users(1, 20).then((r) => { setUsers(r.data ?? []); setTotal(r.meta?.total ?? 0); }).catch((e) => setError(e instanceof Error ? e.message : "Failed to load users"));
  }, []);
  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Users</h1>
      <p className="mt-1 text-sm text-white/70">{total} total accounts. Suspend, restore or change a subscription tier directly — every action is audited on the backend.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-white/10 text-white/60"><th className="px-4 py-3">User</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Plan</th><th className="px-4 py-3">XP</th><th className="px-4 py-3">Verified</th><th className="px-4 py-3">Actions</th></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id ?? u.username} className="border-b border-white/5">
              <td className="px-4 py-3"><span className="font-semibold">{u.displayName}</span> <span className="text-white/50">@{u.username}</span></td>
              <td className="px-4 py-3">{u.email}</td>
              <td className="px-4 py-3">{u.role}</td>
              <td className="px-4 py-3">{u.status}</td>
              <td className="px-4 py-3">
                <select
                  aria-label={`Plan for ${u.username}`}
                  value={u.plan ?? "free"}
                  onChange={async (event) => {
                    const plan = event.target.value;
                    try { await adminGamificationApi.setUserPlan(u.id!, plan); setUsers((list) => list.map((item) => item.id === u.id ? { ...item, plan } : item)); }
                    catch { setError("That plan could not be changed."); }
                  }}
                  className="rounded-lg border border-white/20 bg-transparent px-2 py-1 text-xs capitalize"
                >
                  {["free", "go", "pro", "plus"].map((plan) => <option key={plan} value={plan} className="text-ink-900">{plan}</option>)}
                </select>
              </td>
              <td className="px-4 py-3">{u.totalXp.toLocaleString()}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  {u.verified ? <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">✔ Verified</span> : <span className="text-xs text-white/40">{u.emailVerified ? "Email only" : "No"}</span>}
                  {u.id && (
                    <button
                      onClick={async () => {
                        const next = !u.verified;
                        try {
                          await adminGamificationApi.setUserVerified(u.id!, next);
                          setUsers((list) => list.map((item) => (item.id === u.id ? { ...item, verified: next } : item)));
                        } catch { setError("The verification badge could not be changed."); }
                      }}
                      className="rounded-full border border-white/20 px-2 py-0.5 text-[11px]"
                      aria-label={`${u.verified ? "Remove" : "Grant"} verified badge for ${u.username}`}
                    >
                      {u.verified ? "Unverify" : "Verify"}
                    </button>
                  )}
                </div>
              </td>
              <td className="px-4 py-3">
                {u.id && u.status === "active" && <button onClick={async () => { if (!confirm(`Suspend ${u.username}? They will not be able to log in.`)) return; await adminGamificationApi.suspendUser(u.id!); location.reload(); }} className="rounded-full border border-white/20 px-3 py-1 text-xs">Suspend</button>}
                {u.id && u.status !== "active" && <button onClick={async () => { if (!confirm(`Restore ${u.username} to active status?`)) return; await adminGamificationApi.restoreUser(u.id!); location.reload(); }} className="rounded-full border border-white/20 px-3 py-1 text-xs">Restore</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </AdminShell>
  );
}
