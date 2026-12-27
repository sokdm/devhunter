"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  CircleStop,
  FileText,
  History,
  Loader2,
  Menu,
  MessageSquarePlus,
  Mic,
  Paperclip,
  Phone,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { TUTOR_LEVELS, TUTOR_MODES, type ClientLesson, type QuizGrade } from "@nexora/shared";
import VoiceMode from "./voice-mode";
import { TutorMascot } from "./mascot";
import { browserCanSpeak, speakText, stopSpeech } from "@/lib/speech";
import {
  TutorApiError,
  humanizeJsonText,
  sanitizeLessonForDisplay,
  streamChat,
  streamLesson,
  transcribeAudio,
  tutorApi,
  type ChatMessageRecord,
  type ConversationSummary,
  type EntitlementResponse,
  type LessonDetail,
  type LessonResponse,
  type LessonStage,
  type TutorUsage,
  type UploadResponse,
} from "@/lib/tutor";
import { LessonView } from "./LessonRenderer";
import { RichText } from "./rich-text";

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  lessonId?: string;
  lesson?: ClientLesson;
  pending?: boolean;
  error?: boolean;
  attachments?: string[];
  createdAt?: string;
}

interface TutorModel {
  id: string;
  name?: string;
  provider?: string;
  summary?: string;
  premium: boolean;
  reasoning?: boolean;
  isDefault: boolean;
  available?: boolean;
}

interface Settings {
  mode: string;
  level: string;
  subject: string;
  depth: "quick" | "standard" | "deep";
  practiceMode: boolean;
  visual: boolean;
  model: string;
  readAloud: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  mode: "general",
  level: "standard",
  subject: "",
  depth: "standard",
  practiceMode: false,
  visual: true,
  model: "",
  readAloud: true,
};

const QUICK_ACTIONS = [
  { label: "Explain more simply", icon: Wand2, prompt: "Explain that again more simply, with a short everyday analogy." },
  { label: "Another example", icon: Sparkles, prompt: "Give me another worked example on the same topic." },
  { label: "Show it visually", icon: BookOpen, prompt: "Show this visually with a diagram or chart that makes the idea clear." },
  { label: "Test my knowledge", icon: Check, prompt: "Test my knowledge of this lesson with a short quiz." },
  { label: "Summarise", icon: FileText, prompt: "Summarise this lesson into a few key points I can revise." },
  { label: "Next topic", icon: ArrowUp, prompt: "What should I learn next after this topic? Teach me the next step." },
];

type TutorConnection = "checking" | "ready" | "signed_out" | "unreachable" | "ai_unconfigured";

const STAGE_COPY: Record<LessonStage, string> = {
  planning: "Choosing the best way to explain this…",
  drafting: "Writing the explanation, examples and visuals…",
  validating: "Checking the lesson structure…",
};

function loadStoredSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem("nexora-tutor-settings");
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      level: TUTOR_LEVELS.includes(parsed.level as never) ? String(parsed.level) : DEFAULT_SETTINGS.level,
      mode: TUTOR_MODES.includes(parsed.mode as never) ? String(parsed.mode) : DEFAULT_SETTINGS.mode,
      depth: parsed.depth === "quick" || parsed.depth === "deep" ? parsed.depth : "standard",
      // Only send a model the API could recognise; anything else (an old label,
      // a name with spaces) is dropped so the plan default is used instead.
      model: typeof parsed.model === "string" && /^[a-zA-Z0-9._:/@+-]{1,120}$/.test(parsed.model.trim()) ? parsed.model.trim() : "",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function TutorChat() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<string>("");
  const [sessionXp, setSessionXp] = useState(0);
  const [xpFlash, setXpFlash] = useState(0);
  const [error, setError] = useState("");
  const [upgradeHint, setUpgradeHint] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [entitlements, setEntitlements] = useState<EntitlementResponse | null>(null);
  const [usage, setUsage] = useState<TutorUsage | null>(null);
  const [models, setModels] = useState<TutorModel[]>([]);
  const [imageModel, setImageModel] = useState<{ id: string; name: string } | null>(null);
  const [connection, setConnection] = useState<TutorConnection>("checking");
  const [connectionDetail, setConnectionDetail] = useState("");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [showControls, setShowControls] = useState(false);
  const [showRail, setShowRail] = useState(false);
  const [railTab, setRailTab] = useState<"chats" | "lessons">("chats");
  const [history, setHistory] = useState<{ id: string; title: string; subject?: string; createdAt?: string; bookmarked: boolean; completed: boolean; bestScore: number | null }[]>([]);
  const [viewingLesson, setViewingLesson] = useState<LessonDetail | null>(null);
  const [uploads, setUploads] = useState<UploadResponse[]>([]);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const lessonCache = useRef<Map<string, LessonDetail>>(new Map());

  const features = entitlements?.features ?? {};
  const planName = entitlements?.name ?? "Free";
  // Every plan can pick a model; only the premium ones stay plan-gated.
  const canSelectModel = Boolean(features.manual_model_selection);
  const canUsePremiumModels = Boolean(features.premium_models);
  const canUpload = Boolean(features.uploads);
  const canQuiz = Boolean(features.quizzes);
  const canVisual = Boolean(features.visual_lessons);

  useEffect(() => {
    setSettings((current) => {
      const stored = loadStoredSettings();
      return { ...stored, model: current.model || stored.model };
    });
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem("nexora-tutor-settings", JSON.stringify(settings));
  }, [settings]);

  const refreshEntitlements = useCallback(async () => {
    try {
      const state = await tutorApi.entitlements();
      setEntitlements(state);
      setUsage({ used: state.usage.aiMessages, limit: state.limits.dailyAiMessages, remaining: state.remaining.aiMessages, plan: state.plan, planName: state.name, resetAt: state.resetAt });
      return true;
    } catch (entitlementError) {
      if (entitlementError instanceof TutorApiError && entitlementError.status === 401) setConnection("signed_out");
      /* otherwise keep the last known state */
      return false;
    }
  }, []);

  const refreshConversations = useCallback(async () => {
    const list = await tutorApi.conversations().catch(() => [] as ConversationSummary[]);
    setConversations(Array.isArray(list) ? list : []);
  }, []);

  const refreshHistory = useCallback(async () => {
    const data = await tutorApi.history({ limit: 24 }).catch(() => null);
    if (data) setHistory(data.items);
  }, []);

  const loadModels = useCallback(async () => {
    try {
      const data = await tutorApi.models();
      setModels(data.models ?? []);
      setImageModel(data.imageModel ?? null);
      setSettings((current) => ({
        ...current,
        model: current.model && data.models?.some((model) => model.id === current.model)
          ? current.model
          : data.models?.find((model) => model.isDefault)?.id ?? data.models?.[0]?.id ?? "",
      }));
      // The API answers 200 with an empty "configured" list when OpenRouter is
      // missing or rejected the key — that is the only AI-configuration signal.
      setConnection(data.source === "configured" && (data.models?.length ?? 0) === 0 ? "ai_unconfigured" : "ready");
      setConnectionDetail("");
    } catch (modelError) {
      const status = modelError instanceof TutorApiError ? modelError.status : 0;
      setConnection(status === 401 ? "signed_out" : "unreachable");
      setConnectionDetail(modelError instanceof Error ? modelError.message : "");
    }
  }, []);

  const retryConnection = useCallback(async () => {
    setConnection("checking");
    setConnectionDetail("");
    await Promise.all([loadModels(), refreshEntitlements()]);
  }, [loadModels, refreshEntitlements]);

  useEffect(() => {
    void refreshEntitlements();
    void refreshConversations();
    void refreshHistory();
    void loadModels();
  }, [refreshEntitlements, refreshConversations, refreshHistory, loadModels]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, stage]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(200, textareaRef.current.scrollHeight)}px`;
    }
  }, [input]);

  useEffect(() => () => {
    abortRef.current?.abort();
    audioRef.current?.pause();
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
  }, []);

  async function hydrateLesson(message: UiMessage) {
    if (!message.lessonId || message.lesson) return;
    const cached = lessonCache.current.get(message.lessonId);
    if (cached) {
      setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, lesson: sanitizeLessonForDisplay(cached.lesson) } : item)));
      return;
    }
    const detail = await tutorApi.lesson(message.lessonId).catch(() => null);
    if (!detail) return;
    lessonCache.current.set(message.lessonId, detail);
    setMessages((list) => list.map((item) => (item.id === message.id ? { ...item, lesson: sanitizeLessonForDisplay(detail.lesson) } : item)));
  }

  async function openConversation(id: string) {
    if (busy) abortRef.current?.abort();
    setConversationLoading(true);
    setShowRail(false);
    setError("");
    try {
      const data = await tutorApi.messages(id);
      setConversationId(id);
      const mapped: UiMessage[] = data.messages.map((message: ChatMessageRecord) => ({
        id: message.id,
        role: message.role,
        content: message.role === "assistant" ? humanizeJsonText(message.content) : message.content,
        lessonId: message.lessonId,
        createdAt: message.createdAt,
      }));
      setMessages(mapped);
      for (const message of mapped.filter((item) => item.role === "assistant" && item.lessonId).slice(-8)) {
        void hydrateLesson(message);
      }
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : "That conversation could not be opened.");
    } finally {
      setConversationLoading(false);
    }
  }

  function startNewChat() {
    abortRef.current?.abort();
    stopAudio();
    setMessages([]);
    setConversationId(undefined);
    setInput("");
    setError("");
    setUploads([]);
    setShowRail(false);
    setViewingLesson(null);
    if (typeof window !== "undefined") window.localStorage.removeItem("nexora-tutor-model");
  }

  async function deleteConversation(id: string) {
    await tutorApi.deleteConversation(id).catch(() => null);
    setConversations((list) => list.filter((item) => item.id !== id));
    if (conversationId === id) startNewChat();
  }

  async function renameConversation(id: string, current: string) {
    const next = window.prompt("Rename conversation", current);
    if (!next?.trim()) return;
    const result = await tutorApi.renameConversation(id, next.trim()).catch(() => null);
    if (result) setConversations((list) => list.map((item) => (item.id === id ? { ...item, title: result.title } : item)));
  }

  function stopAudio() {
    stopSpeech();
    audioRef.current = null;
    setSpeakingId(null);
  }

  async function speak(message: UiMessage) {
    if (speakingId === message.id) {
      stopAudio();
      return;
    }
    stopAudio();
    const text = humanizeJsonText(message.lesson?.plainText ?? message.content ?? "");
    if (!text.trim()) return;
    setError("");
    setSpeakingId(message.id);
    const outcome = await speakText(text, { onEnd: () => setSpeakingId(null) });
    if (outcome === "none") {
      setSpeakingId(null);
      setError(
        browserCanSpeak()
          ? "This device could not play the tutor's voice. Check the media volume and try again."
          : "This browser has no voice engine. The tutor's audio could not be played here.",
      );
    }
  }

  function stop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setStage("");
  }

  async function send(rawText?: string, options: { voice?: boolean } = {}) {
    const text = (rawText ?? input).trim();
    if (!text || busy) return;
    if (connection !== "ready") {
      setError(
        connection === "signed_out"
          ? "Sign in to ask Tessa a question — your lessons and progress are stored in your account."
          : connection === "ai_unconfigured"
            ? "The AI tutor is not ready on the server yet. An administrator needs to check the OpenRouter configuration."
            : connection === "checking"
              ? "Still connecting to the Nexora API. Please try again in a moment."
              : "The tutor cannot reach the Nexora API right now. Please try again shortly.",
      );
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError("");
    setUpgradeHint(false);
    setStage(options.voice ? "Listening complete — thinking…" : "Thinking…");
    setInput("");
    const attachmentNames = uploads.map((item) => item.name);
    const attachmentIds = uploads.map((item) => item.id);
    setUploads([]);

    const userMessage: UiMessage = {
      id: `local-user-${Date.now()}`,
      role: "user",
      content: text,
      attachments: attachmentNames,
    };
    const assistantId = `local-assistant-${Date.now()}`;
    setMessages((current) => [...current, userMessage, { id: assistantId, role: "assistant", content: "", pending: true }]);
    const body = {
      conversationId,
      message: text,
      mode: settings.mode,
      level: settings.level,
      subject: settings.subject.trim() || undefined,
      depth: settings.depth,
      practiceMode: settings.practiceMode || undefined,
      model: canSelectModel && /^[a-zA-Z0-9._:/@+-]{1,120}$/.test(settings.model) ? settings.model : undefined,
      attachmentIds: attachmentIds.length ? attachmentIds : undefined,
    };

    const replaceAssistant = (patch: Partial<UiMessage>) => {
      setMessages((current) => current.map((message) => (message.id === assistantId ? { ...message, ...patch } : message)));
    };
    // A talk turn must always be answered out loud. Every branch records the
    // text it produced here so the reply can be spoken once, whichever path won
    // (visual lesson, plain stream, or fallback after an error).
    let spokenReply = "";
    // Voice turns speak regardless of the read-aloud toggle: the student asked
    // by speaking, so they expect to hear the answer.
    const shouldSpeak = Boolean(options.voice) || settings.readAloud;

    try {
      if (settings.visual && canVisual) {
        // A degraded payload whose text is still JSON must never reach the
        // student; in that case we re-answer through the plain chat stream.
        let needsPlainAnswer = false;
        try {
          await streamLesson(body, {
            signal: controller.signal,
            onStage: (next, message) => setStage(message || STAGE_COPY[next] || "Working…"),
            onLesson: (payload: LessonResponse) => {
              const looksUnstructured = /^\s*[[{]/.test(payload.lesson.plainText ?? "");
              if (payload.degraded && looksUnstructured) {
                needsPlainAnswer = true;
                return;
              }
              replaceAssistant({
                pending: false,
                content: payload.lesson.plainText,
                lessonId: payload.lessonId,
                lesson: payload.lesson,
              });
              setConversationId(payload.conversationId);
              lessonCache.current.set(payload.lessonId, {
                lesson: payload.lesson,
                meta: {
                  id: payload.lessonId,
                  conversationId: payload.conversationId,
                  bookmarked: false,
                  completed: false,
                  completedBlocks: [],
                  quizScore: null,
                  degraded: payload.degraded,
                  plan: payload.plan ?? "free",
                  entitlements: { name: planName, features: {}, dailyVisualLessons: entitlements?.limits.dailyVisualLessons ?? 0 },
                },
                attempts: [],
              });
              spokenReply = payload.lesson.plainText;
              if (payload.degraded) setError("That answer came back without visuals, so it is shown as plain text.");
            },
          });
          if (needsPlainAnswer) {
            let plain = "";
            await streamChat({ ...body, channel: options.voice ? "voice" : "text" }, {
              signal: controller.signal,
              onText: (chunk) => {
                plain += chunk;
                replaceAssistant({ content: plain, pending: true });
              },
              onDone: (payload) => {
                replaceAssistant({ content: plain || "That explanation could not be shown, so I answered in words instead.", pending: false });
                spokenReply = plain || "That explanation could not be shown, so I answered in words instead.";
                if (payload.conversationId) setConversationId(payload.conversationId);
              },
            });
            if (!plain) replaceAssistant({ content: "Let me explain that again in plain words.", pending: false });
          }
        } catch (lessonError) {
          if (controller.signal.aborted) throw lessonError;
          const status = lessonError instanceof TutorApiError ? lessonError.status : 0;
          if (status === 403 || status === 429) throw lessonError;
          // Fall back to the classic conversational stream so the student still gets an answer.
          let streamed = "";
          await streamChat({ ...body, channel: options.voice ? "voice" : "text" }, {
            signal: controller.signal,
            onText: (chunk) => {
              streamed += chunk;
              replaceAssistant({ content: streamed, pending: true });
            },
            onDone: (payload) => {
              replaceAssistant({ content: streamed || "…", pending: false });
              spokenReply = streamed;
              if (payload.conversationId) setConversationId(payload.conversationId);
            },
          });
          if (!streamed) throw lessonError;
        }
      } else {
        let streamed = "";
        await streamChat({ ...body, channel: options.voice ? "voice" : "text" }, {
          signal: controller.signal,
          onText: (chunk) => {
            streamed += chunk;
            replaceAssistant({ content: streamed, pending: true });
          },
          onDone: (payload) => {
            replaceAssistant({ content: streamed || "…", pending: false });
            spokenReply = streamed;
            if (payload.conversationId) setConversationId(payload.conversationId);
            if (payload.xpAwarded) {
              setSessionXp((total) => total + (payload.xpAwarded ?? 0));
              setXpFlash(payload.xpAwarded);
              window.setTimeout(() => setXpFlash(0), 2200);
            }
          },
        });
      }
      setStage("");
      void refreshConversations();
      void refreshEntitlements();
      void refreshHistory();
    } catch (sendError) {
      if (controller.signal.aborted) {
        replaceAssistant({ pending: false, content: "Stopped." });
      } else {
        const message = sendError instanceof Error ? sendError.message : "The AI tutor could not answer.";
        const status = sendError instanceof TutorApiError ? sendError.status : 0;
        replaceAssistant({ pending: false, content: message, error: true });
        setError(message);
        if (status === 401) setConnection("signed_out");
        if (status === 403) setUpgradeHint(true);
        if (status === 502 && sendError instanceof TutorApiError) setConnection("unreachable");
      }
    } finally {
      setBusy(false);
      setStage("");
      abortRef.current = null;
      textareaRef.current?.focus();
    }
    // Whoever answered — lesson, plain stream or fallback — read the answer back.
    if (shouldSpeak && spokenReply.trim() && !controller.signal.aborted) {
      void speak({ id: assistantId, role: "assistant", content: spokenReply });
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    if (!canUpload) {
      setError("File uploads are not included in your plan. Upgrade to attach images or notes.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files).slice(0, 3)) {
        const uploaded = await tutorApi.upload(file);
        setUploads((current) => [...current.slice(0, 2), uploaded]);
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "That file could not be uploaded.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record audio.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 1200) { setTranscribing(false); return; }
        setTranscribing(true);
        void (async () => {
          try {
            const text = await transcribeAudio(blob);
            setTranscribing(false);
            await send(text, { voice: true });
          } catch (voiceError) {
            setTranscribing(false);
            setError(voiceError instanceof Error ? voiceError.message : "That recording could not be transcribed.");
          }
        })();
      };
      recorder.start(250);
      recorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      recordingTimerRef.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    } catch {
      setError("Microphone access was denied. Allow microphone access in your browser and try again.");
    }
  }

  function stopRecording() {
    if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = null;
    setRecording(false);
    setTranscribing(true);
    recorderRef.current?.stop();
    recorderRef.current = null;
  }

  function submitComposer(event: React.FormEvent) {
    event.preventDefault();
    void send();
  }

  function composeKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  async function openSavedLesson(id: string) {
    try {
      const detail = await tutorApi.lesson(id);
      const safe = { ...detail, lesson: sanitizeLessonForDisplay(detail.lesson) };
      lessonCache.current.set(id, safe);
      setViewingLesson(safe);
      setShowRail(false);
    } catch (lessonError) {
      setError(lessonError instanceof Error ? lessonError.message : "That lesson could not be opened.");
    }
  }

  async function toggleBookmark(message: UiMessage) {
    if (!message.lessonId) return;
    const detail = lessonCache.current.get(message.lessonId);
    const next = !(detail?.meta.bookmarked ?? false);
    const result = await tutorApi.progress(message.lessonId, { bookmarked: next }).catch((bookmarkError) => {
      setError(bookmarkError instanceof Error ? bookmarkError.message : "Bookmark could not be saved.");
      return null;
    });
    if (!result) return;
    setMessages((current) => current.map((item) => (item.id === message.id && item.lesson ? { ...item, lesson: item.lesson } : item)));
    if (detail) lessonCache.current.set(message.lessonId, { ...detail, meta: { ...detail.meta, bookmarked: result.bookmarked } });
    void refreshHistory();
    if (viewingLesson?.meta.id === message.lessonId) setViewingLesson({ ...viewingLesson, meta: { ...viewingLesson.meta, bookmarked: result.bookmarked } });
  }

  async function handleQuizGraded(message: UiMessage, grade: QuizGrade) {
    if (!message.lessonId) return;
    if (grade.passed) {
      await tutorApi.progress(message.lessonId, { completed: true }).catch(() => null);
      void refreshHistory();
    }
  }

  const activeModel = useMemo(() => models.find((model) => model.id === settings.model), [models, settings.model]);
  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-full min-h-[calc(100dvh-var(--app-nav,0px)-4rem)] min-w-0 flex-col md:-mx-6 md:-my-6 md:h-[calc(100dvh-8.5rem)] md:min-h-0 md:py-0">
      {/* Top bar */}
      <div className="flex shrink-0 items-center gap-2 border-b border-mist-200 bg-white/80 px-3 py-2 backdrop-blur dark:border-ink-700 dark:bg-ink-950/80 sm:px-4">
        <button type="button" onClick={() => setShowRail(true)} aria-label="Open conversations" className="rounded-lg p-2 text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800 lg:hidden">
          <Menu size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-bold text-ink-900 dark:text-white">
              {conversations.find((item) => item.id === conversationId)?.title ?? "New chat"}
            </p>
            <button
              type="button"
              onClick={() => setShowControls((value) => !value)}
              aria-label={`Open learning controls (${planName} plan)`}
              className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700 transition hover:bg-brand-100 dark:bg-brand-900/50 dark:text-brand-200 dark:hover:bg-brand-900"
            >
              {planName}
            </button>
          </div>
          <p className="truncate text-[11px] text-ink-700/60 dark:text-mist-200/70">
            {connection !== "ready"
              ? connection === "checking"
                ? "Connecting to the learning engine…"
                : "Tessa · visual learning engine"
              : usage
                ? `${usage.remaining} of ${usage.limit} AI messages left today`
                : "Tessa · visual learning engine"}
          </p>
        </div>
        {sessionXp > 0 && (
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 transition dark:bg-emerald-950/60 dark:text-emerald-300 ${xpFlash ? "scale-110 ring-2 ring-emerald-400" : ""}`}
            title="XP earned in this chat today (2 XP per question, capped daily)"
          >
            <Zap size={12} aria-hidden /> +{sessionXp} XP
          </span>
        )}
        <button
          type="button"
          onClick={() => setVoiceModeOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200"
          aria-label="Start hands-free voice mode"
        >
          <Phone size={14} aria-hidden /> <span className="hidden sm:inline">Voice mode</span>
        </button>
        <button type="button" onClick={() => setShowControls((value) => !value)} aria-expanded={showControls} className="inline-flex items-center gap-1.5 rounded-full border border-mist-200 px-2.5 py-1.5 text-xs font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
          <Settings2 size={14} aria-hidden /> <span className="hidden sm:inline">Learning controls</span>
        </button>
        <button type="button" onClick={startNewChat} className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-500">
          <Plus size={14} aria-hidden /> <span className="hidden sm:inline">New</span>
        </button>
      </div>

      {/* Controls drawer */}
      {showControls && (
        <div className="border-b border-mist-200 bg-mist-50/80 px-3 py-3 dark:border-ink-700 dark:bg-ink-900/60 sm:px-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-semibold text-ink-700 dark:text-mist-200">
              Explanation depth
              <select value={settings.depth} onChange={(event) => setSettings({ ...settings, depth: event.target.value as Settings["depth"] })}
                className="mt-1 w-full rounded-lg border border-mist-200 bg-white px-2.5 py-1.5 text-sm font-normal dark:border-ink-700 dark:bg-ink-950 dark:text-white">
                <option value="quick">Quick — just the essentials</option>
                <option value="standard">Standard — balanced lesson</option>
                <option value="deep">Deep — full walkthrough</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-ink-700 dark:text-mist-200">
              Learning level
              <select value={settings.level} onChange={(event) => setSettings({ ...settings, level: event.target.value })}
                className="mt-1 w-full rounded-lg border border-mist-200 bg-white px-2.5 py-1.5 text-sm font-normal capitalize dark:border-ink-700 dark:bg-ink-950 dark:text-white">
                {TUTOR_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-ink-700 dark:text-mist-200">
              Tutor mode
              <select value={settings.mode} onChange={(event) => setSettings({ ...settings, mode: event.target.value })}
                className="mt-1 w-full rounded-lg border border-mist-200 bg-white px-2.5 py-1.5 text-sm font-normal capitalize dark:border-ink-700 dark:bg-ink-950 dark:text-white">
                {TUTOR_MODES.map((mode) => <option key={mode} value={mode}>{mode.replace("_", " ")}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-ink-700 dark:text-mist-200">
              Subject (optional)
              <input value={settings.subject} onChange={(event) => setSettings({ ...settings, subject: event.target.value })} placeholder="e.g. Chemistry"
                className="mt-1 w-full rounded-lg border border-mist-200 bg-white px-2.5 py-1.5 text-sm font-normal dark:border-ink-700 dark:bg-ink-950 dark:text-white" />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Toggle checked={settings.visual} disabled={!canVisual} onChange={(value) => setSettings({ ...settings, visual: value })} label="Visual lessons" />
            <Toggle checked={settings.practiceMode} disabled={!canQuiz} onChange={(value) => setSettings({ ...settings, practiceMode: value })} label="Practice & quizzes" />
            <Toggle checked={settings.readAloud} onChange={(value) => setSettings({ ...settings, readAloud: value })} label="Read answers aloud" />
            {models.length > 0 && (
              canSelectModel ? (
                <label className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-ink-700 dark:text-mist-200">
                  AI model
                  <select
                    value={settings.model || models.find((model) => model.isDefault)?.id || models[0].id}
                    onChange={(event) => setSettings({ ...settings, model: event.target.value })}
                    className="max-w-[13rem] rounded-lg border border-mist-200 bg-white px-2 py-1 text-xs font-normal dark:border-ink-700 dark:bg-ink-950 dark:text-white"
                  >
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name}{model.reasoning ? " · reasoning" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-mist-200 px-2.5 py-1 text-[11px] font-semibold text-ink-700 dark:border-ink-700 dark:text-mist-200">
                  {models.find((model) => model.isDefault)?.name ?? "Assigned model"}
                  <span className="rounded-full bg-brand-50 px-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-700 dark:bg-brand-950/60 dark:text-brand-200">Go to change</span>
                </span>
              )
            )}
          </div>
          {models.length > 0 && (
            <p className="mt-2 text-[11px] text-ink-700/60 dark:text-mist-200/70">
              {canSelectModel
                ? `Choose the model for this lesson. Diagrams, maths, charts and animations are built by Nexora either way${imageModel ? `, and ${imageModel.name} draws the lesson illustration` : ""}.`
                : `The ${planName} plan uses ${models.find((model) => model.isDefault)?.name ?? "an assigned model"} automatically. Diagrams, maths, charts and animations are still included — model choice unlocks on Go.`}
            </p>
          )}
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1">
        {/* Conversation rail */}
        <aside className={`${showRail ? "fixed inset-0 z-50 flex" : "hidden"} lg:static lg:z-auto lg:flex lg:w-64 lg:shrink-0`} aria-label="Conversations">
          {showRail && <button type="button" aria-label="Close conversations" onClick={() => setShowRail(false)} className="absolute inset-0 bg-ink-950/50 lg:hidden" />}
          <div className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-mist-200 bg-white dark:border-ink-700 dark:bg-ink-950 lg:w-full lg:max-w-none lg:bg-white/60 lg:dark:bg-ink-950/60">
            <div className="flex items-center justify-between gap-2 border-b border-mist-100 px-3 py-2.5 dark:border-ink-800 lg:hidden">
              <p className="text-sm font-bold text-ink-900 dark:text-white">Your learning</p>
              <button type="button" onClick={() => setShowRail(false)} aria-label="Close" className="rounded-lg p-1.5 hover:bg-mist-100 dark:hover:bg-ink-800"><X size={16} /></button>
            </div>
            <div className="flex gap-1 p-2">
              <button type="button" onClick={() => setRailTab("chats")} aria-pressed={railTab === "chats"} className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${railTab === "chats" ? "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200" : "text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"}`}>
                Chats
              </button>
              <button type="button" onClick={() => { setRailTab("lessons"); void refreshHistory(); }} aria-pressed={railTab === "lessons"} className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${railTab === "lessons" ? "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200" : "text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"}`}>
                Saved lessons
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
              {railTab === "chats" ? (
                <>
                  <button type="button" onClick={startNewChat} className="mb-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 dark:text-brand-200 dark:hover:bg-brand-950/40">
                    <MessageSquarePlus size={15} aria-hidden /> New chat
                  </button>
                  {conversations.length === 0 && <p className="px-2 py-3 text-xs text-ink-700/60 dark:text-mist-200/70">Your conversations will appear here.</p>}
                  <ul className="space-y-0.5">
                    {conversations.map((conversation) => (
                      <li key={conversation.id} className="group flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void openConversation(conversation.id)}
                          className={`flex-1 truncate rounded-lg px-2.5 py-2 text-left text-sm transition ${conversationId === conversation.id ? "bg-mist-100 font-semibold text-ink-900 dark:bg-ink-800 dark:text-white" : "text-ink-700 hover:bg-mist-50 dark:text-mist-200 dark:hover:bg-ink-900"}`}
                          title={conversation.title}
                        >
                          {conversation.title}
                        </button>
                        <button type="button" onClick={() => void renameConversation(conversation.id, conversation.title)} aria-label={`Rename ${conversation.title}`} className="hidden rounded p-1 text-ink-700/50 hover:text-ink-900 group-hover:block dark:text-mist-200/60 dark:hover:text-white">
                          <RotateCcw size={12} />
                        </button>
                        <button type="button" onClick={() => void deleteConversation(conversation.id)} aria-label={`Delete ${conversation.title}`} className="hidden rounded p-1 text-ink-700/50 hover:text-red-600 group-hover:block dark:text-mist-200/60 dark:hover:text-red-300">
                          <Trash2 size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="px-2 py-2 text-[11px] text-ink-700/60 dark:text-mist-200/70">
                    <History size={11} className="mr-1 inline" aria-hidden /> {entitlements?.limits.historyDays === 3650 ? "All time" : `Last ${entitlements?.limits.historyDays ?? 3} days`}
                  </p>
                  {history.length === 0 && <p className="px-2 py-3 text-xs text-ink-700/60 dark:text-mist-200/70">Lessons you generate are saved here.</p>}
                  <ul className="space-y-1">
                    {history.map((item) => (
                      <li key={item.id}>
                        <button type="button" onClick={() => void openSavedLesson(item.id)} className="w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-mist-50 dark:hover:bg-ink-900">
                          <span className="line-clamp-2 block text-sm font-medium text-ink-900 dark:text-white">{item.title}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-ink-700/60 dark:text-mist-200/70">
                            {item.subject && <span>{item.subject}</span>}
                            {item.completed && <span className="text-emerald-600 dark:text-emerald-300">· completed</span>}
                            {item.bestScore !== null && <span>· best {item.bestScore}%</span>}
                            {item.bookmarked && <span>· saved</span>}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div className="border-t border-mist-100 px-3 py-2.5 text-[10px] text-ink-700/60 dark:border-ink-800 dark:text-mist-200/70">
              <Link href="/dashboard" className="hover:text-brand-600">Dashboard</Link> ·{" "}
              <Link href="/tutor/classic" className="hover:text-brand-600">Classic voice session</Link> · lessons persist
            </div>
          </div>
        </aside>

        {/* Conversation column */}
        <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-ink-950">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-5xl px-3 pb-8 pt-3 text-[13px] leading-relaxed sm:px-5 sm:pt-4 sm:text-sm">
              {connection !== "ready" && connection !== "checking" && (
                <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
                  {connection === "signed_out" ? (
                    <>
                      <p className="text-sm font-semibold">Sign in to use the AI tutor</p>
                      <p className="mt-0.5 text-xs">
                        Lessons, quizzes and progress are saved to your account.{" "}
                        <Link href="/login" className="font-semibold underline underline-offset-2">Sign in</Link>
                        {" or "}
                        <Link href="/register" className="font-semibold underline underline-offset-2">create an account</Link>.
                      </p>
                    </>
                  ) : connection === "ai_unconfigured" ? (
                    <>
                      <p className="text-sm font-semibold">The AI tutor is not ready on the server</p>
                      <p className="mt-0.5 text-xs">
                        The API is reachable but OpenRouter is not answering. Check <code>OPENROUTER_API_KEY</code> and the API service logs.
                      </p>
                      <button type="button" onClick={() => void retryConnection()} className="mt-2 rounded-full border border-amber-300 px-3 py-1 text-[11px] font-semibold hover:bg-amber-100 dark:border-amber-800 dark:hover:bg-amber-950/60">
                        Check again
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold">Nexora can&apos;t reach its API right now</p>
                      <p className="mt-0.5 text-xs">
                        {connectionDetail || "The API did not respond."}{" "}
                        If you manage this deployment, make sure the API service is running and that the web service has{" "}
                        <code>API_URL</code> set to the API&apos;s public URL, then restart it.
                      </p>
                      <button type="button" onClick={() => void retryConnection()} className="mt-2 rounded-full border border-amber-300 px-3 py-1 text-[11px] font-semibold hover:bg-amber-100 dark:border-amber-800 dark:hover:bg-amber-950/60">
                        Try again
                      </button>
                    </>
                  )}
                </div>
              )}

              {!hasMessages && (
                <div className="py-6 sm:py-12">
                  <div className="mx-auto max-w-lg text-center">
                    <TutorMascot size={104} className="mx-auto sm:h-[120px] sm:w-[120px]" />
                    <h1 className="mt-2 text-xl font-extrabold tracking-tight text-ink-900 dark:text-white sm:text-2xl">What are we learning today?</h1>
                    <p className="mx-auto mt-1.5 max-w-md text-[13px] text-ink-700 dark:text-mist-200 sm:text-sm">
                      Ask any academic question. Tessa builds a structured, visual lesson with worked examples, diagrams, simulations and a knowledge check — then stays with you for follow-ups.
                    </p>
                  </div>
                  <div className="mx-auto mt-4 max-w-2xl space-y-2 sm:mt-5">
                    {[
                      { icon: BookOpen, label: "Learn something", prompt: "Explain photosynthesis for my biology exam, with a labelled diagram." },
                      { icon: Sparkles, label: "Practise with a quiz", prompt: "Give me a practice quiz on solving quadratic equations." },
                      { icon: FileText, label: "Upload my notes", prompt: "Summarise my attached notes into a revision lesson." },
                    ].map((action) => (
                      <button
                        key={action.label}
                        type="button"
                        onClick={() => { if (action.label === "Upload my notes") fileInputRef.current?.click(); else void send(action.prompt); }}
                        className="flex w-full items-center gap-3 rounded-xl border border-mist-200 bg-white px-3.5 py-3 text-left transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-ink-700 dark:bg-ink-900 dark:hover:border-brand-700 dark:hover:bg-brand-950/20"
                      >
                        <action.icon size={17} className="text-brand-600 dark:text-brand-300" aria-hidden />
                        <span className="text-sm font-semibold text-ink-900 dark:text-white">{action.label}</span>
                        <ChevronDown size={15} className="ml-auto -rotate-90 text-ink-700/40 dark:text-mist-200/50" aria-hidden />
                      </button>
                    ))}
                  </div>
                  <div className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-1.5">
                    {["Explain Newton's third law", "Balance a chemistry equation", "How does a for-loop work?", "Causes of the First World War"].map((suggestion) => (
                      <button key={suggestion} type="button" onClick={() => void send(suggestion)} className="rounded-full border border-mist-200 px-2.5 py-1 text-[11px] font-medium text-ink-700 transition hover:border-brand-300 hover:text-brand-700 dark:border-ink-700 dark:text-mist-200 dark:hover:border-brand-700">
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {conversationLoading && <p className="py-4 text-center text-sm text-ink-700/70 dark:text-mist-200">Loading conversation…</p>}

              {messages.map((message) => (
                <div key={message.id} className={`group py-3 ${message.role === "user" ? "flex justify-end" : ""}`}>
                  {message.role === "user" ? (
                    <div className="max-w-[85%]">
                      <div className="rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2.5 text-[0.9375rem] leading-relaxed text-white shadow-sm">
                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                      </div>
                      {message.attachments?.length ? (
                        <div className="mt-1 flex flex-wrap justify-end gap-1">
                          {message.attachments.map((name) => (
                            <span key={name} className="inline-flex items-center gap-1 rounded-full bg-mist-100 px-2 py-0.5 text-[10px] font-medium text-ink-700 dark:bg-ink-800 dark:text-mist-200">
                              <Paperclip size={9} aria-hidden /> {name}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <div className="mb-1.5 flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-[10px] font-bold text-white">T</span>
                        <span className="text-xs font-bold text-ink-900 dark:text-white">Tessa</span>
                      </div>

                      {message.pending && !message.content && !message.lesson ? (
                        <div className="space-y-2" aria-live="polite">
                          <div className="flex items-center gap-2 text-sm text-ink-700 dark:text-mist-200"><Loader2 size={14} className="animate-spin" aria-hidden /> {stage || "Thinking…"}</div>
                          <div className="h-3 w-3/4 animate-pulse rounded-full bg-mist-100 dark:bg-ink-800" />
                          <div className="h-3 w-2/3 animate-pulse rounded-full bg-mist-100 dark:bg-ink-800" />
                          <div className="h-14 w-full animate-pulse rounded-xl bg-mist-100 dark:bg-ink-800" />
                        </div>
                      ) : message.lesson ? (
                        <LessonView
                          lesson={message.lesson}
                          lessonId={message.lessonId}
                          onFollowUp={(prompt) => void send(prompt)}
                          onQuizGraded={(grade) => void handleQuizGraded(message, grade)}
                          onBookmark={features.bookmarks ? () => void toggleBookmark(message) : undefined}
                          bookmarked={lessonCache.current.get(message.lessonId ?? "")?.meta.bookmarked}
                        />
                      ) : message.error ? (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                          {message.content}
                        </div>
                      ) : (
                        <RichText>{message.content}</RichText>
                      )}

                      {!message.pending && (
                        <div className="mt-2 flex items-center gap-1.5">
                          <button type="button" onClick={() => void speak(message)} aria-label={speakingId === message.id ? "Stop reading aloud" : "Read this answer aloud"} aria-pressed={speakingId === message.id}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                              speakingId === message.id
                                ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/60 dark:text-brand-200"
                                : "border-mist-200 text-ink-700 hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800"
                            }`}>
                            {speakingId === message.id ? <VolumeX size={13} aria-hidden /> : <Volume2 size={13} aria-hidden />}
                            {speakingId === message.id ? "Stop" : "Listen"}
                          </button>
                          {message.lessonId && (
                            <button type="button" onClick={() => void openSavedLesson(message.lessonId!)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-mist-200 px-2.5 py-1 text-[11px] font-semibold text-ink-700 transition hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
                              <BookOpen size={13} aria-hidden /> Open lesson
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {busy && messages.some((message) => message.pending) && (
                <div className="flex items-center gap-2 py-1 text-xs text-ink-700/70 dark:text-mist-200" aria-live="polite">
                  <Loader2 size={13} className="animate-spin" aria-hidden /> {stage || "Working…"}
                </div>
              )}

              {error && (
                <div role="alert" className="my-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
                  <p>{error}</p>
                  {upgradeHint && (
                    <p className="mt-1 text-xs">
                      This feature is not included in the <strong>{planName}</strong> plan. Ask an administrator to upgrade your account to unlock richer lessons.
                    </p>
                  )}
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer */}
          <div className="z-20 shrink-0 border-t border-mist-200 bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur dark:border-ink-700 dark:bg-ink-950/95 sm:px-6 md:static md:z-auto md:pb-3">
            <div className="mx-auto w-full max-w-5xl">
              {hasMessages && (
                <div className="mb-1.5 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {QUICK_ACTIONS.filter((action) => action.label !== "Test my knowledge" || canQuiz).map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      disabled={busy || connection !== "ready"}
                      onClick={() => void send(action.prompt)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-mist-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-700 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-50 dark:border-ink-700 dark:bg-ink-900 dark:text-mist-200 dark:hover:border-brand-700"
                    >
                      <action.icon size={11} aria-hidden /> {action.label}
                    </button>
                  ))}
                </div>
              )}

              {uploads.length > 0 && (
                <div className="mb-1.5 flex flex-wrap gap-1.5">
                  {uploads.map((upload) => (
                    <span key={upload.id} className="inline-flex items-center gap-1.5 rounded-lg border border-mist-200 bg-mist-50 px-2 py-1 text-[11px] font-medium text-ink-800 dark:border-ink-700 dark:bg-ink-900 dark:text-mist-100">
                      <Paperclip size={10} aria-hidden /> {upload.name}
                      <button type="button" onClick={() => setUploads((current) => current.filter((item) => item.id !== upload.id))} aria-label={`Remove ${upload.name}`} className="text-ink-700/60 hover:text-red-600"><X size={10} /></button>
                    </span>
                  ))}
                </div>
              )}

              <form onSubmit={submitComposer} className="rounded-2xl border border-mist-200 bg-white p-1.5 shadow-sm focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100 dark:border-ink-700 dark:bg-ink-900 dark:focus-within:border-brand-700 dark:focus-within:ring-brand-950">
                <div className="flex items-end gap-1.5">
                  <div className="flex items-center gap-0.5 pb-0.5">
                    <button type="button" onClick={() => (canUpload ? fileInputRef.current?.click() : setError("File uploads are not included in your plan."))} aria-label="Attach a file"
                      className="rounded-full p-2 text-ink-700 transition hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800">
                      {uploading ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Plus size={19} aria-hidden />}
                    </button>
                    <input ref={fileInputRef} type="file" accept=".txt,.md,.csv,.json,image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(event) => void handleFiles(event.target.files)} />
                  </div>
                  <label htmlFor="tutor-composer" className="sr-only">Ask the AI tutor</label>
                  <textarea
                    id="tutor-composer"
                    ref={textareaRef}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={composeKeyDown}
                    rows={1}
                    placeholder={
                      recording
                        ? "Listening… tap the mic to stop"
                        : transcribing
                          ? "Transcribing your voice…"
                          : connection === "signed_out"
                            ? "Sign in to ask Tessa a question"
                            : connection === "unreachable"
                              ? "Waiting for the Nexora API…"
                              : connection === "checking"
                                ? "Connecting…"
                                : "Ask Tessa…"
                    }
                    className="max-h-48 min-h-[2.75rem] flex-1 resize-none bg-transparent px-1 py-3 text-sm leading-6 text-ink-900 placeholder:text-mist-300 focus:outline-none dark:text-white dark:placeholder:text-ink-600 sm:text-[15px]"
                  />
                  <div className="flex items-center gap-0.5 pb-0.5">
                    <button
                      type="button"
                      onClick={() => (recording ? stopRecording() : void startRecording())}
                      aria-label={recording ? "Stop recording" : "Speak your question"}
                      aria-pressed={recording}
                      disabled={transcribing}
                      className={`rounded-full p-2 transition ${recording ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-300" : "text-ink-700 hover:bg-mist-100 dark:text-mist-200 dark:hover:bg-ink-800"} disabled:opacity-50`}
                    >
                      {transcribing ? <Loader2 size={18} className="animate-spin" aria-hidden /> : recording ? <Square size={16} aria-hidden /> : <Mic size={18} aria-hidden />}
                    </button>
                    {busy ? (
                      <button type="button" onClick={stop} aria-label="Stop generating" className="ml-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-ink-900 text-white transition hover:bg-ink-800 dark:bg-white dark:text-ink-950">
                        <CircleStop size={17} aria-hidden />
                      </button>
                    ) : (
                      <button type="submit" disabled={!input.trim() || transcribing || connection !== "ready"} aria-label="Send message"
                        className="ml-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-500 disabled:bg-mist-200 disabled:text-mist-300 dark:disabled:bg-ink-800 dark:disabled:text-ink-600">
                        <ArrowUp size={18} aria-hidden />
                      </button>
                    )}
                  </div>
                </div>
                {recording && <p className="px-2 pb-1 text-[11px] font-semibold text-red-600 dark:text-red-300">Recording {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")} — tap the square to send</p>}
              </form>
              <p className="mt-1.5 hidden px-1 text-center text-[10px] text-ink-700/50 dark:text-mist-200/50 sm:block">
                Tessa teaches, never does assessed work for you. Voice transcription uses OpenRouter; check important answers against your textbook.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Saved lesson overlay */}
      {viewingLesson && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={viewingLesson.lesson.title}>
          <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-lift dark:bg-ink-950 sm:rounded-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-mist-200 px-4 py-3 dark:border-ink-700">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink-900 dark:text-white">{viewingLesson.lesson.title}</p>
                <p className="text-[11px] text-ink-700/60 dark:text-mist-200/70">
                  {viewingLesson.attempts.length ? `Best attempt ${Math.max(...viewingLesson.attempts.map((attempt) => attempt.percentage))}%` : "Not attempted yet"}
                  {viewingLesson.meta.completed ? " · completed" : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {viewingLesson.meta.conversationId && (
                  <button type="button" onClick={() => { const id = viewingLesson.meta.conversationId; setViewingLesson(null); void openConversation(id); }}
                    className="rounded-full border border-mist-200 px-2.5 py-1 text-[11px] font-semibold text-ink-700 hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800">
                    Open chat
                  </button>
                )}
                <button type="button" onClick={() => setViewingLesson(null)} aria-label="Close lesson" className="rounded-full p-2 hover:bg-mist-100 dark:hover:bg-ink-800"><X size={16} /></button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <LessonView
                lesson={viewingLesson.lesson}
                lessonId={viewingLesson.meta.id}
                onFollowUp={(prompt) => { setViewingLesson(null); void send(prompt); }}
                onBookmark={features.bookmarks ? (next) => {
                  void tutorApi.progress(viewingLesson.meta.id, { bookmarked: next }).then((result) => {
                    setViewingLesson({ ...viewingLesson, meta: { ...viewingLesson.meta, bookmarked: result.bookmarked } });
                    void refreshHistory();
                  }).catch(() => null);
                } : undefined}
                bookmarked={viewingLesson.meta.bookmarked}
                onQuizGraded={() => { void refreshHistory(); }}
              />
            </div>
          </div>
        </div>
      )}

      {activeModel?.premium && !features.premium_models && (
        <p className="sr-only">Premium models require a higher plan.</p>
      )}

      <VoiceMode
        open={voiceModeOpen}
        conversationId={conversationId}
        settings={{
          mode: settings.mode,
          level: settings.level,
          subject: settings.subject,
          depth: settings.depth,
          practiceMode: settings.practiceMode,
          model: canSelectModel && /^[a-zA-Z0-9._:/@+-]{1,120}$/.test(settings.model) ? settings.model : undefined,
        }}
        onConversationId={(next) => { setConversationId(next); void refreshHistory(); }}
        onExchange={(userText, assistantText) => {
          setMessages((current) => [
            ...current,
            { id: `voice-user-${Date.now()}`, role: "user", content: userText },
            { id: `voice-assistant-${Date.now()}`, role: "assistant", content: assistantText },
          ]);
        }}
        onClose={() => {
          setVoiceModeOpen(false);
          if (conversationId) void openConversation(conversationId).catch(() => undefined);
        }}
      />
    </div>
  );
}

function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
        checked
          ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/40 dark:text-brand-200"
          : "border-mist-200 text-ink-700 hover:bg-mist-50 dark:border-ink-700 dark:text-mist-200 dark:hover:bg-ink-800"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <span className={`flex h-3.5 w-6 items-center rounded-full p-0.5 transition ${checked ? "bg-brand-600" : "bg-mist-300 dark:bg-ink-600"}`}>
        <span className={`h-2.5 w-2.5 rounded-full bg-white transition-transform ${checked ? "translate-x-2.5" : ""}`} />
      </span>
      {label}
    </button>
  );
}
