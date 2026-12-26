"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, EmptyState, Input, TextArea } from "@/components/ui";
import { communityApi, type GroupData } from "@/lib/community";
import ChatRoom from "@/components/ChatRoom";
import { Check, LogOut, ShieldCheck, UserPlus, Users, X } from "lucide-react";

interface Member { user: { id: string; username: string; displayName: string; avatar?: string | null; level: number; xp: number; country?: string | null }; role: string; joinedAt: string }

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{ group: GroupData; isMember: boolean; myRole: string | null; myStatus: string | null; members: Member[] } | null>(null);
  const [tab, setTab] = useState<"chat" | "members" | "settings">("chat");
  const [inviteName, setInviteName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () => communityApi.getGroup(id).then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]);

  if (!data) return <AppShell>{error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p> : <p className="text-sm text-ink-700/70 dark:text-mist-200">Loading group…</p>}</AppShell>;
  const g = data.group;
  const canManage = data.myRole === "owner" || data.myRole === "moderator";

  return (
    <AppShell>
      <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-mist-200 bg-white/85 p-3 dark:border-ink-700 dark:bg-ink-900/80 sm:p-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <Users size={22} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold sm:text-xl">{g.name}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-700/70 dark:text-mist-200">
            <span>{g.memberCount} members</span>·<span>{g.category}</span>
            {g.subject && <>·<span>{g.subject}</span></>}
            <Badge tone={g.visibility === "private" ? "amber" : "brand"}>{g.visibility}</Badge>
            {data.myRole && <Badge tone="green">you: {data.myRole}</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!data.isMember && data.myStatus !== "pending" && <Button onClick={async () => { try { const r: any = await communityApi.joinGroup(id); setNotice(r.status === "joined" ? "You joined the group!" : "Join request sent. A moderator will review it."); load(); } catch (e: any) { setError(e.message); } }}>Join group</Button>}
          {!data.isMember && data.myStatus === "pending" && <Badge tone="amber">Join request pending</Badge>}
          {data.isMember && data.myRole !== "owner" && <Button variant="secondary" onClick={async () => { await communityApi.leaveGroup(id); load(); }}><LogOut size={16} /> Leave</Button>}
          {data.isMember && data.myRole === "owner" && <Button variant="secondary" onClick={async () => { await communityApi.archiveGroup(id); setNotice("Group archived."); load(); }}>Archive group</Button>}
        </div>
      </header>
      {g.description && <p className="mt-3 max-w-3xl px-1 text-sm text-ink-700/80 dark:text-mist-200">{g.description}</p>}
      {notice && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div role="tablist" aria-label="Group sections" className="mt-4 flex gap-1 rounded-full border border-mist-200 bg-white/70 p-1 text-sm dark:border-ink-700 dark:bg-ink-900/70">
        {([["chat", `Chat`], ["members", `Members (${g.memberCount})`], ...(canManage ? [["settings", "Dashboard"]] : [])] as const).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key as typeof tab)}
            className={`flex-1 truncate rounded-full px-3 py-1.5 font-semibold transition ${tab === key ? "bg-brand-600 text-white" : "text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "chat" && (data.isMember ? <div className="mt-4"><ChatRoom scopeType="group" scopeId={id} title={g.name} subtitle={`${g.memberCount} members · messages are saved and moderated`} /></div> : <Card className="mt-6"><EmptyState title="Join to chat" body="Only members can see and post in this group's chat." /></Card>)}
      {tab === "members" && (
        <Card className="mt-6">
          <h2 className="font-bold">Members ({data.members.length})</h2>
          {data.members.length === 0 ? <EmptyState title="No visible members" body="Member lists are only shown to group members." /> : (
            <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
              {data.members.map((m) => (
                <li key={m.user.id} className="flex items-center gap-3 py-3">
                  <Avatar name={m.user.displayName} src={m.user.avatar ?? undefined} size={38} />
                  <span className="flex-1">
                    <Link href={`/students/${m.user.id}`} className="font-semibold hover:underline">{m.user.displayName}</Link>
                    <span className="block text-xs text-ink-700/60 dark:text-mist-200">@{m.user.username} · Level {m.user.level} · joined {new Date(m.joinedAt).toLocaleDateString()}</span>
                  </span>
                  <Badge tone={m.role === "owner" ? "amber" : m.role === "moderator" ? "brand" : "neutral"}>{m.role}</Badge>
                  {data.myRole === "owner" && m.role !== "owner" && (
                    <span className="flex gap-1">
                      <Button variant="ghost" onClick={async () => { await communityApi.setMemberRole(id, m.user.id, "moderator"); load(); }}>Make moderator</Button>
                      <Button variant="ghost" onClick={async () => { await communityApi.removeMember(id, m.user.id); load(); }}>Remove</Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {tab === "settings" && canManage && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="flex items-center gap-2 font-bold"><UserPlus size={18} /> Invite a member</h2>
            <div className="mt-3 flex gap-2"><Input placeholder="@username" value={inviteName} onChange={(e) => setInviteName(e.target.value)} /><Button onClick={async () => { try { await communityApi.inviteMember(id, inviteName); setNotice(`Invitation sent to ${inviteName}.`); setInviteName(""); } catch (e: any) { setError(e.message); } }}>Invite</Button></div>
            <p className="mt-2 text-xs text-ink-700/60 dark:text-mist-200">Invited students accept from their group invitations. Private groups only grow this way.</p>
          </Card>
          <Card>
            <h2 className="flex items-center gap-2 font-bold"><ShieldCheck size={18} /> Group rules</h2>
            {g.rules ? <p className="mt-2 whitespace-pre-wrap text-sm">{g.rules}</p> : <p className="mt-2 text-sm text-ink-700/70 dark:text-mist-200">No rules set yet. Rules help moderators enforce fair, respectful discussion.</p>}
            <p className="mt-3 text-xs text-ink-700/60 dark:text-mist-200">Owners can edit the group from the API (PATCH /groups/:id). Moderators approve join requests, pin messages and remove members.</p>
          </Card>
        </div>
      )}
      <Button href="/groups" variant="ghost" className="mt-6">← Back to groups</Button>
    </AppShell>
  );
}
