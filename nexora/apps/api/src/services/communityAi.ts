import { Types } from "mongoose";
import { ChatMessage } from "../models/ChatMessage.js";
import { isAiConfigured } from "./aiService.js";
import { chatCompletion } from "./aiService.js";
import { ensureNexoraAi } from "./nxAiUser.js";
import { getIo } from "./realtime.js";
import { logger } from "../config/logger.js";
import type { Scope } from "./chatService.js";

const MENTION = /(^|[^\w])@(ai|tessa|nexora)\b/i;
const COOLDOWN_MS = 20_000;

export function mentionsAi(content: string) {
  return MENTION.test(content);
}

/**
 * Answers an "@AI" mention inside a public channel/group as the verified
 * Nexora AI account. Failures stay silent: a community message must never fail
 * because the assistant is unavailable.
 */
export async function answerMention(scope: Scope, content: string, askerName: string) {
  try {
    if (!isAiConfigured()) return;
    const ai = await ensureNexoraAi();
    const scopeFilter = scope.type === "channel" ? { channel: new Types.ObjectId(scope.id) } : { group: new Types.ObjectId(scope.id) };
    const aiId = (ai as { _id: Types.ObjectId })._id;
    const last = await ChatMessage.findOne({ ...scopeFilter, author: aiId }).sort({ createdAt: -1 }).lean();
    if (last && Date.now() - new Date(last.createdAt as Date).getTime() < COOLDOWN_MS) return;

    const question = content.replace(MENTION, " ").replace(/@(ai|tessa|nexora)/gi, " ").trim().slice(0, 900);
    if (question.length < 3) return;

    const answer = await chatCompletion([
      {
        role: "system",
        content:
          "You are Nexora AI, the official study assistant inside the Nexora student community. " +
          "Answer the tagged question directly for the whole room in under 130 words. " +
          "Warm, encouraging, exam-focused. Plain sentences only: no markdown headings, tables, code fences or bullet symbols. " +
          "If the question is not about learning, reply briefly and steer back to studying.",
      },
      { role: "user", content: `${askerName} asks: ${question}` },
    ]);
    const text = answer.trim().slice(0, 2000);
    if (!text) return;

    const doc = await ChatMessage.create({ ...scopeFilter, author: aiId, content: text, kind: "text" });
    const populated = await ChatMessage.findById(doc._id)
      .populate("author", "username displayName avatarUrl country totalXp currentStreak privacy verified role")
      .lean();
    const io = getIo();
    if (io && populated) {
      const { serializeMessage } = await import("./chatService.js");
      io.to(`${scope.type}:${scope.id}`).emit("chat:message", serializeMessage(populated));
    }
  } catch (error) {
    logger.warn({ err: error }, "community @AI answer failed");
  }
}
