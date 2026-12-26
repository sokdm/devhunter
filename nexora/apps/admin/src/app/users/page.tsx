"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminApi, type AdminUser } from "@/lib/api";
import { BadgeCheck, Ban, Search, ShieldCheck, Undo2 } from "lucide-react";

const PLANS = ["free", "go", "pro", "plus"] as const;

/**
 * Accounts created before XP tracking shipped have no `totalXp` field at all,
 * and a missing number used to crash the whole route ("This admin page could not
 * load"). Every numeric field is read through this.
 */
function safeNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

type Filter = "all" | "verified" | "banned";

/**
 * User administration. Verify (green badge, pins a student to the top of search),
 * ban/unban (suspends the account and revokes their sessions) and plan changes —
 * all enforced and audited by the API, never by hiding a button.
 */
export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.users(page, 20, {
        q: debounced || undefined,
        status: filter === "banned" ? "banned" : undefined,
        verified: filter === "verified" ? "true" : undefined,
      });
      setUsers(result.data ?? []);
      setTotal(result.meta?.total ?? 0);
      setPages(Math.max(1, result.meta?.totalPages ?? 1));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, [page, debounced, filter]);

  useEffect(() => { void load(); }, [load]);

  const stats = useMemo(() => ({
    verified: users.filter((user) => user.verified).length,
    banned: users.filter((user) => user.status !== "active").length,
  }), [users]);

  function patchUser(id: string, patch: Partial<AdminUser>) {
    setUsers((list) => list.map((user) => (user.id === id ? { ...user, ...patch } : user)));
  }

  async function toggleVerified(user: AdminUser) {
    if (!user.id) return;
    setBusy(user.id);
    setError("");
    try {
      const next = !user.verified;
      await adminApi.verifyUser(user.id, next);
      patchUser(user.id, { verified: next });
      setNotice(next ? `${user.displayName} now has the green verification badge and appears first in search.` : `${user.displayName} is no longer verified.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The verification badge could not be changed.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleBan(user: AdminUser) {
    if (!user.id) return;
    const banned = user.status !== "active";
    let reason: string | undefined;
    if (!banned) {
      const entered = window.prompt(`Why are you banning ${user.username}? They will be signed out immediately.`, "Repeated community guideline breaches");
      if (entered === null) return;
      reason = entered.trim() || undefined;
    }
    setBusy(user.id);
    setError("");
    try {
      const result = await adminApi.banUser(user.id, !banned, reason);
      patchUser(user.id, { status: result.status, bannedAt: result.bannedAt, banReason: result.banReason });
      setNotice(result.banned ? `${user.displayName} is banned and signed out.` : `${user.displayName} can sign in again.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That ban could not be changed.");
    } finally {
      setBusy(null);
    }
  }

  async function changePlan(user: AdminUser, plan: string) {
    if (!user.id) return;
    setBusy(user.id);
    try {
      await adminApi.setUserPlan(user.id, plan);
      patchUser(user.id, { plan });
      setNotice(`${user.displayName} is now on the ${plan} tier.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That plan could not be changed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Users</h1>
          <p className="mt-1 text-sm text-white/60">
            {safeNumber(total).toLocaleString()} accounts · {stats.verified} verified on this page · {stats.banned} banned on this page.
            Verified students carry a green badge and are listed first in search and discovery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" aria-hidden />
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
              placeholder="Search name, username or email"
              aria-label="Search users"
              className="w-64 rounded-full border border-white/15 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-brand-400 focus:outline-none"
            />
          </label>
          <div className="flex rounded-full border border-white/15 p-0.5" role="group" aria-label="Filter users">
            {(["all", "verified", "banned"] as Filter[]).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={filter === option}
                onClick={() => { setFilter(option); setPage(1); }}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  filter === option ? "bg-brand-600 text-white" : "text-white/60 hover:text-white"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-900/60 bg-red-950/50 px-4 py-3 text-sm text-red-200">{error}</p>}
      {notice && (
        <p role="status" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-900/60 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="text-xs font-semibold text-emerald-300 hover:underline">Dismiss</button>
        </p>
      )}

      {/* Phone layout: the same actions, stacked, so nothing is hidden behind a
          horizontally scrolling table. */}
      <ul className="mt-6 space-y-3 md:hidden">
        {loading && users.length === 0 && <li className="rounded-2xl border border-white/10 px-4 py-8 text-center text-sm text-white/50">Loading accounts…</li>}
        {!loading && users.length === 0 && <li className="rounded-2xl border border-white/10 px-4 py-8 text-center text-sm text-white/50">No accounts match that search.</li>}
        {users.map((user) => {
          const banned = user.status !== "active";
          return (
            <li key={`card-${user.id ?? user.username}`} className={`rounded-2xl border p-4 ${banned ? "border-red-900/60 bg-red-950/20" : "border-white/10 bg-white/[0.02]"}`}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600/25 text-xs font-bold text-brand-100">
                  {(user.displayName || "?").slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-semibold text-white">
                    {user.displayName}
                    {user.verified && <BadgeCheck size={15} className="text-emerald-400" aria-label="Verified student" />}
                  </p>
                  <p className="truncate text-xs text-white/45">@{user.username}</p>
                </div>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-semibold text-white">{safeNumber(user.totalXp).toLocaleString()} XP</span>
                  <span className="block text-[11px] text-white/40">{safeNumber(user.currentStreak)}d streak</span>
                </span>
              </div>
              {banned && <p className="mt-2 text-[11px] text-red-300">Banned{user.banReason ? `: ${user.banReason}` : ""}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleVerified(user)}
                  disabled={busy === user.id || !user.id}
                  aria-label={`${user.verified ? "Remove" : "Grant"} the green verification badge for ${user.username}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50 ${
                    user.verified ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40" : "border border-white/20 text-white/60"
                  }`}
                >
                  <ShieldCheck size={13} aria-hidden /> {user.verified ? "Remove badge" : "Verify"}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleBan(user)}
                  disabled={busy === user.id || !user.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50 ${
                    banned ? "bg-emerald-500/15 text-emerald-300" : "border border-red-500/40 text-red-300"
                  }`}
                >
                  {banned ? <Undo2 size={13} aria-hidden /> : <Ban size={13} aria-hidden />} {banned ? "Unban" : "Ban"}
                </button>
                <select
                  aria-label={`Plan for ${user.username}`}
                  value={user.plan ?? "free"}
                  disabled={busy === user.id}
                  onChange={(event) => void changePlan(user, event.target.value)}
                  className="ml-auto rounded-lg border border-white/15 bg-ink-950 px-2 py-1 text-xs capitalize text-white"
                >
                  {PLANS.map((plan) => <option key={plan} value={plan}>{plan}</option>)}
                </select>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02] md:block">
        <table className="w-full text-left text-sm text-white/80">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wide text-white/40">
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Verified</th>
              <th className="px-4 py-3">Access</th>
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-white/50">Loading accounts…</td></tr>
            )}
            {!loading && users.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-white/50">No accounts match that search.</td></tr>
            )}
            {users.map((user) => {
              const banned = user.status !== "active";
              return (
                <tr key={user.id ?? user.username} className={`border-b border-white/5 ${banned ? "bg-red-950/20" : ""}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600/25 text-xs font-bold text-brand-100">
                        {(user.displayName || "?").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-semibold text-white">
                          {user.displayName}
                          {user.verified && <BadgeCheck size={15} className="text-emerald-400" aria-label="Verified student" />}
                        </p>
                        <p className="truncate text-xs text-white/45">@{user.username} · {user.email}</p>
                        {banned && user.banReason && <p className="mt-0.5 text-[11px] text-red-300">Banned: {user.banReason}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{safeNumber(user.totalXp).toLocaleString()} XP</p>
                    <p className="text-xs text-white/40">{safeNumber(user.currentStreak)} day streak</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Plan for ${user.username}`}
                      value={user.plan ?? "free"}
                      disabled={busy === user.id}
                      onChange={(event) => void changePlan(user, event.target.value)}
                      className="rounded-lg border border-white/15 bg-ink-950 px-2 py-1 text-xs capitalize text-white"
                    >
                      {PLANS.map((plan) => <option key={plan} value={plan}>{plan}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleVerified(user)}
                      disabled={busy === user.id || !user.id}
                      aria-pressed={Boolean(user.verified)}
                      aria-label={`${user.verified ? "Remove" : "Grant"} the green verification badge for ${user.username}`}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                        user.verified
                          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/25"
                          : "border border-white/20 text-white/60 hover:border-emerald-500/50 hover:text-emerald-300"
                      }`}
                    >
                      <ShieldCheck size={13} aria-hidden />
                      {user.verified ? "Verified · remove" : "Verify"}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleBan(user)}
                      disabled={busy === user.id || !user.id}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                        banned
                          ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                          : "border border-red-500/40 text-red-300 hover:bg-red-500/15"
                      }`}
                    >
                      {banned ? <Undo2 size={13} aria-hidden /> : <Ban size={13} aria-hidden />}
                      {banned ? "Unban" : "Ban"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-white/50">
        <span>Page {page} of {pages}</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1} className="rounded-full border border-white/15 px-3 py-1.5 disabled:opacity-40">Previous</button>
          <button type="button" onClick={() => setPage((value) => Math.min(pages, value + 1))} disabled={page >= pages} className="rounded-full border border-white/15 px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      </div>
    </AdminShell>
  );
}
