"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CLIENT_API_BASE, fetchWithSession } from "@/lib/api-base";
import { mediaApi } from "@/lib/api";
import { communityApi, getCommunitySocket, type ChatMessageData } from "@/lib/community";
import { Avatar, Badge, EmptyState } from "@/components/ui";
import { BadgeCheck, ChevronLeft, Flag, ImagePlus, Info, Loader2, Mic, Pin, SendHorizonal, Smile, Square, Vote, MessageSquareQuote } from "lucide-react";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🎉", "🔥", "💡"];
const STICKERS = ["🎓", "📚", "🧪", "🚀", "💡", "🙌", "🔥", "🎯", "😅", "❤️", "⭐", "🏆"];

interface Props {
  scopeType: "channel" | "group";
  scopeId: string;
  title: string;
  subtitle?: string;
  /** Full-screen WhatsApp-style room instead of an embedded card. */
  fullScreen?: boolean;
  onBack?: () => void;
  /** Tapping the room name (or the info button) opens the profile / members sheet. */
  onOpenProfile?: () => void;
}

function sameDay(a: string, b: string) {
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  if (sameDay(iso, today.toISOString())) return "Today";
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (sameDay(iso, yesterday.toISOString())) return "Yesterday";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function ChatRoom({ scopeType, scopeId, title, subtitle, fullScreen = false, onBack, onOpenProfile }: Props) {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [pinned, setPinned] = useState<ChatMessageData[]>([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessageData | null>(null);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [showStickers, setShowStickers] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState<"image" | "voice" | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [meId, setMeId] = useState("");
  const [onlineNow, setOnlineNow] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const load = useCallback(async (before?: string) => {
    try {
      const data = scopeType === "channel"
        ? await communityApi.channelMessages(scopeId, before)
        : await communityApi.groupMessages(scopeId, before);
      setMessages((prev) => (before ? [...data.messages, ...prev] : data.messages));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Messages could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [scopeType, scopeId]);

  useEffect(() => {
    setLoading(true);
    setMessages([]);
    void load();
    (scopeType === "channel" ? communityApi.pinnedChannel(scopeId) : communityApi.pinnedGroup(scopeId)).then(setPinned).catch(() => {});
    fetchWithSession(`${CLIENT_API_BASE}/auth/me`).then((r) => r.json()).then((j) => setMeId(j.data?.user?.id ?? "")).catch(() => {});
    const loadPresence = () => communityApi.overview().then((value) => setOnlineNow(value.onlineNow)).catch(() => {});
    void loadPresence();
    const presenceTimer = window.setInterval(loadPresence, 60_000);
    return () => window.clearInterval(presenceTimer);
  }, [scopeType, scopeId, load]);

  useEffect(() => {
    const socket = getCommunitySocket();
    socket.emit(scopeType === "channel" ? "channel:join" : "group:join", scopeId);
    const onMessage = (message: ChatMessageData) => {
      if (message.scopeId === scopeId) {
        setMessages((prev) => (prev.some((item) => item.id === message.id) ? prev : [...prev, message]));
      }
    };
    const onError = (payload: { message?: string }) => setError(payload?.message ?? "The message could not be sent.");
    socket.on("chat:message", onMessage);
    socket.on("error", onError);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("error", onError);
      socket.emit(scopeType === "channel" ? "channel:leave" : "group:leave", scopeId);
    };
  }, [scopeType, scopeId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length]);

  const append = useCallback((message: ChatMessageData) => {
    setMessages((prev) => (prev.some((item) => item.id === message.id) ? prev : [...prev, message]));
  }, []);

  /** Sends over REST so the message is persisted even if realtime is down. */
  const deliver = useCallback(async (payload: { content?: string; kind?: string; resource?: { name: string; url: string; kind: string } }) => {
    setSending(true);
    setError("");
    try {
      const body = { ...payload, replyTo: replyTo?.id };
      const saved = scopeType === "channel"
        ? await communityApi.sendChannelMessage(scopeId, body)
        : await communityApi.sendGroupMessage(scopeId, body);
      append(saved);
      setReplyTo(null);
      return true;
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "The message could not be sent.");
      return false;
    } finally {
      setSending(false);
    }
  }, [append, replyTo?.id, scopeId, scopeType]);

  const pollForAi = useCallback(() => {
    let tries = 0;
    const tick = () => {
      if (tries >= 4) return;
      tries += 1;
      void load();
      window.setTimeout(tick, 4000);
    };
    window.setTimeout(tick, 3000);
  }, [load]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft("");
    const ok = await deliver({ content: text, kind: "text" });
    if (!ok) { setDraft(text); return; }
    if (/(^|[^\w])@(ai|tessa|nexora)\b/i.test(text)) pollForAi();
  };

  const createPoll = async () => {
    const options = pollOptions.map((option) => option.trim()).filter(Boolean);
    if (!pollQuestion.trim() || options.length < 2) return;
    try {
      const saved = scopeType === "channel"
        ? await communityApi.createChannelPoll(scopeId, { question: pollQuestion.trim(), options })
        : await communityApi.createGroupPoll(scopeId, { question: pollQuestion.trim(), options });
      append(saved);
      setPollQuestion("");
      setPollOptions(["", ""]);
      setShowPollForm(false);
    } catch (pollError) {
      setError(pollError instanceof Error ? pollError.message : "The poll could not be created.");
    }
  };

  async function sendDataUrl(dataUrl: string, kind: "image" | "voice", name: string) {
    setUploading(kind);
    try {
      const { url } = await mediaApi.uploadFile(dataUrl);
      await deliver({ kind, resource: { url, name, kind } });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "That attachment could not be uploaded.");
    } finally {
      setUploading(null);
    }
  }

  async function handleImage(file: File) {
    if (file.size > 4 * 1024 * 1024) { setError("Images must be smaller than 4 MB."); return; }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("That file could not be read."));
      reader.readAsDataURL(file);
    });
    await sendDataUrl(dataUrl, "image", file.name);
  }

  async function startRecording() {
    if (recording || uploading) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 800) { setError("That recording was too short."); return; }
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
        await sendDataUrl(dataUrl, "voice", `Voice note · ${seconds}s`);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    } catch {
      setError("Microphone access was blocked. Allow the microphone to send a voice note.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  const react = (message: ChatMessageData, emoji: string) => {
    const call = scopeType === "channel" ? communityApi.reactChannel(scopeId, message.id, emoji) : communityApi.reactGroup(scopeId, message.id, emoji);
    call.then(() => load()).catch(() => setError("Could not react"));
  };

  const vote = (message: ChatMessageData, index: number) => {
    const call = scopeType === "channel" ? communityApi.voteChannelPoll(scopeId, message.id, index) : communityApi.voteGroupPoll(scopeId, message.id, index);
    call.then(() => load()).catch(() => setError("Already voted or poll unavailable"));
  };

  const reportMessage = async (message: ChatMessageData) => {
    const reason = window.prompt("Report reason (harassment, spam, scam, inappropriate content…)") ?? "";
    if (!reason.trim()) return;
    await communityApi.report({ targetType: "message", targetId: message.id, reason: reason.trim() }).catch((reportError: Error) => setError(reportError.message));
    window.alert("Report submitted. Moderators will review it.");
  };

  const grouped = useMemo(() => messages, [messages]);

  return (
    <section
      className={
        fullScreen
          ? "fixed inset-0 z-50 flex h-[100dvh] flex-col overflow-hidden bg-[#efeae2] dark:bg-ink-950"
          : "flex h-[calc(100dvh-13rem)] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-mist-200 bg-mist-50/60 dark:border-ink-700 dark:bg-ink-950/60"
      }
      aria-label={title}
    >
      <header className="flex shrink-0 items-center gap-1.5 border-b border-mist-200 bg-white/95 px-2 py-2 backdrop-blur dark:border-ink-700 dark:bg-ink-900/95 sm:px-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className="rounded-full p-2 text-ink-700 transition hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800">
            <ChevronLeft size={20} />
          </button>
        )}
        <button
          type="button"
          onClick={onOpenProfile}
          disabled={!onOpenProfile}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-0.5 text-left transition enabled:hover:bg-mist-50 disabled:cursor-default dark:enabled:hover:bg-ink-800"
          aria-label={onOpenProfile ? `Open ${title} profile and members` : undefined}
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-extrabold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
            {title.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "#"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-ink-900 dark:text-white">{title}</span>
            {subtitle ? <span className="block truncate text-[11px] text-ink-700/70 dark:text-mist-200">{subtitle}</span> : null}
          </span>
        </button>
        {onOpenProfile && (
          <button type="button" onClick={onOpenProfile} aria-label="Group info and members" className="rounded-full p-2 text-ink-700 transition hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800">
            <Info size={18} />
          </button>
        )}
        {onlineNow !== null && (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden /> {onlineNow} online
          </span>
        )}
        {pinned.length > 0 && (
          <button
            type="button"
            className="flex max-w-[45%] items-center gap-1 truncate rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            onClick={() => setReplyTo(pinned[0])}
            title={pinned[0].content || pinned[0].resource?.name || "Pinned"}
          >
            <Pin size={11} aria-hidden /> <span className="truncate">{pinned[0].content || pinned[0].resource?.name || "Pinned"}</span>
          </button>
        )}
      </header>

      {error && (
        <p role="alert" className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
          {error}
        </p>
      )}

      <div className={`min-h-0 flex-1 overflow-y-auto px-2 py-3 sm:px-4 ${fullScreen ? "bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.035)_1px,transparent_0)] [background-size:18px_18px] dark:bg-ink-950" : ""}`}>
        {loading && <p className="px-2 text-sm text-ink-700/70 dark:text-mist-200">Loading messages…</p>}
        {!loading && grouped.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <EmptyState title="No messages yet" body="Be the first to say hello. Messages are saved and visible to everyone in this room." />
          </div>
        )}
        {grouped.map((message, index) => {
          const mine = Boolean(meId) && message.author.id === meId;
          const showDay = index === 0 || !sameDay(grouped[index - 1].createdAt, message.createdAt);
          const author = message.author;
          const isSystem = author.role === "admin" || author.username === "nexora_ai";
          return (
            <div key={message.id}>
              {showDay && (
                <p className="my-3 text-center text-[11px] font-semibold uppercase tracking-wide text-ink-700/50 dark:text-mist-200/60">{dayLabel(message.createdAt)}</p>
              )}
              <article className={`group mb-2 flex gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                {!mine && <Avatar name={author.displayName} src={author.avatar ?? undefined} size={30} />}
                <div className={`min-w-0 max-w-[82%] sm:max-w-[70%] ${mine ? "items-end text-right" : ""} flex flex-col`}>
                  {!mine && (
                    <p className="mb-0.5 flex items-center gap-1 px-1 text-[11px] font-semibold text-ink-700/80 dark:text-mist-200">
                      <span className="truncate">{isSystem ? "Nexora AI" : author.displayName}</span>
                      {(author.verified || isSystem) && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1 py-0.5 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900" title="Verified by Nexora">
                          <BadgeCheck size={15} aria-label="Verified by Nexora" />
                        </span>
                      )}
                      {isSystem && <Badge tone="brand">official</Badge>}
                    </p>
                  )}
                  <div
                    className={`rounded-2xl px-3 py-2 text-left text-sm shadow-sm ${
                      mine
                        ? "bg-brand-600 text-white dark:bg-brand-600"
                        : isSystem
                          ? "bg-brand-50 text-ink-900 ring-1 ring-brand-200 dark:bg-brand-950/50 dark:text-mist-100 dark:ring-brand-800"
                          : "bg-white text-ink-900 dark:bg-ink-800 dark:text-mist-100"
                    }`}
                  >
                    {message.replyTo && (
                      <p className="mb-1 flex items-center gap-1 text-[11px] opacity-80"><MessageSquareQuote size={11} aria-hidden /> Replying to a message</p>
                    )}
                    {message.kind === "image" && message.resource && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={message.resource.url} alt={message.resource.name || "Shared image"} className="mb-1 max-h-64 w-full rounded-xl object-cover" />
                    )}
                    {message.kind === "voice" && message.resource && (
                      <div className="mb-1 w-56 max-w-full">
                        <audio controls preload="metadata" src={message.resource.url} className="w-full" />
                        <p className="mt-1 text-[10px] opacity-70">{message.resource.name || "Voice note"}</p>
                      </div>
                    )}
                    {message.kind === "sticker" ? (
                      <p className="text-4xl leading-none">{message.content}</p>
                    ) : (
                      message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    )}
                    {message.resource && message.kind !== "image" && message.kind !== "voice" && (
                      <a href={message.resource.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs font-semibold underline">{message.resource.name}</a>
                    )}
                    {message.kind === "poll" && message.poll && (
                      <div className="mt-2 w-64 max-w-full">
                        <p className="flex items-center gap-1.5 text-sm font-bold"><Vote size={14} /> {message.poll.question}</p>
                        {message.poll.options.map((option, optionIndex) => {
                          const total = message.poll!.options.reduce((sum, entry) => sum + entry.votes, 0);
                          const chosen = Boolean(meId) && option.votedBy.includes(meId);
                          return (
                            <button
                              key={optionIndex}
                              onClick={() => vote(message, optionIndex)}
                              className={`mt-2 block w-full rounded-lg border px-3 py-2 text-left text-sm ${chosen ? "border-brand-500 bg-brand-50 text-ink-900 dark:bg-brand-950" : "border-mist-200 text-current dark:border-ink-600"}`}
                            >
                              {option.text} <span className="float-right font-semibold">{option.votes} · {total ? Math.round((option.votes / total) * 100) : 0}%</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <p className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-ink-700/50 dark:text-mist-200/60"}`}>
                      {clock(message.createdAt)}{message.pinned ? " · pinned" : ""}
                    </p>
                  </div>
                  <div className={`mt-1 flex flex-wrap items-center gap-1 ${mine ? "justify-end" : ""}`}>
                    {Object.entries(message.reactions).map(([emoji, users]) => (
                      <button key={emoji} onClick={() => react(message, emoji)} className="rounded-full border border-mist-200 px-1.5 py-0.5 text-[10px] dark:border-ink-700">{emoji} {users.length}</button>
                    ))}
                    <span className="flex gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                        <button key={emoji} onClick={() => react(message, emoji)} className="rounded-full px-1 text-[11px]" title="React" aria-label={`React ${emoji}`}>{emoji}</button>
                      ))}
                      <button onClick={() => setReplyTo(message)} className="rounded px-1 text-[10px] underline">Reply</button>
                      <button onClick={() => void reportMessage(message)} className="rounded px-1 text-[10px] text-red-600" aria-label="Report message"><Flag size={10} /></button>
                    </span>
                  </div>
                </div>
              </article>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {replyTo && (
        <div className="flex shrink-0 items-center gap-2 border-t border-mist-200 bg-white/80 px-3 py-1.5 text-xs dark:border-ink-700 dark:bg-ink-900/80">
          <MessageSquareQuote size={12} aria-hidden /> Replying to <strong>{replyTo.author.displayName}</strong>
          <button onClick={() => setReplyTo(null)} className="ml-auto text-brand-600 underline">Cancel</button>
        </div>
      )}

      {showPollForm && (
        <div className="shrink-0 space-y-2 border-t border-mist-200 bg-white/80 px-3 py-2 dark:border-ink-700 dark:bg-ink-900/80">
          <input value={pollQuestion} onChange={(event) => setPollQuestion(event.target.value)} placeholder="Poll question" className="w-full rounded-lg border border-mist-200 bg-white px-2 py-1.5 text-sm dark:border-ink-700 dark:bg-ink-950 dark:text-white" />
          {pollOptions.map((option, index) => (
            <input key={index} value={option} onChange={(event) => setPollOptions((current) => current.map((item, i) => (i === index ? event.target.value : item)))} placeholder={`Option ${index + 1}`} className="w-full rounded-lg border border-mist-200 bg-white px-2 py-1.5 text-sm dark:border-ink-700 dark:bg-ink-950 dark:text-white" />
          ))}
          <div className="flex gap-2">
            <button onClick={() => setPollOptions((current) => [...current, ""])} className="text-xs underline">Add option</button>
            <button onClick={() => void createPoll()} className="ml-auto rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">Create poll</button>
          </div>
        </div>
      )}

      {showStickers && (
        <div className="grid shrink-0 grid-cols-6 gap-1 border-t border-mist-200 bg-white/80 p-2 dark:border-ink-700 dark:bg-ink-900/80">
          {STICKERS.map((sticker) => (
            <button
              key={sticker}
              onClick={async () => { setShowStickers(false); await deliver({ content: sticker, kind: "sticker" }); }}
              className="rounded-lg py-1 text-2xl transition hover:bg-mist-100 dark:hover:bg-ink-800"
              aria-label={`Send sticker ${sticker}`}
            >
              {sticker}
            </button>
          ))}
        </div>
      )}

      <footer className="shrink-0 border-t border-mist-200 bg-white/95 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-ink-700 dark:bg-ink-900/95 sm:px-3">
        <div className="flex items-end gap-1">
          <button onClick={() => fileRef.current?.click()} aria-label="Send an image" className="rounded-full p-2 text-ink-700 transition hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800">
            {uploading === "image" ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={19} />}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleImage(file); event.target.value = ""; }}
          />
          <button onClick={() => setShowStickers((value) => !value)} aria-label="Send a sticker" className="rounded-full p-2 text-ink-700 transition hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"><Smile size={19} /></button>
          <button
            onClick={() => setDraft((value) => (value.startsWith("@AI ") ? value : `@AI ${value}`))}
            aria-label="Tag Nexora AI in your message"
            title="Ask Nexora AI in this room"
            className="rounded-full bg-sky-50 px-2 py-1.5 text-[11px] font-bold text-sky-700 transition hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
          >
            @AI
          </button>
          <button onClick={() => setShowPollForm((value) => !value)} aria-label="Create a poll" className="rounded-full p-2 text-ink-700 transition hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"><Vote size={18} /></button>
          <label htmlFor="chat-composer" className="sr-only">Message</label>
          <textarea
            id="chat-composer"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); }
            }}
            rows={1}
            placeholder={recording ? `Recording ${seconds}s… tap the square to send` : "Write a message…"}
            className="max-h-32 min-h-[2.5rem] flex-1 resize-none rounded-2xl border border-mist-200 bg-mist-50 px-3 py-2 text-base text-ink-900 placeholder:text-mist-300 focus:outline-none focus:ring-2 focus:ring-brand-200 dark:border-ink-700 dark:bg-ink-950 dark:text-white dark:placeholder:text-ink-600"
          />
          <button
            onClick={() => (recording ? stopRecording() : void startRecording())}
            disabled={uploading !== null}
            aria-label={recording ? "Stop recording" : "Record a voice note"}
            aria-pressed={recording}
            className={`rounded-full p-2 transition ${recording ? "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-300" : "text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"}`}
          >
            {uploading === "voice" ? <Loader2 size={18} className="animate-spin" /> : recording ? <Square size={16} /> : <Mic size={18} />}
          </button>
          <button
            onClick={() => void send()}
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="rounded-full bg-brand-600 p-2.5 text-white transition hover:bg-brand-500 disabled:bg-mist-200 disabled:text-mist-300 dark:disabled:bg-ink-800 dark:disabled:text-ink-600"
          >
            {sending ? <Loader2 size={18} className="animate-spin" /> : <SendHorizonal size={18} />}
          </button>
        </div>
        <p className="mt-1 hidden px-1 text-[10px] text-ink-700/50 dark:text-mist-200/50 sm:block">
          Enter sends · Shift+Enter adds a line · tag <strong>@AI</strong> for a quick answer from the verified Nexora AI account.
        </p>
      </footer>
    </section>
  );
}
