"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Badge, Button, Card, EmptyState } from "@/components/ui";
import { communityApi } from "@/lib/community";
import { BadgeCheck, Flame, MapPin, Trophy, Users } from "lucide-react";
import { describeRequestFailure } from "@/lib/api";

export default function SocialProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [friendState, setFriendState] = useState<"idle" | "sending" | "sent">("idle");

  useEffect(() => { communityApi.socialProfile(id).then(setData).catch((e) => setError(describeRequestFailure(e, "This profile could not be loaded."))); }, [id]);

  async function addFriend() {
    setError(""); setFriendState("sending");
    try {
      const result = await communityApi.sendFriendRequest(u.username) as { status?: string };
      if (result.status === "accepted") setData((current: any) => ({ ...current, isFriend: true }));
      else setFriendState("sent");
    } catch (cause) {
      setFriendState("idle");
      setError(describeRequestFailure(cause, "Friend request could not be sent."));
    }
  }

  if (!data) return <AppShell>{error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p> : <p className="text-sm text-ink-700/70 dark:text-mist-200">Loading profile…</p>}</AppShell>;
  const u = data.user;

  return (
    <AppShell>
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={u.displayName} src={u.avatar ?? undefined} size={72} />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-1.5 text-2xl font-extrabold">
              {u.displayName}
              {u.verified && <BadgeCheck size={28} className="text-emerald-500" aria-label="Verified by Nexora" />}
            </h1>
            <p className="text-sm text-ink-700/70 dark:text-mist-200">@{u.username}{u.country ? <> · <span className="inline-flex items-center gap-1"><MapPin size={13} /> {u.country}</span></> : null}{u.academicLevel ? ` · ${u.academicLevel}` : ""}</p>
            {u.bio && <p className="mt-2 text-sm">{u.bio}</p>}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {!data.isFriend && !data.isSelf && data.friendRequestStatus === "received" && <Badge tone="amber">Request received · check Friends</Badge>}
            {!data.isFriend && !data.isSelf && data.friendRequestStatus !== "received" && <Button disabled={friendState !== "idle" || data.friendRequestStatus === "sent"} onClick={() => void addFriend()}>{friendState === "sending" ? "Sending…" : friendState === "sent" || data.friendRequestStatus === "sent" ? "Request sent" : "Add friend"}</Button>}
            {data.isFriend && <Badge tone="green">Friends</Badge>}
          </div>
        </div>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><p className="flex items-center gap-1 text-xs font-bold uppercase text-ink-700/60 dark:text-mist-200"><Trophy size={12} /> Level {u.level}</p><p className="text-lg font-bold">{u.xp} XP</p></div>
          <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><p className="flex items-center gap-1 text-xs font-bold uppercase text-ink-700/60 dark:text-mist-200"><Flame size={12} /> Streak</p><p className="text-lg font-bold">{u.streak} days</p></div>
          <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><p className="flex items-center gap-1 text-xs font-bold uppercase text-ink-700/60 dark:text-mist-200"><Users size={12} /> Friends</p><p className="text-lg font-bold">{data.friendsCount}</p></div>
          <div className="rounded-xl bg-mist-50 p-3 dark:bg-ink-800"><p className="text-xs font-bold uppercase text-ink-700/60 dark:text-mist-200">Messages</p><p className="text-lg font-bold">{data.messageCount}</p></div>
        </div>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-bold">Interests</h2>
          {(u.interests ?? []).length ? <div className="mt-3 flex flex-wrap gap-1.5">{u.interests.map((i: string) => <Badge key={i}>{i}</Badge>)}</div> : <p className="mt-2 text-sm text-ink-700/70 dark:text-mist-200">No interests shared yet.</p>}
          <h2 className="mt-5 font-bold">Badges &amp; titles</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(u.badges ?? []).map((b: string) => <Badge key={b} tone="amber">{b}</Badge>)}
            {(u.titles ?? []).map((t: string) => <Badge key={t} tone="green">{t}</Badge>)}
            {(u.achievements ?? []).map((a: string) => <Badge key={a} tone="neutral">{a}</Badge>)}
            {!(u.badges?.length || u.titles?.length || u.achievements?.length) && <p className="text-sm text-ink-700/70 dark:text-mist-200">Nothing earned yet — achievements appear as the student completes learning goals.</p>}
          </div>
        </Card>
        <Card>
          <h2 className="font-bold">Public groups</h2>
          {data.groups.length === 0 ? <EmptyState title="No public groups" body="This student has not joined any public groups yet." /> : (
            <ul className="mt-3 space-y-2">
              {data.groups.map((g: any) => (
                <li key={g.id}><Link href={`/groups/${g.id}`} className="block rounded-xl border border-mist-200 p-3 hover:bg-mist-50 dark:border-ink-700 dark:hover:bg-ink-800"><p className="font-semibold">{g.name}</p><p className="text-xs text-ink-700/60 dark:text-mist-200">{g.memberCount} members · {g.role}</p></Link></li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-ink-700/60 dark:text-mist-200">Private groups and contact details are never shown. Visibility is controlled by the student in their privacy settings.</p>
        </Card>
      </div>
    </AppShell>
  );
}
