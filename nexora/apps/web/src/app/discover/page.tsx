"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, EmptyState, Input, Select } from "@/components/ui";
import { communityApi, type GroupData } from "@/lib/community";
import { describeRequestFailure } from "@/lib/api";
import { BadgeCheck, Compass, Search, Users } from "lucide-react";

export default function DiscoverPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [country, setCountry] = useState("");
  const [interest, setInterest] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [studentRows, groupRows] = await Promise.all([
        communityApi.discoverStudents({ ...(q ? { q } : {}), ...(subject ? { subject } : {}), ...(country ? { country } : {}), ...(interest ? { interest } : {}) }),
        communityApi.discoverGroups({ ...(subject ? { subject } : {}) }),
      ]);
      setStudents(Array.isArray(studentRows) ? studentRows.filter((item) => item && typeof item.id === "string") : []);
      setGroups(Array.isArray(groupRows) ? groupRows : []);
    } catch (cause) { setError(describeRequestFailure(cause, "Students could not be loaded.")); }
    finally { setLoading(false); }
  }, [q, subject, country, interest]);
  useEffect(() => { void load(); }, [load]);

  async function addFriend(username: string) {
    setSendingTo(username); setError("");
    try { await communityApi.sendFriendRequest(username); setSentTo((current) => current.includes(username) ? current : [...current, username]); }
    catch (cause) { setError(describeRequestFailure(cause, "Friend request could not be sent.")); }
    finally { setSendingTo(null); }
  }

  return (
    <AppShell>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Compass size={24} /> Discover students</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Find learners by subject, interest, country and level. Verified students (green badge) are always listed first, then the highest ranked. Private profile information stays hidden.</p>
      {error && <p role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"><span>{error}</span><button onClick={() => void load()} className="font-semibold underline">Try again</button></p>}
      <Card className="mt-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative"><Search className="absolute left-3 top-2.5 text-ink-700/50" size={16} /><Input className="pl-9" placeholder="Name or username…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Input placeholder="Subject (e.g. Mathematics)" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Input placeholder="Country (e.g. Nigeria)" value={country} onChange={(e) => setCountry(e.target.value)} />
          <Input placeholder="Interest (e.g. Robotics)" value={interest} onChange={(e) => setInterest(e.target.value)} />
          <Button onClick={load}>Search</Button>
        </div>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-bold">Students ({students.length})</h2>
          {loading ? <p className="py-6 text-center text-sm text-ink-700/60 dark:text-mist-200">Loading learners…</p> : students.length === 0 ? <EmptyState title="No students match" body="Try clearing filters, or check back after more students join." /> : (
            <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
              {students.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <Link href={`/students/${s.id}`} aria-label={`Open ${s.displayName || s.username}'s profile`} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><Avatar name={s.displayName || s.username || "Student"} src={s.avatar ?? undefined} size={40} /></Link>
                  <span className="min-w-0 flex-1">
                    <Link href={`/students/${s.id}`} className="flex items-center gap-1.5 truncate font-semibold hover:underline">
                      {s.displayName || s.username || "Student"}
                      {s.verified && <BadgeCheck size={18} className="shrink-0 text-emerald-500" aria-label="Verified student" />}
                    </Link>
                    <span className="text-xs text-ink-700/60 dark:text-mist-200">@{s.username} · Level {s.level} · {s.xp} XP · streak {s.streak}{s.country ? ` · ${s.country}` : ""}</span>
                    {Array.isArray(s.interests) && s.interests.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{s.interests.map((i: string) => <Badge key={i} tone="neutral">{i}</Badge>)}</span>}
                  </span>
                  <Button variant="ghost" className="shrink-0 px-3 sm:px-5" disabled={sendingTo === s.username || sentTo.includes(s.username)} onClick={() => void addFriend(s.username)}>{sentTo.includes(s.username) ? "Request sent" : sendingTo === s.username ? "Sending…" : "Add friend"}</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 font-bold"><Users size={18} /> Public groups</h2>
          {groups.length === 0 ? <EmptyState title="No groups yet" body="Public groups appear here." /> : (
            <ul className="mt-3 space-y-2">
              {groups.map((g) => (
                <li key={g._id}><Link href={`/groups/${g._id}`} className="block rounded-xl border border-mist-200 p-3 hover:bg-mist-50 dark:border-ink-700 dark:hover:bg-ink-800"><p className="font-semibold">{g.name}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">{g.memberCount} members · {g.category}</p></Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
