"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, EmptyState, Input } from "@/components/ui";
import { communityApi, type GroupData } from "@/lib/community";
import ChatRoom from "@/components/ChatRoom";
import { BadgeCheck, LogOut, ShieldCheck, UserPlus, Users, X, Crown } from "lucide-react";

interface Member { user: { id: string; username: string; displayName: string; avatar?: string | null; level: number; xp: number; country?: string | null; verified?: boolean }; role: string; joinedAt: string }

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<{ group: GroupData; isMember: boolean; myRole: string | null; myStatus: string | null; members: Member[] } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () => communityApi.getGroup(id).then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    void load();
    // Opening a group clears its unread badge; focusing the tab re-checks.
    communityApi.markRead("group", id).catch(() => {});
    const onFocus = () => { communityApi.markRead("group", id).catch(() => {}); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [id]);

  if (!data) {
    return (
      <AppShell>
        {error
          ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>
          : <p className="text-sm text-ink-700/70 dark:text-mist-200">Loading group…</p>}
      </AppShell>
    );
  }

  const g = data.group;
  const canManage = data.myRole === "owner" || data.myRole === "moderator";

  // Non-members see the group's public card and can join; members get the room.
  if (!data.isMember) {
    return (
      <AppShell>
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><Users size={24} /></span>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-extrabold">{g.name}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-700/70 dark:text-mist-200">
                <span>{g.memberCount} members</span>·<span>{g.category}</span>
                <Badge tone={g.visibility === "private" ? "amber" : "brand"}>{g.visibility}</Badge>
                <Badge tone="neutral">{g.joinPolicy.replace("_", " ")}</Badge>
              </p>
            </div>
            {data.myStatus === "pending"
              ? <Badge tone="amber">Join request pending</Badge>
              : (
                <Button
                  onClick={async () => {
                    try {
                      const result = (await communityApi.joinGroup(id)) as { status?: string };
                      setNotice(result.status === "joined" ? "You joined the group!" : "Join request sent. A moderator will review it.");
                      void load();
                    } catch (joinError) {
                      setError(joinError instanceof Error ? joinError.message : "Could not join this group.");
                    }
                  }}
                >
                  Join group
                </Button>
              )}
          </div>
          {g.description && <p className="mt-3 text-sm text-ink-700/80 dark:text-mist-200">{g.description}</p>}
          {notice && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
          {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
          <EmptyState title="Join to open the chat" body="Only members can read and post in this group. Once you join, the room opens full screen like a normal messaging app." />
          <Button href="/groups" variant="ghost" className="mt-2">← Back to groups</Button>
        </Card>
      </AppShell>
    );
  }

  return (
    <>
      <ChatRoom
        fullScreen
        scopeType="group"
        scopeId={id}
        title={g.name}
        subtitle={`${g.memberCount} members · tap here for group info`}
        onBack={() => router.push("/groups")}
        onOpenProfile={() => setProfileOpen(true)}
      />

      {profileOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-ink-950/50" role="dialog" aria-modal="true" aria-label={`${g.name} group info`}>
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close group info" onClick={() => setProfileOpen(false)} />
          <aside className="relative flex h-full w-full max-w-sm flex-col overflow-y-auto bg-white dark:bg-ink-900">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-mist-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-ink-700 dark:bg-ink-900/95">
              <h2 className="text-sm font-bold text-ink-900 dark:text-white">Group info</h2>
              <button type="button" onClick={() => setProfileOpen(false)} aria-label="Close" className="rounded-full p-1.5 text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"><X size={18} /></button>
            </div>

            <div className="flex flex-col items-center gap-2 px-4 py-5 text-center">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-brand-100 text-2xl font-extrabold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                {g.name.split(" ").slice(0, 2).map((word) => word[0]?.toUpperCase()).join("")}
              </span>
              <p className="text-lg font-extrabold text-ink-900 dark:text-white">{g.name}</p>
              <p className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-ink-700/70 dark:text-mist-200">
                <span>{g.memberCount} members</span>·<span>{g.category}{g.subject ? ` · ${g.subject}` : ""}</span>
                <Badge tone={g.visibility === "private" ? "amber" : "brand"}>{g.visibility}</Badge>
                {data.myRole && <Badge tone="green">you: {data.myRole}</Badge>}
              </p>
              {g.description && <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{g.description}</p>}
            </div>

            {canManage && (
              <div className="border-y border-mist-200 px-4 py-3 dark:border-ink-700">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70"><UserPlus size={12} /> Invite a student</p>
                <div className="mt-2 flex gap-2">
                  <Input placeholder="@username" value={inviteName} onChange={(event) => setInviteName(event.target.value)} aria-label="Username to invite" />
                  <Button
                    onClick={async () => {
                      try {
                        await communityApi.inviteMember(id, inviteName);
                        setNotice(`Invitation sent to ${inviteName}.`);
                        setInviteName("");
                        void load();
                      } catch (inviteError) {
                        setError(inviteError instanceof Error ? inviteError.message : "The invitation could not be sent.");
                      }
                    }}
                  >
                    Invite
                  </Button>
                </div>
              </div>
            )}

            {g.rules && (
              <div className="border-b border-mist-200 px-4 py-3 dark:border-ink-700">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70"><ShieldCheck size={12} /> Group rules</p>
                <p className="mt-1 whitespace-pre-wrap text-xs text-ink-700/85 dark:text-mist-200">{g.rules}</p>
              </div>
            )}

            <div className="px-4 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70"><Users size={12} /> Members ({data.members.length})</p>
              {data.members.length === 0 ? (
                <p className="mt-2 text-xs text-ink-700/60 dark:text-mist-200">Member lists are only visible to members.</p>
              ) : (
                <ul className="mt-2 divide-y divide-mist-100 dark:divide-ink-800">
                  {data.members.map((member) => (
                    <li key={member.user.id} className="flex items-center gap-2.5 py-2.5">
                      <Avatar name={member.user.displayName} src={member.user.avatar ?? undefined} size={36} />
                      <span className="min-w-0 flex-1">
                        <Link href={`/students/${member.user.id}`} className="flex items-center gap-1 truncate text-sm font-semibold hover:underline">
                          {member.user.displayName}
                          {member.user.verified && <BadgeCheck size={15} className="text-emerald-500" aria-label="Verified by Nexora" />}
                        </Link>
                        <span className="block truncate text-[11px] text-ink-700/60 dark:text-mist-200">@{member.user.username} · Lv {member.user.level}</span>
                      </span>
                      {member.role === "owner" && <Crown size={14} className="text-amber-500" aria-label="Owner" />}
                      {member.role === "moderator" && <ShieldCheck size={14} className="text-brand-500" aria-label="Moderator" />}
                      {data.myRole === "owner" && member.role !== "owner" && (
                        <span className="flex gap-1">
                          <button
                            type="button"
                            onClick={async () => { await communityApi.setMemberRole(id, member.user.id, "moderator"); void load(); }}
                            className="rounded-full border border-mist-200 px-2 py-0.5 text-[10px] font-semibold dark:border-ink-700"
                          >
                            Make mod
                          </button>
                          <button
                            type="button"
                            onClick={async () => { await communityApi.removeMember(id, member.user.id); void load(); }}
                            className="rounded-full border border-red-200 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:border-red-900"
                          >
                            Remove
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {notice && <p className="mx-4 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
            {error && <p role="alert" className="mx-4 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}

            <div className="mt-auto space-y-2 border-t border-mist-200 p-4 dark:border-ink-700">
              {data.myRole !== "owner" ? (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={async () => { await communityApi.leaveGroup(id); router.push("/groups"); }}
                >
                  <LogOut size={16} /> Leave group
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={async () => { await communityApi.archiveGroup(id); router.push("/groups"); }}
                >
                  Archive this group
                </Button>
              )}
              <Button href="/groups" variant="ghost" className="w-full">All groups</Button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
