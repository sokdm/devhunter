"use client";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adminCommunityApi, type AdminChannel, type AdminChatMessage } from "@/lib/api";

/**
 * Community console: an administrator picks a channel, writes a message and it
 * is published as "Nexora AI" (verified). Students can never tell two staff
 * accounts apart, which keeps official communication unambiguous.
 */
export default function AdminCommunityPage() {
  const [channels, setChannels] = useState<AdminChannel[]>([]);
  const [channelId, setChannelId] = useState("");
  const [messages, setMessages] = useState<AdminChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [link, setLink] = useState("");
  const [pin, setPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const loadMessages = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const data = await adminCommunityApi.messages(id);
      setMessages(data.messages ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Messages could not be loaded.");
    }
  }, []);

  useEffect(() => {
    adminCommunityApi.channels()
      .then((data) => {
        const list = data.channels ?? [];
        setChannels(list);
        setChannelId((current) => current || list[0]?.id || "");
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Channels could not be loaded."));
  }, []);

  useEffect(() => { void loadMessages(channelId); }, [channelId, loadMessages]);

  async function broadcast() {
    if (!content.trim() || !channelId || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const kind = link.trim() ? "resource" : "text";
      await adminCommunityApi.broadcast({ channelId, content: content.trim(), kind, url: link.trim() || undefined, name: content.trim().slice(0, 60), pin });
      setContent("");
      setLink("");
      setPin(false);
      setStatus("Published as Nexora AI ✔");
      await loadMessages(channelId);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "The message could not be published.");
    } finally {
      setBusy(false);
    }
  }

  const active = channels.find((channel) => channel.id === channelId);

  return (
    <AdminShell>
      <h1 className="text-2xl font-extrabold">Community</h1>
      <p className="mt-1 text-sm text-white/70">
        Every account is already a member of the community. Post here and students see your message from the verified
        <span className="mx-1 inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">Nexora AI ✔</span>
        account.
      </p>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">{error}</p>}
      {status && <p role="status" className="mt-4 rounded-xl bg-emerald-950 px-4 py-3 text-sm text-emerald-200">{status}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-2xl border border-white/10 p-3">
          <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-white/50">Channels</p>
          <ul className="space-y-1">
            {channels.map((channel) => (
              <li key={channel.id}>
                <button
                  onClick={() => setChannelId(channel.id)}
                  className={`w-full rounded-xl px-3 py-2 text-left text-sm transition ${channel.id === channelId ? "bg-brand-600/25 text-white" : "text-white/70 hover:bg-white/5"}`}
                >
                  <span className="block font-semibold">#{channel.slug}</span>
                  <span className="block text-[11px] text-white/45">{channel.messages} messages · {channel.category}</span>
                </button>
              </li>
            ))}
            {channels.length === 0 && <li className="px-3 py-2 text-sm text-white/50">No channels yet.</li>}
          </ul>
        </aside>

        <section className="space-y-6">
          <div className="rounded-2xl border border-white/10 p-4">
            <h2 className="text-sm font-bold">{active ? `Broadcast to #${active.slug}` : "Broadcast"}</h2>
            <p className="mt-1 text-xs text-white/50">{active?.description || "Pick a channel on the left."}</p>
            <label htmlFor="broadcast" className="mt-4 block text-xs font-semibold uppercase tracking-wide text-white/50">Message</label>
            <textarea
              id="broadcast"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="New mock exam drops Friday at 7pm. Be there."
              className="mt-1 w-full rounded-xl border border-white/15 bg-transparent px-3 py-2 text-sm"
            />
            <label htmlFor="broadcast-link" className="mt-3 block text-xs font-semibold uppercase tracking-wide text-white/50">Optional link</label>
            <input
              id="broadcast-link"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://nexora.app/…"
              className="mt-1 w-full rounded-xl border border-white/15 bg-transparent px-3 py-2 text-sm"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-white/70">
                <input type="checkbox" checked={pin} onChange={(event) => setPin(event.target.checked)} /> Pin to the top of the room
              </label>
              <button
                onClick={() => void broadcast()}
                disabled={!content.trim() || !channelId || busy}
                className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {busy ? "Publishing…" : "Send as Nexora AI"}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 p-4">
            <h2 className="text-sm font-bold">Recent messages</h2>
            {messages.length === 0 && <p className="mt-2 text-sm text-white/50">Nothing here yet.</p>}
            <ul className="mt-3 space-y-3">
              {messages.map((message) => (
                <li key={message.id} className="rounded-xl bg-white/5 px-3 py-2 text-sm">
                  <p className="flex items-center gap-1 text-[11px] text-white/50">
                    <span className="font-semibold text-white/80">{message.author?.displayName ?? "Unknown"}</span>
                    {message.author?.verified && <span className="text-sky-400">✔</span>}
                    <span>· {new Date(message.createdAt).toLocaleString()}</span>
                    {message.pinned && <span className="ml-1 rounded-full bg-amber-500/20 px-1.5 text-[10px] text-amber-200">pinned</span>}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-white/85">{message.content || `[${message.kind}]`}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
