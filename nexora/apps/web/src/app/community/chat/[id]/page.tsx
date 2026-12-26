"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { communityApi, type Channel, type CommunityOverview } from "@/lib/community";
import ChatRoom from "@/components/ChatRoom";
import { BadgeCheck, Hash, Megaphone, Users, X } from "lucide-react";

export default function ChannelChatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [overview, setOverview] = useState<CommunityOverview | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    communityApi.channels().then((cs) => setChannel(cs.find((c) => c._id === id) ?? null)).catch(() => {});
    communityApi.overview().then(setOverview).catch(() => {});
    // Opening the room clears its red badge; a re-focus marks the newest again.
    communityApi.markRead("channel", id).catch(() => {});
    const onFocus = () => { communityApi.markRead("channel", id).catch(() => {}); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [id]);

  return (
    <>
      <ChatRoom
        fullScreen
        scopeType="channel"
        scopeId={id}
        title={channel?.name ?? "GLOBAL NEXORA"}
        subtitle={overview ? `${overview.onlineNow} online · ${overview.members} members` : "The community every Nexora student is in"}
        onBack={() => router.push("/community")}
        onOpenProfile={() => setProfileOpen(true)}
      />

      {profileOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-ink-950/50" role="dialog" aria-modal="true" aria-label="Community information">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={() => setProfileOpen(false)} />
          <aside className="relative flex h-full w-full max-w-sm flex-col overflow-y-auto bg-white p-4 dark:bg-ink-900">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-bold text-ink-900 dark:text-white">Community info</h2>
              <button type="button" onClick={() => setProfileOpen(false)} aria-label="Close" className="rounded-full p-1.5 text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"><X size={18} /></button>
            </div>
            <div className="mt-4 rounded-2xl bg-brand-50 p-4 dark:bg-brand-950/50">
              <p className="flex items-center gap-2 text-lg font-extrabold text-ink-900 dark:text-white">
                <Hash size={18} className="text-brand-600" aria-hidden /> {channel?.name ?? "GLOBAL NEXORA"}
              </p>
              <p className="mt-1 text-sm text-ink-700/80 dark:text-mist-200">{channel?.description ?? "The community every Nexora student is in."}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-200 dark:bg-ink-900 dark:text-emerald-300 dark:ring-emerald-900">
                  <Users size={11} /> {overview?.onlineNow ?? 0} online
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-ink-700 ring-1 ring-mist-200 dark:bg-ink-900 dark:text-mist-200 dark:ring-ink-700">{overview?.members ?? 0} members</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-ink-700 ring-1 ring-mist-200 dark:bg-ink-900 dark:text-mist-200 dark:ring-ink-700">{overview?.messagesToday ?? 0} today</span>
              </div>
            </div>

            {overview && overview.announcements.length > 0 && (
              <div className="mt-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-700/60 dark:text-mist-200/70">
                  <Megaphone size={12} aria-hidden /> Announcements
                  <BadgeCheck size={12} className="text-emerald-500" aria-label="Verified by Nexora" />
                </p>
                <ul className="mt-2 space-y-2">
                  {overview.announcements.map((item) => (
                    <li key={item.id} className="rounded-xl border border-mist-200 px-3 py-2 text-xs text-ink-800 dark:border-ink-700 dark:text-mist-100">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-700/50 dark:text-mist-200/60">Nexora AI · {new Date(item.createdAt).toLocaleDateString()}</p>
                      <p className="mt-0.5 whitespace-pre-wrap">{item.content}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-4 rounded-xl bg-mist-50 px-3 py-2 text-xs text-ink-700/75 dark:bg-ink-800 dark:text-mist-200">
              Everyone who creates a Nexora account is already in this room — there is nothing to join. Want a smaller space?
              Create a study group and name it whatever you like.
            </p>
            <a href="/groups" className="mt-3 inline-flex items-center justify-center rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Create or open a group</a>
          </aside>
        </div>
      )}
    </>
  );
}
