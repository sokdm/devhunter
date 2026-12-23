import { Types } from "mongoose";
import { Prize, Reward } from "../models/Gamification.js";
import { User } from "../models/User.js";
import { audit } from "./moderationService.js";

export async function listPrizes(status?: string) {
  return Prize.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(100).lean();
}

export async function createPrize(data: any) {
  return Prize.create(data);
}

export async function updatePrize(id: string, patch: Record<string, unknown>) {
  const prize = await Prize.findByIdAndUpdate(id, { $set: patch }, { new: true });
  if (!prize) throw Object.assign(new Error("Prize not found"), { status: 404 });
  return prize;
}

export async function myRewards(userId: string) {
  return Reward.find({ user: userId }).populate("prize", "name type description valueNote status").sort({ createdAt: -1 }).limit(50).lean();
}

export async function listRewards(filter?: { status?: string }) {
  return Reward.find(filter ?? {}).populate("user", "username displayName email country totalXp").populate("prize", "name type").sort({ createdAt: -1 }).limit(100).lean();
}

/** Approval flow: pending_verification -> approved -> fulfilled. Every step is audited. */
export async function transitionReward(admin: { _id: Types.ObjectId }, rewardId: string, action: "verify" | "approve" | "fulfill" | "reject" | "cancel", note?: string) {
  const reward = await Reward.findById(rewardId);
  if (!reward) throw Object.assign(new Error("Reward not found"), { status: 404 });
  const transitions: Record<string, { from: string[]; to: string }> = {
    verify: { from: ["pending_verification"], to: "approved" },
    approve: { from: ["pending_verification", "approved"], to: "approved" },
    fulfill: { from: ["approved"], to: "fulfilled" },
    reject: { from: ["pending_verification", "approved"], to: "rejected" },
    cancel: { from: ["pending_verification", "approved"], to: "cancelled" },
  };
  const rule = transitions[action];
  if (!rule.from.includes(reward.status)) throw Object.assign(new Error(`Cannot ${action} a reward in status ${reward.status}`), { status: 409 });
  reward.status = rule.to as any;
  if (action === "verify" || action === "approve") reward.approvedBy = admin._id;
  if (action === "fulfill") reward.fulfilledAt = new Date();
  if (note) reward.note = note;
  await reward.save();
  await audit(admin._id, `reward.${action}`, "reward", rewardId, { user: String(reward.user), placement: reward.placement, source: reward.sourceType });
  return reward;
}

export async function awardManualReward(admin: { _id: Types.ObjectId }, userId: string, prizeId?: string, note?: string) {
  const user = await User.findById(userId);
  if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
  const reward = await Reward.create({
    user: new Types.ObjectId(userId), prize: prizeId ? new Types.ObjectId(prizeId) : undefined,
    sourceType: "manual", sourceId: `manual:${Date.now()}`, status: "pending_verification", note,
  });
  await audit(admin._id, "reward.manual", "reward", String(reward._id), { user: userId, prize: prizeId });
  return reward;
}
