"use client";
import { fetchSpeech } from "./tutor";

/**
 * One place for spoken output.
 *
 * The server voice (OpenRouter TTS) is the nicest sounding option, but it needs
 * an API key and a TTS model — when either is missing the request fails and the
 * student hears nothing at all. So we always fall back to the browser's own
 * speech engine: if the platform voice cannot be fetched, the tutor still talks.
 */

let currentAudio: HTMLAudioElement | null = null;

/**
 * Every request bumps this counter. Anything that was already in flight when
 * the student pressed Stop compares its token and gives up quietly — otherwise
 * a slow fetch would start speaking again after the stop.
 */
let generation = 0;

export type SpeechOutcome = "server" | "browser" | "none" | "aborted";

function browserVoices() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

function pickVoice() {
  const voices = browserVoices();
  if (!voices.length) return null;
  const english = voices.filter((voice) => voice.lang?.toLowerCase().startsWith("en"));
  // Prefer current neural/natural OS voices before older robotic desktop voices.
  const natural = english.find((voice) => /natural|neural|enhanced|premium|aria|jenny|samantha|serena|moira|zira/i.test(voice.name));
  return natural ?? english.find((voice) => /google|microsoft|apple/i.test(voice.name)) ?? english[0] ?? voices[0];
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  // Chromium often populates installed voices asynchronously. Wait once for
  // that list so the fallback can select a higher quality voice when available.
  window.speechSynthesis.addEventListener("voiceschanged", () => window.speechSynthesis.getVoices(), { once: true });
}

export function browserCanSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function browserSpeak(text: string, onEnd?: () => void) {
  if (!browserCanSpeak()) return false;
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = 0.96;
    utterance.pitch = 1.04;
    utterance.volume = 1;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    // Some browsers pause the queue after returning from the background.
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeech() {
  generation += 1;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = "";
    currentAudio = null;
  }
  if (browserCanSpeak()) window.speechSynthesis.cancel();
}

/**
 * Speaks `text`, preferring the server voice. Returns which engine was used so
 * callers can tell the student what happened ("voice unavailable" etc.).
 */
export async function speakText(text: string, options: { signal?: AbortSignal; onEnd?: () => void } = {}): Promise<SpeechOutcome> {
  const clean = text.trim();
  if (!clean) return "none";
  stopSpeech();
  const token = generation;
  if (options.signal?.aborted) return "aborted";

  try {
    const blob = await fetchSpeech(clean);
    if (options.signal?.aborted || token !== generation) return "aborted";
    if (!blob.size) throw new Error("empty audio");
    const objectUrl = URL.createObjectURL(blob);
    const audio = new Audio(objectUrl);
    currentAudio = audio;
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("playback failed"));
      const stopWatcher = window.setInterval(() => {
        if (options.signal?.aborted) {
          window.clearInterval(stopWatcher);
          audio.pause();
          resolve();
        }
      }, 250);
      audio.onended = () => {
        window.clearInterval(stopWatcher);
        resolve();
      };
      void audio.play().catch(reject);
    });
    URL.revokeObjectURL(objectUrl);
    if (currentAudio === audio) currentAudio = null;
    if (token !== generation) return "aborted";
    options.onEnd?.();
    return options.signal?.aborted ? "aborted" : "server";
  } catch {
    if (options.signal?.aborted || token !== generation) return "aborted";
    return browserSpeak(clean, options.onEnd) ? "browser" : "none";
  }
}
