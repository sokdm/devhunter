"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchSpeech, streamChat, transcribeAudio } from "@/lib/tutor";
import { browserSpeak, stopSpeech } from "@/lib/speech";
import { TutorMascot } from "./mascot";
import { Headphones, Loader2, Mic, MicOff, PhoneOff, Sparkles, Volume2 } from "lucide-react";

type Phase = "connecting" | "listening" | "thinking" | "speaking" | "error";

const SPEECH_RMS = 0.02;
const SILENCE_RMS = 0.012;
const SILENCE_MS = 900;      // pause that ends the student's turn
const MIN_SPEECH_MS = 350;   // ignore coughs and clicks
const BARGE_IN_MS = 300;     // sustained speech while TTS plays = interruption
const MAX_UTTERANCE_MS = 60_000;

export interface VoiceSettings {
  mode: string;
  level: string;
  subject?: string;
  depth: string;
  practiceMode?: boolean;
  model?: string;
}

interface Props {
  open: boolean;
  conversationId?: string;
  settings: VoiceSettings;
  onConversationId: (id: string) => void;
  onExchange: (userText: string, assistantText: string) => void;
  onClose: () => void;
}

/** Markdown and lesson scaffolding sound terrible out loud — flatten to prose. */
function forSpeech(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#*_>`|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);
}

/**
 * ChatGPT-style voice mode: hands-free, natural turn-taking.
 *
 * - The microphone stays open so the student can simply talk.
 * - When they stop, the clip is transcribed and sent to Tessa.
 * - Tessa's answer is spoken out loud.
 * - If the student starts talking while she is speaking, playback stops
 *   immediately (barge-in) and their new turn is captured.
 */
