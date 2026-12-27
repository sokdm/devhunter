"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Avatar, Button, Card, EmptyState, Input } from "@/components/ui";
import { communityApi, type PublicUser } from "@/lib/community";
import { describeRequestFailure } from "@/lib/api";
import { UserPlus, Users, Inbox, Send } from "lucide-react";

export default function FriendsPage() {
  const [friends, setFriends] = useState<PublicUser[]>([]);
  const [incoming, setIncoming] = useState<{ id: string; friend: PublicUser }[]>([]);
  const [sent, setSent] = useState<{ id: string; friend: PublicUser }[]>([]);
  const [lookup, setLookup] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    communityApi.friends().then(setFriends).catch((error) => setError(describeRequestFailure(error, "Friends could not be loaded.")));
    communityApi.friendRequests("incoming").then(setIncoming).catch(() => {});
    communityApi.friendRequests("sent").then(setSent).catch(() => {});
  };
  useEffect(load, []);

  const add = async () => {
    if (!lookup.trim()) return;
    try { await communityApi.sendFriendRequest(lookup.trim()); setNotice(`Friend request sent to ${lookup.trim()}.`); setLookup(""); load(); }
    catch (e: any) { setError(e.message); }
  };

  const Row = ({ user, actions }: { user: PublicUser; actions?: React.ReactNode }) => (
    <li className="flex items-center gap-3 py-3">
      <Avatar name={user.displayName} src={user.avatar ?? undefined} size={40} />
      <span className="min-w-0 flex-1">
        <Link href={`/students/${user.id}`} className="block truncate font-semibold hover:underline">{user.displayName}</Link>
        <span className="text-xs text-ink-700/60 dark:text-mist-200">@{user.username} · Level {user.level} · {user.xp} XP{user.country ? ` · ${user.country}` : ""}</span>
      </span>
      {actions}
    </li>
  );

  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">Friends</h1>
      <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">Friends help you discover people and join communities. There are no private direct messages — chat stays in public channels and groups.</p>
      {notice && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="flex items-center gap-2 font-bold"><UserPlus size={18} /> Add a friend</h2>
          <p className="mt-1 text-sm text-ink-700/70 dark:text-mist-200">Enter a username or user ID.</p>
          <div className="mt-3 flex gap-2">
            <Input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="@username" />
            <Button onClick={add}>Send</Button>
          </div>
          <h3 className="mt-6 flex items-center gap-2 font-bold"><Inbox size={16} /> Requests received ({incoming.length})</h3>
          {incoming.length === 0 ? <EmptyState title="No pending requests" body="New friend requests will appear here." /> : (
            <ul className="divide-y divide-mist-100 dark:divide-ink-800">{incoming.map((r) => (
              <Row key={r.id} user={r.friend} actions={<span className="flex gap-1"><Button onClick={async () => { await communityApi.acceptFriendRequest(r.id); load(); }}>Accept</Button><Button variant="ghost" onClick={async () => { await communityApi.rejectFriendRequest(r.id); load(); }}>Reject</Button></span>} />
            ))}</ul>
          )}
          <h3 className="mt-6 flex items-center gap-2 font-bold"><Send size={16} /> Sent ({sent.length})</h3>
          {sent.length === 0 ? <p className="mt-2 text-sm text-ink-700/70 dark:text-mist-200">You have not sent any requests yet.</p> : (
            <ul className="divide-y divide-mist-100 dark:divide-ink-800">{sent.map((r) => (
              <Row key={r.id} user={r.friend} actions={<Button variant="ghost" onClick={async () => { await communityApi.cancelFriendRequest(r.id); load(); }}>Cancel</Button>} />
            ))}</ul>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="flex items-center gap-2 font-bold"><Users size={18} /> Your friends ({friends.length})</h2>
          {friends.length === 0 ? <EmptyState title="No friends yet" body="Add students by username, then discover groups and channels together." /> : (
            <ul className="divide-y divide-mist-100 dark:divide-ink-800">
              {friends.map((f) => (
                <Row key={f.id} user={f} actions={<span className="flex gap-1"><Button variant="ghost" href={`/students/${f.id}`}>Profile</Button><Button variant="ghost" onClick={async () => { await communityApi.removeFriend(f.username); load(); }}>Remove</Button></span>} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
