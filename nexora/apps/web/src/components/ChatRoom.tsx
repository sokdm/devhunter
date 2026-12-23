"use client";
import { useEffect, useRef, useState } from "react";
import { communityApi, getCommunitySocket, type ChatMessageData } from "@/lib/community";
import { Avatar, Badge, Button, EmptyState, Input, TextArea } from "@/components/ui";
import { Flag, Pin, SendHorizonal, Smile, ThumbsUp, Vote, MessageSquareQuote } from "lucide-react";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🎉", "🔥", "💡"];

interface Props {
  scopeType: "channel" | "group";
  scopeId: string;
  title: string;
  subtitle?: string;
}

export default function ChatRoom({ scopeType, scopeId, title, subtitle }: Props) {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [pinned, setPinned] = useState<ChatMessageData[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageData | null>(null);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [meId, setMeId] = useState<string>("");

  const load = async (before?: string) => {
    try {
      const data = scopeType === "channel"
        ? await communityApi.channelMessages(scopeId, before)
        : await communityApi.groupMessages(scopeId, before);
      setMessages((prev) => (before ? [...data.messages, ...prev] : data.messages));
    } catch (e: any) { setError(e.message ?? "Failed to load messages"); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    (scopeType === "channel" ? communityApi.pinnedChannel(scopeId) : communityApi.pinnedGroup(scopeId)).then(setPinned).catch(() => {});
    fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1"}/auth/me`, { credentials: "include" }).then((r) => r.json()).then((j) => setMeId(j.data?.user?.id ?? "")).catch(() => {});
  }, [scopeType, scopeId]);

  useEffect(() => {
    const socket = getCommunitySocket();
    const event = scopeType === "channel" ? "channel:join" : "group:join";
    socket.emit(event, scopeId);
    const onMessage = (msg: ChatMessageData) => {
      if (msg.scopeId === scopeId) setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    };
    const onError = (e: { message: string }) => setError(e.message);
    socket.on("chat:message", onMessage);
    socket.on("error", onError);
    return () => { socket.off("chat:message", onMessage); socket.off("error", onError); socket.emit(scopeType === "channel" ? "channel:leave" : "group:leave", scopeId); };
  }, [scopeType, scopeId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  const send = () => {
    if (!draft.trim()) return;
    const socket = getCommunitySocket();
    socket.emit("chat:send", { scopeType, scopeId, content: draft.trim(), replyTo: replyTo?.id });
    setDraft(""); setReplyTo(null);
  };

  const createPoll = () => {
    const options = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || options.length < 2) return;
    getCommunitySocket().emit("chat:send", { scopeType, scopeId, poll: { question: pollQuestion.trim(), options } });
    setPollQuestion(""); setPollOptions(["", ""]); setShowPollForm(false);
  };

  const react = (msg: ChatMessageData, emoji: string) => {
    (scopeType === "channel" ? communityApi.reactChannel(scopeId, msg.id, emoji) : communityApi.reactGroup(scopeId, msg.id, emoji))
      .then(() => load()).catch(() => setError("Could not react"));
  };

  const vote = (msg: ChatMessageData, idx: number) => {
    (scopeType === "channel" ? communityApi.voteChannelPoll(scopeId, msg.id, idx) : communityApi.voteGroupPoll(scopeId, msg.id, idx))
      .then(() => load()).catch(() => setError("Already voted or poll unavailable"));
  };

  const reportMessage = async (msg: ChatMessageData) => {
    const reason = prompt("Report reason (harassment, spam, scam, inappropriate content…)") ?? "";
    if (!reason.trim()) return;
    await communityApi.report({ targetType: "message", targetId: msg.id, reason: reason.trim() }).catch((e) => setError(e.message));
    alert("Report submitted. Moderators will review it.");
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">{subtitle}</p>}
        {pinned.length > 0 && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/40">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300"><Pin size={12} /> Pinned</p>
            {pinned.map((p) => <p key={p.id} className="mt-1 text-sm">“{p.content}” <span className="text-ink-700/60 dark:text-mist-200">— {p.author.displayName}</span></p>)}
          </div>
        )}
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <div className="flex min-h-[420px] flex-col gap-3 rounded-2xl border border-mist-200 bg-white p-4 dark:border-ink-700 dark:bg-ink-900">
        {loading && <p className="text-sm text-ink-700/70 dark:text-mist-200">Loading messages…</p>}
        {!loading && messages.length === 0 && <EmptyState title="No messages yet" body="Be the first to say hello. Messages are saved and visible to everyone in this room." />}
        {messages.map((m) => (
          <article key={m.id} className="group flex gap-3 rounded-xl p-2 hover:bg-mist-50 dark:hover:bg-ink-800">
            <Avatar name={m.author.displayName} src={m.author.avatar ?? undefined} size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-bold">{m.author.displayName}</span>{" "}
                <span className="text-ink-700/60 dark:text-mist-200">@{m.author.username}</span>{" "}
                {m.author.country && <span className="text-ink-700/60 dark:text-mist-200">· {m.author.country}</span>}
                <span className="ml-2 text-xs text-ink-700/50 dark:text-mist-200">{new Date(m.createdAt).toLocaleString()}</span>
                {m.pinned && <Badge tone="amber">Pinned</Badge>}
              </p>
              {m.replyTo && <p className="flex items-center gap-1 text-xs text-ink-700/60 dark:text-mist-200"><MessageSquareQuote size={12} /> Replying to a message</p>}
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{m.content}</p>
              {m.resource && <p className="mt-1"><a href={m.resource.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-600 underline">{m.resource.name}</a></p>}
              {m.kind === "poll" && m.poll && (
                <div className="mt-2 rounded-xl border border-mist-200 p-3 dark:border-ink-700">
                  <p className="flex items-center gap-1.5 text-sm font-bold"><Vote size={14} /> {m.poll.question}</p>
                  {m.poll.options.map((opt, i) => {
                    const total = m.poll!.options.reduce((s, o) => s + o.votes, 0);
                    const mine = meId && opt.votedBy.includes(meId);
                    return (
                      <button key={i} onClick={() => vote(m, i)} className={`mt-2 block w-full rounded-lg border px-3 py-2 text-left text-sm ${mine ? "border-brand-500 bg-brand-50 dark:bg-brand-950" : "border-mist-200 dark:border-ink-700"}`}>
                        {opt.text} <span className="float-right font-semibold">{opt.votes} votes · {total ? Math.round((opt.votes / total) * 100) : 0}%</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {Object.entries(m.reactions).map(([emoji, users]) => (
                  <button key={emoji} onClick={() => react(m, emoji)} className="rounded-full border border-mist-200 px-2 py-0.5 text-xs dark:border-ink-700">{emoji} {users.length}</button>
                ))}
                {QUICK_REACTIONS.map((e) => (
                  <button key={e} onClick={() => react(m, e)} className="rounded-full px-1.5 py-0.5 text-xs opacity-0 transition group-hover:opacity-100" title="React">{e}</button>
                ))}
                <span className="ml-auto flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button onClick={() => setReplyTo(m)} className="rounded px-2 py-0.5 text-xs hover:bg-mist-100 dark:hover:bg-ink-800">Reply</button>
                  <button onClick={() => reportMessage(m)} className="flex items-center gap-1 rounded px-2 py-0.5 text-xs text-red-600 hover:bg-red-50"><Flag size={12} /> Report</button>
                </span>
              </div>
            </div>
          </article>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => setShowPollForm((s) => !s)}><Vote size={16} /> Poll</Button>
        <div className="relative flex-1">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} placeholder={replyTo ? `Replying to ${replyTo.author.displayName}…` : "Write a message…"} />
          {replyTo && <button onClick={() => setReplyTo(null)} className="absolute -top-6 right-0 text-xs text-brand-600">Cancel reply</button>}
        </div>
        <Button onClick={send}><SendHorizonal size={16} /> Send</Button>
      </div>
      {showPollForm && (
        <div className="rounded-2xl border border-mist-200 bg-white p-4 dark:border-ink-700 dark:bg-ink-900">
          <p className="font-bold">Create a poll</p>
          <Input className="mt-2" value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="Question" />
          <div className="mt-2 space-y-2">
            {pollOptions.map((opt, i) => (
              <Input key={i} value={opt} onChange={(e) => setPollOptions((s) => s.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} />
            ))}
            {pollOptions.length < 6 && <Button variant="ghost" onClick={() => setPollOptions((s) => [...s, ""])}>Add option</Button>}
          </div>
          <Button className="mt-3" onClick={createPoll}>Post poll</Button>
        </div>
      )}
      <p className="flex items-center gap-1.5 text-xs text-ink-700/60 dark:text-mist-200"><Smile size={12} /> World chat is public and moderated. No private direct messages exist — conversations stay in channels and groups.</p>
    </div>
  );
}