export default function VoiceMode({ open, conversationId, settings, onConversationId, onExchange, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>("connecting");
  const [caption, setCaption] = useState("");
  const [reply, setReply] = useState("");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const phaseRef = useRef<Phase>("connecting");
  const mutedRef = useRef(false);

  const speechStartRef = useRef(0);
  const lastLoudRef = useRef(0);
  const loudSinceRef = useRef(0);
  const heardSpeechRef = useRef(false);
  const conversationRef = useRef(conversationId);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { conversationRef.current = conversationId; }, [conversationId]);

  const level = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return 0;
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let index = 0; index < data.length; index += 1) {
      const value = (data[index] - 128) / 128;
      sum += value * value;
    }
    return Math.sqrt(sum / data.length);
  }, []);

  const stopAudio = useCallback(() => {
    stopSpeech();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    }
  }, []);

  const startListeningRef = useRef<() => void>(() => undefined);

  const beginUtterance = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || !window.MediaRecorder) return;
    recorderRef.current?.state === "recording" && recorderRef.current.stop();
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
    recorder.start(250);
    recorderRef.current = recorder;
    heardSpeechRef.current = false;
    speechStartRef.current = 0;
    lastLoudRef.current = 0;
    setPhase("listening");
  }, []);

  const finishUtterance = useCallback(async () => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (!recorder || recorder.state !== "recording") return;
    setPhase("thinking");

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" }));
      recorder.stop();
    });
    if (blob.size < 2000) {
      startListeningRef.current();
      return;
    }

    try {
      const text = await transcribeAudio(blob);
      if (!text.trim()) { startListeningRef.current(); return; }
      setCaption(text);
      const controller = new AbortController();
      abortRef.current = controller;
      let answer = "";
      const body = {
        conversationId: conversationRef.current,
        message: text,
        mode: settings.mode as never,
        level: settings.level as never,
        subject: settings.subject?.trim() || undefined,
        depth: settings.depth as never,
        practiceMode: settings.practiceMode || undefined,
        model: settings.model || undefined,
        channel: "voice" as const,
      };
      await streamChat(body, {
        signal: controller.signal,
        onText: (chunk) => { answer += chunk; },
        onDone: (payload) => {
          if (payload.conversationId) {
            conversationRef.current = payload.conversationId;
            onConversationId(payload.conversationId);
          }
        },
      });
      if (controller.signal.aborted) return;
      const spoken = forSpeech(answer);
      if (!spoken) { startListeningRef.current(); return; }
      setReply(spoken);
      onExchange(text, answer);
      await speak(spoken, controller.signal);
    } catch (turnError) {
      if ((turnError as Error)?.name === "AbortError") return;
      setError(turnError instanceof Error ? turnError.message : "That turn could not be completed.");
      setPhase("error");
    }
  }, [onConversationId, onExchange, settings]);

  const speak = useCallback(async (text: string, signal: AbortSignal) => {
    setPhase("speaking");
    try {
      const blob = await fetchSpeech(text);
      if (signal.aborted) return;
      const audio = new Audio(URL.createObjectURL(blob));
      audioRef.current = audio;
      await audio.play();
      await new Promise<void>((resolve) => {
        audio.onended = () => resolve();
        audio.onerror = () => resolve();
        const check = window.setInterval(() => {
          if (signal.aborted) { clearInterval(check); audio.pause(); resolve(); }
        }, 250);
        audio.onended = () => { clearInterval(check); resolve(); };
      });
      if (!signal.aborted) {
        URL.revokeObjectURL(audio.src);
        startListeningRef.current();
      }
    } catch {
      if (signal.aborted) return;
      // No server voice configured or the audio could not be fetched: use the
      // browser's own speech engine so the conversation still works hand-free.
      const spoken = browserSpeak(text, () => { if (!signal.aborted) startListeningRef.current(); });
      if (!spoken) {
        setError("This device could not play the tutor's voice.");
        startListeningRef.current();
      }
    }
  }, []);

  /** barge-in: the student spoke over Tessa, drop playback and take the turn */
  const interrupt = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopAudio();
    beginUtterance();
  }, [beginUtterance, stopAudio]);

  const loop = useCallback(() => {
    const tick = () => {
      rafRef.current = window.requestAnimationFrame(tick);
      if (mutedRef.current) return;
      const rms = level();
      const now = performance.now();
      const current = phaseRef.current;

      if (current === "speaking") {
        if (rms > SPEECH_RMS * 1.4) {
          if (!loudSinceRef.current) loudSinceRef.current = now;
          else if (now - loudSinceRef.current > BARGE_IN_MS) {
            loudSinceRef.current = 0;
            interrupt();
          }
        } else loudSinceRef.current = 0;
        return;
      }

      if (current !== "listening") return;

      if (rms > SPEECH_RMS) {
        if (!speechStartRef.current) speechStartRef.current = now;
        lastLoudRef.current = now;
        if (now - speechStartRef.current > MIN_SPEECH_MS) heardSpeechRef.current = true;
      }

      const started = speechStartRef.current;
      if (heardSpeechRef.current && started) {
        if (lastLoudRef.current && now - lastLoudRef.current > SILENCE_MS) {
          speechStartRef.current = 0;
          lastLoudRef.current = 0;
          void finishUtterance();
          return;
        }
        if (now - started > MAX_UTTERANCE_MS) {
          speechStartRef.current = 0;
          void finishUtterance();
        }
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [finishUtterance, interrupt, level]);

  useEffect(() => { startListeningRef.current = beginUtterance; }, [beginUtterance]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const context = new AudioCtor();
        const source = context.createMediaStreamSource(stream);
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        ctxRef.current = context;
        analyserRef.current = analyser;
        setPhase("listening");
        beginUtterance();
        loop();
      } catch {
        if (!cancelled) {
          setError("Microphone access was blocked. Allow the microphone, then reopen voice mode.");
          setPhase("error");
        }
      }
    })();
    return () => {
      cancelled = true;
      abortRef.current?.abort();
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      recorderRef.current?.state === "recording" && recorderRef.current.stop();
      recorderRef.current = null;
      stopAudio();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      void ctxRef.current?.close().catch(() => undefined);
      ctxRef.current = null;
      analyserRef.current = null;
    };
  }, [open, beginUtterance, loop, stopAudio]);

  useEffect(() => {
    if (open) return;
    setCaption("");
    setReply("");
    setError("");
    setPhase("connecting");
  }, [open]);

  if (!open) return null;

  const status =
    phase === "connecting" ? "Connecting…"
      : phase === "listening" ? "Listening — just talk"
        : phase === "thinking" ? "Thinking…"
          : phase === "speaking" ? "Speaking — talk to interrupt"
            : "Something went wrong";

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink-950/95 px-6 text-center text-white backdrop-blur">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/50">
        <Sparkles size={14} aria-hidden /> Tessa · voice mode
      </div>

      <div className="relative grid h-40 w-40 place-items-center">
        <span className={`absolute inset-0 rounded-full bg-brand-500/20 ${phase === "listening" ? "animate-ping" : ""}`} aria-hidden />
        <span className="absolute inset-6 rounded-full bg-brand-500/30" aria-hidden />
        <span className="absolute inset-0 grid place-items-center" aria-hidden={phase !== "listening"}>
          <TutorMascot size={136} className="opacity-90" label="" />
        </span>
        <span className="relative grid h-24 w-24 place-items-center rounded-full bg-brand-600/85 text-white shadow-lg backdrop-blur">
          {phase === "thinking" ? <Loader2 size={34} className="animate-spin" />
            : phase === "speaking" ? <Volume2 size={34} />
              : phase === "error" ? <Headphones size={34} />
                : <Mic size={34} />}
        </span>
      </div>

      <p role="status" className="text-lg font-semibold">{status}</p>

      <div className="max-h-[28vh] w-full max-w-lg space-y-2 overflow-y-auto text-sm">
        {caption && (
          <p className="rounded-2xl bg-white/10 px-4 py-2 text-left"><span className="mr-1 text-white/50">You:</span>{caption}</p>
        )}
        {reply && (
          <p className="rounded-2xl bg-brand-600/30 px-4 py-2 text-left"><span className="mr-1 text-white/60">Tessa:</span>{reply}</p>
        )}
        {error && <p role="alert" className="rounded-2xl bg-red-950/70 px-4 py-2 text-left text-red-200">{error}</p>}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => setMuted((value) => !value)}
          aria-pressed={muted}
          className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          aria-label={muted ? "Unmute microphone" : "Mute microphone"}
        >
          {muted ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
        <button
          onClick={() => { abortRef.current?.abort(); stopAudio(); onClose(); }}
          className="flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 font-semibold text-white transition hover:bg-red-500"
        >
          <PhoneOff size={18} /> End voice mode
        </button>
      </div>
      <p className="max-w-sm text-xs text-white/45">
        Hands-free: speak, pause, and Tessa answers out loud. Start talking while she speaks to cut her off.
      </p>
    </div>
  );
}
