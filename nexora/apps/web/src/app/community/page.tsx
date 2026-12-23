"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { communityApi, type Channel, type GroupData } from "@/lib/community";
import { Hash, Users, UserPlus, Compass, MessagesSquare } from "lucide-react";

export default function CommunityHub() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [myGroups, setMyGroups] = useState<{ group: GroupData; role: string }[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    communityApi.channels().then(setChannels).catch(() => setError("Sign in to view the community."));
    communityApi.myGroups().then(setMyGroups).catch(() => {});
    communityApi.friends().then((f) => setFriendsCount(f.length)).catch(() => {});
  }, []);

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">World Community</h1>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Public channels, study groups and friends. Everything here is moderated — and there are no private direct messages.</p>
        </div>
        <div className="flex gap-2">
          <Button href="/friends" variant="secondary"><UserPlus size={16} /> Friends ({friendsCount})</Button>
          <Button href="/discover" variant="secondary"><Compass size={16} /> Discover</Button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="flex items-center gap-2 font-bold"><MessagesSquare size={18} /> World chat channels</h2>
          {channels.length === 0 ? <EmptyState title="No channels yet" body="Channels appear after seeding. Run the seed script to open the 12 starting channels." /> : (
            <ul className="mt-3 divide-y divide-mist-100 dark:divide-ink-800">
              {channels.map((c) => (
                <li key={c._id}>
                  <Link href={`/community/chat/${c._id}`} className="flex items-start gap-3 py-3 hover:opacity-80">
                    <Hash className="mt-1 text-brand-600" size={18} />
                    <span className="flex-1">
                      <span className="flex items-center gap-2 font-semibold">{c.name} <Badge tone="neutral">{c.category}</Badge></span>
                      <span className="block text-sm text-ink-700/70 dark:text-mist-200">{c.description}</span>
                    </span>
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
