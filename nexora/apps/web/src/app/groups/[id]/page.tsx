"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, EmptyState, Input, TextArea } from "@/components/ui";
import { communityApi, type GroupData } from "@/lib/community";
import ChatRoom from "@/components/ChatRoom";
import { Check, LogOut, ShieldCheck, UserPlus, X } from "lucide-react";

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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{g.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-700/75 dark:text-mist-200">
            <Badge tone={g.visibility === "private" ? "amber" : "brand"}>{g.visibility}</Badge>
            <Badge tone="neutral">{g.joinPolicy.replace("_", " ")}</Badge>
            <span>{g.memberCount} members · {g.category}{g.subject ? ` · ${g.subject}` : ""}</span>
            {data.myRole && <Badge tone="green">You: {data.myRole}</Badge>}
          </p>
          {g.description && <p className="mt-2 max-w-2xl text-sm text-ink-700/80 dark:text-mist-200">{g.description}</p>}
        </div>
        <div className="flex gap-2">
          {!data.isMember && data.myStatus !== "pending" && <Button onClick={async () => { try { const r: any = await communityApi.joinGroup(id); setNotice(r.status === "joined" ? "You joined the group!" : "Join request sent. A moderator will review it."); load(); } catch (e: any) { setError(e.message); } }}>Join group</Button>}
          {!data.isMember && data.myStatus === "pending" && <Badge tone="amber">Join request pending</Badge>}
          {data.isMember && data.myRole !== "owner" && <Button variant="secondary" onClick={async () => { await communityApi.leaveGroup(id); load(); }}><LogOut size={16} /> Leave</Button>}
          {data.isMember && data.myRole === "owner" && <Button variant="secondary" onClick={async () => { await communityApi.archiveGroup(id); setNotice("Group archived."); load(); }}>Archive group</Button>}
        </div>
      </div>
      {notice && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Button variant={tab === "chat" ? "primary" : "secondary"} onClick={() => setTab("chat")}>Group chat</Button>
        <Button variant={tab === "members" ? "primary" : "secondary"} onClick={() => setTab("members")}>Members</Button>
        {canManage && <Button variant={tab === "settings" ? "primary" : "secondary"} onClick={() => setTab("settings")}>Manage</Button>}
      </div>
      {tab === "chat" && (data.isMember ? <div className="mt-6"><ChatRoom scopeType="group" scopeId={id} title={`${g.name} chat`} subtitle="Group members only. Messages are saved and moderated." /></div> : <Card className="mt-6"><EmptyState title="Join to chat" body="Only members can see and post in this group's chat." /></Card>)}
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
