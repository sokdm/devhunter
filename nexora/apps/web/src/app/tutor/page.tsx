"use client";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui";
import { Bot, Mic, MicOff, Send, Square, UserRound } from "lucide-react";
import { TUTOR_MODES, TUTOR_LEVELS } from "@nexora/shared";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
interface ChatMessage { id?: string; role: "user" | "assistant"; content: string }
interface TutorModel { id: string; name?: string; contextLength?: number; premium: boolean; isDefault: boolean }

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { credentials: "include", headers: { "Content-Type": "application/json" }, ...init });
  const j = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { message?: string } };
  if (!res.ok || j.success === false) throw new Error(j.error?.message ?? `Request failed (${res.status})`);
  return j.data as T;
}

declare global {
  interface Window {
    webkitSpeechRecognition?: new () => SpeechRecognition;
    SpeechRecognition?: new () => SpeechRecognition;
  }
}
interface SpeechRecognition extends EventTarget {
  continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: Event) => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
}
interface SpeechRecognitionResultList { length: number; [index: number]: { isFinal: boolean; [index: number]: { transcript: string } } }

export default function TutorPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState("general");
  const [level, setLevel] = useState("standard");
  const [subject, setSubject] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<{ id: string; title: string; mode: string }[]>([]);
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining: number } | null>(null);
  const [configured, setConfigured] = useState(true);
  const [models, setModels] = useState<TutorModel[]>([]);
  const [model, setModel] = useState<string>(() => (typeof window === "undefined" ? "" : window.localStorage.getItem("nexora-tutor-model") ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState("");
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiJson<{ conversations: { id: string; title: string; mode: string }[] }>("/tutor/conversations").then((d) => setConversations(Array.isArray(d) ? d as never : d.conversations ?? [])).catch(() => {});
    apiJson<{ used: number; limit: number; remaining: number }>("/tutor/usage").then(setUsage).catch(() => {});
    apiJson<{ models: TutorModel[] }>("/tutor/models").then((d) => {
      setModels(d.models);
      setConfigured(d.models.length > 0);
      setModel((current) => current && d.models.some((m) => m.id === current) ? current : (d.models.find((m) => m.isDefault)?.id ?? d.models[0]?.id ?? ""));
    }).catch(() => setConfigured(false));
    const loadVoices = () => setVoices(window.speechSynthesis ? window.speechSynthesis.getVoices() : []);
    loadVoices(); window.speechSynthesis?.addEventListener?.("voiceschanged", loadVoices);
  }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voice = voices.find((v) => v.name === voiceName);
    if (voice) utter.voice = voice;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  }
  function stopSpeaking() { window.speechSynthesis?.cancel(); setSpeaking(false); }

  async function send(channel: "text" | "voice" = "text") {
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true); setError("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    try {
      const res = await fetch(`${API_URL}/tutor/messages/stream`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text, mode, level, subject: subject || undefined, channel, model: model || undefined }),
      });
      if (!res.ok || !res.body) throw new Error("AI tutor is unavailable. Check that OpenRouter is configured on the API.");
      const reader = res.body.getReader(); const decoder = new TextDecoder();
      let assistantText = "";
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const line of decoder.decode(value, { stream: true }).split("\n")) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const chunk = JSON.parse(payload) as { text?: string; done?: boolean; conversationId?: string };
            if (chunk.text) { assistantText += chunk.text; setMessages((m) => { const copy = [...m]; copy[copy.length - 1] = { role: "assistant", content: assistantText }; return copy; }); }
            if (chunk.done && chunk.conversationId) setConversationId(chunk.conversationId);
          } catch { /* ignore */ }
        }
      }
      if (channel === "voice" && assistantText) speak(assistantText);
    } catch (e) { setError(e instanceof Error ? e.message : "Tutor request failed"); } finally { setBusy(false); }
  }

  function toggleMic() {
    if (listening) { recognitionRef.current?.stop(); return; }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) { setError("Voice input is not supported in this browser. Try Chrome or Edge, or type your question."); return; }
    const rec = new Ctor();
    rec.continuous = false; rec.interimResults = true; rec.lang = "en-US";
    rec.onresult = (event) => {
      let finalText = "";
      for (let i = 0; i < event.results.length; i++) if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
      if (finalText) setInput(finalText.trim());
    };
    rec.onerror = () => setError("Microphone access was denied or speech could not be recognised. Check browser permissions, then try again.");
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { setError("Could not start the microphone."); setListening(false); }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">AI Tutor</h1>
            <p className="text-sm text-ink-700/75 dark:text-mist-200">Explains step by step — never just the answer. All requests pass through the Nexora backend.</p>
          </div>
          <Badge tone={configured ? "green" : "amber"}>{configured ? "AI online" : "AI not configured"}</Badge>
        </div>
        {!configured && <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">The AI tutor needs an OpenRouter API key on the server. Set <code>OPENROUTER_API_KEY</code> in the API environment to enable it.</p>}
        {usage && <p className="text-xs text-ink-700/70 dark:text-mist-200">AI usage today: {usage.used}/{usage.limit} messages ({usage.remaining} remaining)</p>}
        <Card>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="model">AI model</Label>
              <Select id="model" value={model} disabled={!configured || models.length === 0} onChange={(e) => { setModel(e.target.value); window.localStorage.setItem("nexora-tutor-model", e.target.value); }}>
                {models.map((m) => <option key={m.id} value={m.id}>{m.name ?? m.id}{m.premium ? " ★ Premium" : ""}{m.isDefault ? " (default)" : ""}</option>)}
              </Select>
              <p className="mt-1 text-xs text-ink-700/60 dark:text-mist-200">Premium models are available to everyone for now; they will be locked to free users once plans launch.</p>
            </div>
            <div><Label htmlFor="mode">Tutor mode</Label><Select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>{TUTOR_MODES.map((m) => <option key={m} value={m}>{m.replace("_", " ")}</option>)}</Select></div>
            <div><Label htmlFor="level">Explanation level</Label><Select id="level" value={level} onChange={(e) => setLevel(e.target.value)}>{TUTOR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</Select></div>
            <div><Label htmlFor="subject">Subject (optional)</Label><Input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Mathematics" /></div>
          </div>
          {conversations.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {conversations.map((c) => <button key={c.id} onClick={async () => { setConversationId(c.id); const d = await apiJson<{ messages: ChatMessage[] }>(`/tutor/conversations/${c.id}/messages`).catch(() => null); if (d) setMessages(d.messages); }} className="rounded-full bg-mist-100 px-3 py-1.5 text-xs font-semibold dark:bg-ink-800">{c.title}</button>)}
            </div>
          )}
        </Card>
        <Card className="space-y-4">
          {messages.length === 0 && <p className="text-sm text-ink-700/75 dark:text-mist-200">Try: “Explain photosynthesis like I am 12” or “Help me solve x + 5 = 12 step by step.”</p>}
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">{m.role === "user" ? <UserRound size={17} /> : <Bot size={17} />}</span>
              <p className={`max-w-2xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${m.role === "user" ? "bg-brand-600 text-white" : "bg-mist-100 dark:bg-ink-800"}`}>{m.content || "…"}</p>
            </div>
          ))}
          {busy && <p className="text-sm text-ink-700/70 dark:text-mist-200">Thinking…</p>}
          <div ref={bottomRef} />
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
          <div className="space-y-3 border-t border-mist-200 pt-4 dark:border-ink-700">
            {voices.length > 0 && (
              <div><Label htmlFor="voice">Voice</Label><Select id="voice" value={voiceName} onChange={(e) => setVoiceName(e.target.value)}><option value="">Browser default</option>{voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}</Select></div>
            )}
            <div className="flex flex-wrap gap-2">
              <button onClick={toggleMic} className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white ${listening ? "bg-red-600" : "bg-brand-600"}`} aria-pressed={listening}>
                {listening ? <MicOff size={17} /> : <Mic size={17} />} {listening ? "Listening… tap to stop" : "Speak"}
              </button>
              {speaking && <button onClick={stopSpeaking} className="flex items-center gap-2 rounded-full bg-mist-100 px-4 py-2.5 text-sm font-semibold dark:bg-ink-800"><Square size={15} /> Stop voice</button>}
              <Button onClick={() => send("voice")} disabled={busy}>Ask by voice</Button>
            </div>
            <p className="text-xs text-ink-700/60 dark:text-mist-200">Voice uses your browser&apos;s built-in speech recognition and text-to-speech (a speech → AI → speech pipeline). It is not a realtime voice model; you speak, pause, and hear the reply.</p>
            <form onSubmit={(e) => { e.preventDefault(); send("text"); }} className="flex gap-2">
              <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" aria-label="Ask the AI tutor" className="flex-1" />
              <Button type="submit" disabled={busy || !input.trim()}><Send size={16} /> Send</Button>
            </form>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
