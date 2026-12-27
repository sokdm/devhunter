"use client";
import { useEffect, useRef, useState } from "react";
import { CLIENT_API_BASE, fetchWithSession } from "@/lib/api-base";
import Link from "next/link";
import { AppShell } from "@/components/layout";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui";
import { Bot, Mic, MicOff, Send, Square, UserRound } from "lucide-react";
import { TUTOR_MODES, TUTOR_LEVELS } from "@nexora/shared";

const API_URL = CLIENT_API_BASE;
interface ChatMessage { id?: string; role: "user" | "assistant"; content: string }
interface TutorModel { id: string; name?: string; contextLength?: number; premium: boolean; isDefault: boolean }

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithSession(`${API_URL}${path}`, { headers: { "Content-Type": "application/json" }, ...init });
  const j = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { message?: string } };
  if (!res.ok || j.success === false) throw new Error(j.error?.message ?? `Request failed (${res.status})`);
  return j.data as T;
}

export default function ClassicTutorPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState("general");
  const [level, setLevel] = useState("standard");
  const [subject, setSubject] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<{ id: string; title: string; mode: string }[]>([]);
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining: number } | null>(null);
  const [configured, setConfigured] = useState(true);
  const [tutorUnavailable, setTutorUnavailable] = useState(false);
  const [models, setModels] = useState<TutorModel[]>([]);
  const [model, setModel] = useState<string>(() => (typeof window === "undefined" ? "" : window.localStorage.getItem("nexora-tutor-model") ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceSession, setVoiceSession] = useState(false);
  const voiceSessionRef = useRef(false);
  const turnControllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioQueueRef = useRef<Promise<void>>(Promise.resolve());
  const micStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const phrasePendingRef = useRef(false);
  const transcribingRef = useRef(false);
  const requestSessionRef = useRef(false);
  const suppressMicRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const voiceDetectedRef = useRef(false);
  const silenceMsRef = useRef(0);
  const activeSpeakingRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiJson<{ conversations: { id: string; title: string; mode: string }[] }>("/tutor/conversations").then((d) => setConversations(Array.isArray(d) ? d as never : d.conversations ?? [])).catch(() => {});
    apiJson<{ used: number; limit: number; remaining: number }>("/tutor/usage").then(setUsage).catch(() => {});
    apiJson<{ models: TutorModel[]; source: "openrouter" | "configured" }>("/tutor/models").then((d) => {
      setModels(d.models);
      setConfigured(d.source === "openrouter" || d.models.length > 0);
      setTutorUnavailable(d.source === "configured" && d.models.length === 0);
      setModel((current) => current && d.models.some((m) => m.id === current) ? current : (d.models.find((m) => m.isDefault)?.id ?? d.models[0]?.id ?? ""));
    }).catch(() => { setConfigured(false); setTutorUnavailable(true); });
    return () => { voiceSessionRef.current = false; turnControllerRef.current?.abort(); audioRef.current?.pause(); micStreamRef.current?.getTracks().forEach((track) => track.stop()); if (vadTimerRef.current !== null) window.clearInterval(vadTimerRef.current); void audioContextRef.current?.close(); };
  }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  function stopAudio() {
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.src = "";
    audioRef.current = null;
    setSpeaking(false);
  }
  function interruptTurn() {
    turnControllerRef.current?.abort();
    turnControllerRef.current = null;
    stopAudio();
    audioQueueRef.current = Promise.resolve();
    setBusy(false);
  }

  async function speakChunk(text: string, signal: AbortSignal) {
    const response = await fetchWithSession(`${API_URL}/tutor/speech`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }), signal,
    });
    if (!response.ok) throw new Error("Tessa could not generate speech. Check the OpenRouter TTS model and voice settings.");
    const audio = new Audio(URL.createObjectURL(await response.blob()));
    audioRef.current = audio;
    activeSpeakingRef.current = true; setSpeaking(true);
    try {
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error("Tessa's audio could not be played."));
        signal.addEventListener("abort", () => { audio.pause(); resolve(); }, { once: true });
        void audio.play().catch(reject);
      });
    } finally {
      URL.revokeObjectURL(audio.src);
      if (audioRef.current === audio) audioRef.current = null;
      if (!turnControllerRef.current || turnControllerRef.current.signal === signal) { activeSpeakingRef.current = false; setSpeaking(false); }
      if (voiceSessionRef.current && !activeSpeakingRef.current && !turnControllerRef.current && !transcribingRef.current) {
        suppressMicRef.current = false;
        const stream = micStreamRef.current;
        if (stream && recorderRef.current?.state !== "recording") startRecordingSegment(stream);
      }
    }
  }

  async function send(channel: "text" | "voice" = "text", spokenText?: string) {
    const text = (spokenText ?? input).trim();
    if (!text) return;
    if (channel === "voice") {
      turnControllerRef.current?.abort();
      turnControllerRef.current = null;
      stopAudio();
      activeSpeakingRef.current = false;
      suppressMicRef.current = true;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      audioQueueRef.current = Promise.resolve();
    } else interruptTurn();
    const controller = new AbortController();
    turnControllerRef.current = controller;
    setBusy(true); setError("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    try {
      const res = await fetchWithSession(`${API_URL}/tutor/messages/stream`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text, mode, level, subject: subject || undefined, channel, model: model || undefined }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error("AI tutor is unavailable. Check that OpenRouter is configured on the API.");
      const reader = res.body.getReader(); const decoder = new TextDecoder();
      let assistantText = ""; let pending = ""; let eventBuffer = "";
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      const enqueueSpeech = (sentence: string) => {
        const clean = sentence.trim();
        if (channel === "voice" && clean) audioQueueRef.current = audioQueueRef.current.then(() => speakChunk(clean, controller.signal)).catch((e) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Tessa speech failed"); });
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        eventBuffer += decoder.decode(value, { stream: true });
        const events = eventBuffer.split("\n\n"); eventBuffer = events.pop() ?? "";
        for (const event of events) {
          const line = event.split("\n").find((part) => part.startsWith("data:"));
          if (!line) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const chunk = JSON.parse(payload) as { text?: string; done?: boolean; conversationId?: string };
            if (chunk.text) {
              assistantText += chunk.text; pending += chunk.text;
              setMessages((m) => { const copy = [...m]; copy[copy.length - 1] = { role: "assistant", content: assistantText }; return copy; });
              const match = pending.match(/^([\s\S]*?[.!?](?:[\"'’)]*)\s+)/);
              if (match) { enqueueSpeech(match[1]); pending = pending.slice(match[1].length); }
              else if (pending.length > 800) {
                const splitAt = pending.lastIndexOf(" ", 800);
                if (splitAt > 200) { enqueueSpeech(pending.slice(0, splitAt)); pending = pending.slice(splitAt + 1); }
              }
            }
            if (chunk.done && chunk.conversationId) setConversationId(chunk.conversationId);
          } catch { /* ignore */ }
        }
      }
      enqueueSpeech(pending);
      await audioQueueRef.current;
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Tutor request failed"); }
    finally { if (turnControllerRef.current === controller) { turnControllerRef.current = null; setBusy(false); } }
  }

  function stopVoiceSession() {
    requestSessionRef.current = false;
    voiceSessionRef.current = false; setVoiceSession(false);
    setListening(false); interruptTurn();
    voiceDetectedRef.current = false; silenceMsRef.current = 0; phrasePendingRef.current = false;
    transcribingRef.current = false; suppressMicRef.current = false; activeSpeakingRef.current = false;
    if (vadTimerRef.current !== null) window.clearInterval(vadTimerRef.current);
    vadTimerRef.current = null;
    recorderRef.current?.stop();
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    void audioContextRef.current?.close(); audioContextRef.current = null; analyserRef.current = null;
  }
  function startRecordingSegment(stream: MediaStream) {
    if (!voiceSessionRef.current || suppressMicRef.current || transcribingRef.current || recorderRef.current?.state === "recording") return;
    const recorder = new MediaRecorder(stream);
    recordingChunksRef.current = [];
    recorder.ondataavailable = (event) => { if (event.data.size) recordingChunksRef.current.push(event.data); };
    recorder.onstop = () => {
      const audio = new Blob(recordingChunksRef.current, { type: recorder.mimeType || "audio/webm" });
      recordingChunksRef.current = [];
      if (!phrasePendingRef.current) return;
      phrasePendingRef.current = false;
      if (audio.size < 1000) return;
      transcribingRef.current = true;
      void (async () => {
        try {
          suppressMicRef.current = true;
          const res = await fetchWithSession(`${API_URL}/tutor/transcribe`, { method: "POST", headers: { "Content-Type": audio.type || "audio/webm" }, body: audio });
          const payload = await res.json().catch(() => ({})) as { data?: { text?: string }; error?: { message?: string } };
          if (!res.ok || !payload.data?.text) throw new Error(payload.error?.message ?? "OpenRouter could not transcribe that audio.");
          await send("voice", payload.data.text);
        } catch (e) { if (voiceSessionRef.current) setError(e instanceof Error ? e.message : "Speech transcription failed"); }
        finally {
          transcribingRef.current = false;
          if (voiceSessionRef.current && !turnControllerRef.current && !activeSpeakingRef.current) {
            suppressMicRef.current = false;
            const activeStream = micStreamRef.current;
            if (activeStream) startRecordingSegment(activeStream);
          }
        }
      })();
    };
    recorderRef.current = recorder;
    recorder.start(250);
  }
  async function toggleVoiceSession() {
    if (voiceSessionRef.current || requestSessionRef.current) { stopVoiceSession(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setError("This browser cannot capture audio for the OpenRouter voice tutor."); return; }
    requestSessionRef.current = true;
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { requestSessionRef.current = false; setError("Microphone access was denied. Allow microphone access and try again."); return; }
    if (!requestSessionRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
    micStreamRef.current = stream;
    voiceSessionRef.current = true; setVoiceSession(true); setListening(true); setError("");
    try {
      const context = new AudioContext();
      await context.resume();
      const analyser = context.createAnalyser(); analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      audioContextRef.current = context; analyserRef.current = analyser;
      startRecordingSegment(stream);
      const samples = new Uint8Array(analyser.fftSize);
      vadTimerRef.current = window.setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        let power = 0;
        for (const sample of samples) { const value = (sample - 128) / 128; power += value * value; }
        const rms = Math.sqrt(power / samples.length);
        if (suppressMicRef.current || transcribingRef.current || activeSpeakingRef.current) return;
        if (rms > 0.035) { voiceDetectedRef.current = true; silenceMsRef.current = 0; }
        else if (voiceDetectedRef.current) silenceMsRef.current += 100;
        if (voiceDetectedRef.current && silenceMsRef.current >= 900 && !phrasePendingRef.current) {
          phrasePendingRef.current = true; voiceDetectedRef.current = false; silenceMsRef.current = 0;
          if (recorderRef.current?.state === "recording") recorderRef.current.stop();
        }
      }, 100);
    } catch { requestSessionRef.current = false; stream.getTracks().forEach((track) => track.stop()); voiceSessionRef.current = false; setVoiceSession(false); setError("Could not start microphone capture."); setListening(false); }
    requestSessionRef.current = false;
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Talk with Tessa — continuous voice session</h1>
            <p className="text-sm text-ink-700/75 dark:text-mist-200">The original hands-free voice experience, kept alongside the new visual learning engine. Tessa listens, answers aloud and stops when you speak over her.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/tutor" className="rounded-full border border-mist-200 px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-mist-100 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">← Visual learning engine</Link>
            <Badge tone={!tutorUnavailable ? "green" : "amber"}>{tutorUnavailable ? "OpenRouter not configured" : "OpenRouter ready"}</Badge>
          </div>
        </div>
        {tutorUnavailable && <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">Tessa needs the server&apos;s OpenRouter API key. Configure <code>OPENROUTER_API_KEY</code> on the Nexora API service.</p>}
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
          {messages.length === 0 && <p className="text-sm text-ink-700/75 dark:text-mist-200">Start a voice session and say, &quot;Hi Tessa, can you explain photosynthesis?&quot; You can interrupt her while she is speaking.</p>}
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
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { void toggleVoiceSession(); }} disabled={tutorUnavailable} className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white ${voiceSession ? "bg-red-600" : "bg-brand-600"}`} aria-pressed={voiceSession}>
                {voiceSession ? <MicOff size={17} /> : <Mic size={17} />} {voiceSession ? "End voice session" : "Start voice session"}
              </button>
              {speaking && <button onClick={interruptTurn} className="flex items-center gap-2 rounded-full bg-mist-100 px-4 py-2.5 text-sm font-semibold dark:bg-ink-800"><Square size={15} /> Interrupt Tessa</button>}
              {listening && <span className="self-center text-sm text-ink-700/70 dark:text-mist-200">Listening for you...</span>}
            </div>
            <p className="text-xs text-ink-700/60 dark:text-mist-200">Student speech is transcribed by OpenRouter and Tessa&apos;s replies use ElevenLabs through OpenRouter. Headphones help prevent Tessa&apos;s voice from being picked up as your interruption.</p>
            <form onSubmit={(e) => { e.preventDefault(); send(voiceSessionRef.current ? "voice" : "text"); }} className="flex gap-2">
              <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" aria-label="Ask the AI tutor" className="flex-1" />
              <Button type="submit" disabled={busy || !input.trim()}><Send size={16} /> Send</Button>
            </form>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
