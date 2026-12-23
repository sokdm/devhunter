import type { Socket, Server as SocketServer } from "socket.io";
import { Types } from "mongoose";
import { Question } from "../models/Question.js";
import { BattleMatch } from "../models/Gamification.js";
import { battleScore, BATTLE_ROUND_SECONDS } from "@nexora/shared";
import { awardXp } from "./xpService.js";
import { checkAchievements } from "./achievementService.js";
import { notify } from "./notificationService.js";
import { recordActivity } from "./streakService.js";

interface BattleParticipant {
  userId: string; username: string; team?: string; score: number; correct: number;
  connected: boolean; disconnectTimer?: NodeJS.Timeout;
}
interface ActiveBattle {
  id: string; kind: "quick" | "scheduled" | "group"; subject: string;
  questions: { id: string; type: string; stem: string; options: string[]; correctAnswer: string | string[]; marks: number }[];
  index: number; deadline: number; roundTimer?: NodeJS.Timeout;
  participants: BattleParticipant[]; answers: Record<string, string>;
  startedAt: Date; endTimer?: NodeJS.Timeout;
}

const battles = new Map<string, ActiveBattle>();
const queues = new Map<string, string[]>(); // subject -> waiting user ids

export function pickQuestionCount() { return 5; }

function publicQuestion(q: ActiveBattle["questions"][number]) {
  return { id: q.id, type: q.type, stem: q.stem, options: q.options, marks: q.marks, roundSeconds: BATTLE_ROUND_SECONDS };
}

async function loadQuestions(subject: string) {
  const query: Record<string, unknown> = { status: "published", type: { $in: ["multiple_choice", "true_false"] } };
  if (subject && subject !== "General") query.subject = subject;
  const pool = await Question.find(query).limit(60).lean();
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, pickQuestionCount());
  if (shuffled.length < 2) throw new Error("Not enough published questions for a battle in this subject yet");
  return shuffled.map((q) => ({ id: String(q._id), type: q.type, stem: q.stem, options: q.options, correctAnswer: q.correctAnswer, marks: q.marks }));
}

function isCorrect(q: ActiveBattle["questions"][number], answer: string): boolean {
  const correct = Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : q.correctAnswer;
  return String(correct).trim().toLowerCase() === String(answer).trim().toLowerCase();
}

function endBattle(io: SocketServer, battle: ActiveBattle, reason: "completed" | "forfeited") {
  clearTimeout(battle.roundTimer);
  const sorted = [...battle.participants].sort((a, b) => b.score - a.score || b.correct - a.correct);
  const winner = sorted[0];
  const teams = new Set(battle.participants.map((p) => p.team).filter(Boolean));
  const teamWinner = teams.size > 1 ? [...teams].sort((a, b) => {
    const sa = battle.participants.filter((p) => p.team === a).reduce((s, p) => s + p.score, 0);
    const sb = battle.participants.filter((p) => p.team === b).reduce((s, p) => s + p.score, 0);
    return sb - sa;
  })[0] : undefined;
  void BattleMatch.create({
    kind: battle.kind, subject: battle.subject, startedAt: battle.startedAt, endedAt: new Date(),
    status: reason === "forfeited" ? "forfeited" : "completed",
    questionIds: battle.questions.map((q) => new Types.ObjectId(q.id)),
    participants: battle.participants.map((p) => ({ user: new Types.ObjectId(p.userId), team: p.team, score: p.score, correct: p.correct, disconnected: !p.connected })),
    winner: winner ? new Types.ObjectId(winner.userId) : undefined,
  }).then(async () => {
    for (const p of battle.participants) {
      const xp = p === winner ? 25 : 10;
      const awarded = await awardXp(p.userId, { source: "battle", sourceRef: `battle:${battle.id}:${p.userId}`, amount: xp, subject: battle.subject });
      if (awarded) {
        void recordActivity(p.userId).catch(() => undefined);
        void checkAchievements(p.userId, { tournamentsPlayed: 0 }).catch(() => undefined);
        void notify(p.userId, "community_update", p === winner ? "Battle won!" : "Battle finished", p === winner ? `You won the ${battle.subject} battle.` : `The ${battle.subject} battle ended. You earned ${xp} XP.`, { link: "/battle", entityType: "battle", entityId: battle.id });
      }
    }
  }).catch(() => undefined);
  io.to(`battle:${battle.id}`).emit("battle:result", {
    battleId: battle.id, winner: winner ? { userId: winner.userId, username: winner.username, team: winner.team } : null,
    winningTeam: teamWinner ?? null, reason,
    standings: sorted.map((p) => ({ userId: p.userId, username: p.username, team: p.team, score: p.score, correct: p.correct })),
  });
  battles.delete(battle.id);
}

function sendNextQuestion(io: SocketServer, battle: ActiveBattle) {
  if (battle.index >= battle.questions.length) { endBattle(io, battle, "completed"); return; }
  battle.answers = {};
  battle.deadline = Date.now() + BATTLE_ROUND_SECONDS * 1000;
  io.to(`battle:${battle.id}`).emit("battle:question", { ...publicQuestion(battle.questions[battle.index]), round: battle.index + 1, total: battle.questions.length, deadline: battle.deadline });
  clearTimeout(battle.roundTimer);
  battle.roundTimer = setTimeout(() => sendNextQuestion(io, battle), BATTLE_ROUND_SECONDS * 1000 + 200);
}

