import env from "../config/env.js";
import { serviceUnavailable } from "../utils/response.js";

/** OpenRouter gateway foundation (Prompt 1). Tutoring features land in later
 *  prompts; this guard prevents fake AI responses from shipping. */
export function isAiConfigured() {
  return Boolean(env.OPENROUTER_API_KEY);
}
export function assertAiConfigured() {
  if (!isAiConfigured()) throw serviceUnavailable("AI tutoring is not configured yet (OpenRouter API key missing).");
}
export async function chatCompletion(messages: { role: "system" | "user" | "assistant"; content: string }[]) {
  assertAiConfigured();
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "X-Title": "Nexora" },
    body: JSON.stringify({ model: env.OPENROUTER_MODEL, messages }),
  });
  if (!res.ok) throw serviceUnavailable(`AI gateway returned ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return json.choices?.[0]?.message?.content ?? "";
}
