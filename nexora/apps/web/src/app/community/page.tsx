"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { communityApi, type Channel, type CommunityOverview, type GroupData } from "@/lib/community";
import { describeRequestFailure } from "@/lib/api";
import { BadgeCheck, Hash, Users, UserPlus, Compass, MessagesSquare, Megaphone, Dot } from "lucide-react";

export default function CommunityHub() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [myGroups, setMyGroups] = useState<{ group: GroupData; role: string }[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);
  const [overview, setOverview] = useState<CommunityOverview | null>(null);
  const [error, setError] = useState("");
  const [unread, setUnread] = useState<Record<string, number>>({});

  useEffect(() => {
    const load = () => communityApi.unread()
      .then((r) => setUnread(Object.fromEntries((r.rooms ?? []).map((room) => [`${room.scopeType}:${room.scope}`, room.unread]))))
      .catch(() => {});
    void load();
    const timer = window.setInterval(load, 45_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    communityApi.channels().then(setChannels).catch((error) => setError(describeRequestFailure(error, "The community could not be loaded.")));
    communityApi.myGroups().then(setMyGroups).catch(() => {});
    communityApi.friends().then((f) => setFriendsCount(f.length)).catch(() => {});
    const loadOverview = () => communityApi.overview().then(setOverview).catch(() => {});
    void loadOverview();
    const timer = window.setInterval(loadOverview, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold">
            World Community
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {overview ? `${overview.onlineNow} online now` : "live"}
            </span>
          </h1>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Every Nexora student is already a member. Public channels, announcements from the team, study groups and friends — moderated, with no private direct messages.</p>
        </div>
        <div className="flex gap-2">
          <Button href="/friends" variant="secondary"><UserPlus size={16} /> Friends ({friendsCount})</Button>
          <Button href="/discover" variant="secondary"><Compass size={16} /> Discover</Button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Online now", value: overview?.onlineNow, tone: "text-emerald-600 dark:text-emerald-400" },
          { label: "Members", value: overview?.members },
          { label: "Channels", value: overview?.channels },
          { label: "Messages today", value: overview?.messagesToday },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-mist-200 bg-white/85 px-4 py-3 dark:border-ink-700 dark:bg-ink-900/70">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-700/55 dark:text-mist-200/70">{stat.label}</p>
            <p className={`text-2xl font-extrabold ${stat.tone ?? ""}`}>{stat.value ?? "—"}</p>
          </div>
        ))}
      </div>

      {overview && overview.announcements.length > 0 && (
        <section className="mt-5 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 dark:border-brand-900 dark:bg-brand-950/40" aria-label="Announcements from Nexora AI">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
            <Megaphone size={13} aria-hidden /> Announcements · Nexora AI
            <BadgeCheck size={16} className="text-emerald-500" aria-label="Verified by Nexora" />
          </p>
          <ul className="mt-2 space-y-2">
            {overview.announcements.map((item) => (
              <li key={item.id} className="rounded-xl bg-white/80 px-3 py-2 text-sm text-ink-900 dark:bg-ink-900/70 dark:text-mist-100">
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-700/50 dark:text-mist-200/60">
                  {item.pinned && <Dot size={14} aria-hidden />}
                  {item.channelName ? `#${item.channelName}` : "Community"} · {new Date(item.createdAt).toLocaleDateString()}
                </p>
                <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap">{item.content}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="flex items-center gap-2 font-bold"><MessagesSquare size={18} /> The community room</h2>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">
            One public room for every Nexora student. Nobody has to join — if you have an account, you are already in.
          </p>
          {channels.length === 0 ? (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              The community room is being prepared. Pull to refresh in a moment.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {channels.map((c) => (
                <li key={c._id}>
                  <Link
                    href={`/community/chat/${c._id}`}
                    className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white p-3.5 transition hover:border-brand-300 hover:shadow-sm dark:border-brand-900 dark:from-brand-950/40 dark:to-ink-900"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-lg font-extrabold text-white">#</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-base font-extrabold text-ink-900 dark:text-white">
                        {c.name}
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden /> live
                        </span>
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-700/70 dark:text-mist-200">{c.description}</span>
                    </span>
                    {unread[`channel:${c._id}`] > 0 && (
                      <span className="shrink-0 rounded-full bg-red-500 px-2.5 py-0.5 text-[11px] font-bold text-white" aria-label={`${unread[`channel:${c._id}`]} unread messages`}>
                        {unread[`channel:${c._id}`] > 99 ? "99+" : unread[`channel:${c._id}`]} new
                      </span>
                    )}
                    <span className="hidden shrink-0 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white sm:inline">Open chat</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="flex items-center gap-2 font-bold"><Users size={18} /> Your groups</h2>
          {myGroups.length === 0 ? (
            <div className="mt-3"><EmptyState title="No groups yet" body="Create a study group or join one from discovery." /><Button href="/groups" className="mt-3 w-full">Browse groups</Button></div>
          ) : (
            <ul className="mt-3 space-y-2">
              {myGroups.map(({ group, role }) => (
                <li key={group._id}>
                  <Link href={`/groups/${group._id}`} className="block rounded-xl border border-mist-200 p-3 hover:bg-mist-50 dark:border-ink-700 dark:hover:bg-ink-800">
                    <p className="font-semibold">{group.name}</p>
                    <p className="text-xs text-ink-700/60 dark:text-mist-200">{group.visibility} · {group.memberCount} members · you are {role}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Button href="/groups" variant="secondary" className="mt-4 w-full">Create or find a group</Button>
        </Card>
      </div>
    </AppShell>
  );
}
