"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, EmptyState, Input, Select, TextArea } from "@/components/ui";
import { communityApi, type GroupData } from "@/lib/community";
import { describeRequestFailure } from "@/lib/api";
import { Plus, Search, Users } from "lucide-react";

export default function GroupsPage() {
  const [groups, setGroups] = useState<GroupData[]>([]);
  const [mine, setMine] = useState<{ group: GroupData; role: string }[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", category: "academic", subject: "", visibility: "public", joinPolicy: "request", rules: "" });
  const [error, setError] = useState("");

  const load = () => {
    communityApi.groups({ ...(query ? { q: query } : {}), ...(category ? { category } : {}) }).then(setGroups).catch((error) => setError(describeRequestFailure(error, "Groups could not be loaded.")));
    communityApi.myGroups().then(setMine).catch(() => {});
  };
  useEffect(load, []);

  const create = async () => {
    try {
      // Optional fields are omitted rather than sent as "" so the API's
      // min-length rules only apply when the student actually typed something.
      const payload = Object.fromEntries(
        Object.entries(form).filter(([, value]) => typeof value !== "string" || value.trim() !== ""),
      );
      const g = await communityApi.createGroup(payload);
      setShowCreate(false);
      window.location.href = `/groups/${g._id}`;
    } catch (e) { setError(e instanceof Error ? e.message : "The group could not be created."); }
  };

  const GroupCard = ({ g }: { g: GroupData }) => (
    <li>
      <Link href={`/groups/${g._id}`} className="block rounded-2xl border border-mist-200 p-4 hover:bg-mist-50 dark:border-ink-700 dark:hover:bg-ink-800">
        <p className="flex items-center gap-2 font-bold">{g.name} <Badge tone={g.visibility === "private" ? "amber" : "brand"}>{g.visibility}</Badge> <Badge tone="neutral">{g.joinPolicy.replace("_", " ")}</Badge></p>
        <p className="mt-1 line-clamp-2 text-sm text-ink-700/70 dark:text-mist-200">{g.description}</p>
        <p className="mt-2 flex items-center gap-1 text-xs text-ink-700/60 dark:text-mist-200"><Users size={12} /> {g.memberCount} members · {g.category}{g.subject ? ` · ${g.subject}` : ""}</p>
      </Link>
    </li>
  );

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Student groups</h1>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Study together in public and private groups with rules, roles and group chat. Private groups are invitation-based — never private messages.</p>
        </div>
        <Button onClick={() => setShowCreate((s) => !s)}><Plus size={16} /> Create group</Button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {showCreate && (
        <Card className="mt-6">
          <h2 className="font-bold">Create a group</h2>
          <p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200">Name it anything you like — it is your space. The public community room (GLOBAL NEXORA) is separate and always available.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Input placeholder="Group name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input placeholder="Subject (optional)" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="academic">Academic</option><option value="programming">Programming</option><option value="business">Business</option><option value="languages">Languages</option><option value="technology">Technology</option><option value="entrepreneurship">Entrepreneurship</option><option value="general">General</option></Select>
            <Select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}><option value="public">Public</option><option value="private">Private (invitation only)</option></Select>
            <Select value={form.joinPolicy} onChange={(e) => setForm({ ...form, joinPolicy: e.target.value })}><option value="open">Open join</option><option value="request">Join request approval</option><option value="invite_only">Invite only</option></Select>
            <TextArea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="sm:col-span-2" />
            <TextArea placeholder="Rules (optional)" value={form.rules} onChange={(e) => setForm({ ...form, rules: e.target.value })} className="sm:col-span-2" />
          </div>
          <Button className="mt-4" onClick={create}>Create group</Button>
        </Card>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card>
            <h2 className="font-bold">Your groups</h2>
            {mine.length === 0 ? <EmptyState title="None yet" body="Groups you create or join appear here." /> : (
              <ul className="mt-3 space-y-2">{mine.map(({ group, role }) => <li key={group._id}><Link href={`/groups/${group._id}`} className="block rounded-xl border border-mist-200 p-3 dark:border-ink-700"><p className="font-semibold">{group.name}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">{role} · {group.memberCount} members</p></Link></li>)}</ul>
            )}
          </Card>
        </div>
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]"><Search className="absolute left-3 top-2.5 text-ink-700/50" size={16} /><Input className="pl-9" placeholder="Search groups…" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} /></div>
            <Select value={category} onChange={(e) => { setCategory(e.target.value); }}><option value="">All categories</option><option value="academic">Academic</option><option value="programming">Programming</option><option value="business">Business</option><option value="technology">Technology</option><option value="general">General</option></Select>
            <Button variant="secondary" onClick={load}>Search</Button>
          </div>
          {groups.length === 0 ? <EmptyState title="No public groups found" body="Try a different search, or create the first group in your subject." /> : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">{groups.map((g) => <GroupCard key={g._id} g={g} />)}</ul>
          )}
          <p className="mt-4 text-xs text-ink-700/60 dark:text-mist-200">Private groups are hidden from discovery. Join them only through an invitation from a member.</p>
        </Card>
      </div>
    </AppShell>
  );
}