async function startBattle(io: SocketServer, kind: ActiveBattle["kind"], subject: string, participants: { userId: string; username: string; team?: string }[]) {
  const questions = await loadQuestions(subject);
  const id = new Types.ObjectId().toHexString();
  const battle: ActiveBattle = {
    id, kind, subject, questions, index: 0, deadline: Date.now(),
    participants: participants.map((p) => ({ ...p, score: 0, correct: 0, connected: true })),
    answers: {}, startedAt: new Date(),
  };
  battles.set(id, battle);
  for (const p of participants) io.to(`user:${p.userId}`).emit("battle:matched", { battleId: id, subject, kind, opponents: participants.map((x) => x.username) });
  io.to(`battle:${id}`).emit("battle:countdown", { battleId: id, seconds: 3 });
  setTimeout(() => sendNextQuestion(io, battle), 3200);
  return battle;
}

export function registerBattleHandlers(io: SocketServer, socket: Socket) {
  const data: any = socket.data;
  socket.on("battle:quick", async ({ subject }: { subject?: string }) => {
    try {
      const subj = subject ?? "General";
      const queue = queues.get(subj) ?? [];
      if (!queue.includes(data.userId) && queue.length >= 1) {
        const opponentId = queue.shift()!;
        queues.set(subj, queue);
        const opponent = await (await import("../models/User.js")).User.findById(opponentId).select("username").lean();
        const battle = await startBattle(io, "quick", subj, [
          { userId: opponentId, username: opponent?.username ?? "Opponent" },
          { userId: data.userId, username: data.username },
        ]);
        socket.join(`battle:${battle.id}`);
        io.to(`user:${opponentId}`).emit("battle:join-room", { battleId: battle.id });
      } else {
        if (!queue.includes(data.userId)) queue.push(data.userId);
        queues.set(subj, queue);
        socket.emit("battle:queued", { subject: subj, position: queue.indexOf(data.userId) + 1 });
      }
    } catch (err: any) { socket.emit("error", { message: err?.message ?? "Battle unavailable" }); }
  });

  socket.on("battle:join-room", ({ battleId }: { battleId: string }) => {
    const battle = battles.get(battleId);
    if (!battle) return socket.emit("error", { message: "Battle not found or already finished" });
    if (!battle.participants.some((p) => p.userId === data.userId)) return socket.emit("error", { message: "You are not a participant in this battle" });
    socket.join(`battle:${battleId}`);
    const participant = battle.participants.find((p) => p.userId === data.userId)!;
    if (participant.disconnectTimer) { clearTimeout(participant.disconnectTimer); participant.disconnectTimer = undefined; }
    participant.connected = true;
    if (battle.index < battle.questions.length) socket.emit("battle:question", { ...publicQuestion(battle.questions[battle.index]), round: battle.index + 1, total: battle.questions.length, deadline: battle.deadline });
  });

  socket.on("battle:answer", ({ battleId, answer }: { battleId: string; answer: string }) => {
    const battle = battles.get(battleId);
    if (!battle || battle.index >= battle.questions.length) return;
    const participant = battle.participants.find((p) => p.userId === data.userId);
    if (!participant || battle.answers[data.userId]) return;
    if (Date.now() > battle.deadline) return; // late answers do not count
    battle.answers[data.userId] = answer;
    const q = battle.questions[battle.index];
    if (isCorrect(q, answer)) {
      participant.correct += 1;
      participant.score += q.marks * 100;
      socket.emit("battle:answer-accepted", { correct: true, round: battle.index + 1 });
    } else {
      socket.emit("battle:answer-accepted", { correct: false, round: battle.index + 1 });
    }
    if (Object.keys(battle.answers).length >= battle.participants.filter((p) => p.connected).length) {
      clearTimeout(battle.roundTimer);
      setTimeout(() => sendNextQuestion(io, battle), 800);
    }
  });

  socket.on("battle:leave", ({ battleId }: { battleId: string }) => {
    const battle = battles.get(battleId);
    if (!battle) return;
    const participant = battle.participants.find((p) => p.userId === data.userId);
    if (participant) { participant.connected = false; io.to(`battle:${battleId}`).emit("battle:participant-left", { userId: data.userId }); }
    socket.leave(`battle:${battleId}`);
  });

  socket.on("disconnect", () => {
    for (const [id, battle] of battles) {
      const participant = battle.participants.find((p) => p.userId === data.userId);
      if (participant && participant.connected) {
        participant.connected = false;
        io.to(`battle:${id}`).emit("battle:participant-left", { userId: data.userId });
        // Grace period: reconnecting within 20s keeps the player in.
        participant.disconnectTimer = setTimeout(() => {
          const b = battles.get(id);
          if (b && !b.participants.find((p) => p.userId === data.userId)?.connected) endBattle(io, b, "forfeited");
        }, 20_000);
      }
    }
    for (const [subj, q] of queues) {
      const next = q.filter((id) => id !== data.userId);
      if (next.length !== q.length) queues.set(subj, next);
    }
  });
}

export async function battleHistory(userId: string, limit = 20) {
  return BattleMatch.find({ participants: { $elemMatch: { user: new Types.ObjectId(userId) } } }).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function createScheduledBattle(me: { _id: Types.ObjectId; username: string }, data: { subject: string; scheduledAt: string; mode: "1v1" | "group" }) {
  // Scheduled battles are created here and joined when the time comes via the socket queue;
  // the record is kept in BattleMatch so the history is auditable.
  const match = await BattleMatch.create({
    kind: data.mode === "group" ? "group" : "scheduled", subject: data.subject,
    participants: [{ user: me._id, score: 0, correct: 0 }], status: "in_progress",
    startedAt: new Date(data.scheduledAt),
  });
  return match;
}
