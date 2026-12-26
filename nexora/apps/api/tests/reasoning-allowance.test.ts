import { beforeEach, describe, expect, it, vi } from "vitest";
import { planEntitlements } from "@nexora/shared";

/**
 * Deep explanations are metered in rolling windows that differ per plan: Free
 * resets daily, Pro every 12 hours, Plus every 6. The counter is incremented
 * before the check so two parallel requests cannot both slip under the limit.
 */
const counter = { findOneAndUpdate: vi.fn(), updateOne: vi.fn(), findOne: vi.fn() };
const user = { findById: vi.fn() };

vi.mock("../src/models/Tutor.js", () => ({ AiUsage: { findOneAndUpdate: vi.fn(), updateOne: vi.fn(), findOne: vi.fn() } }));
vi.mock("../src/models/LearningEngine.js", () => ({ TutorDailyCounter: counter }));
vi.mock("../src/models/User.js", () => ({ User: user }));

const { consumeReasoningBudget, getReasoningUsage, reasoningWindow } = await import("../src/services/entitlementService.js");

beforeEach(() => {
  counter.findOneAndUpdate.mockReset();
  counter.updateOne.mockReset();
  counter.findOne.mockReset();
  user.findById.mockReset();
});

describe("reasoning windows", () => {
  it("resets faster as the plan improves", () => {
    expect(reasoningWindow("free", new Date("2026-12-26T10:00:00Z")).resetHours).toBe(24);
    expect(reasoningWindow("go", new Date("2026-12-26T10:00:00Z")).resetHours).toBe(24);
    expect(reasoningWindow("pro", new Date("2026-12-26T10:00:00Z")).resetHours).toBe(12);
    expect(reasoningWindow("plus", new Date("2026-12-26T10:00:00Z")).resetHours).toBe(6);
  });

  it("gives higher plans more reasoning, and Go more than Free", () => {
    const limits = (["free", "go", "pro", "plus"] as const).map((plan) => planEntitlements(plan).reasoningPerDay);
    expect(limits).toEqual([...limits].sort((a, b) => a - b));
    expect(limits[1]).toBeGreaterThan(limits[0]);
  });

  it("computes a stable window key and reset time", () => {
    const window = reasoningWindow("pro", new Date("2026-12-26T05:30:00Z"));
    expect(window.key).toContain("12h");
    expect(window.resetsAt.getTime()).toBeGreaterThan(Date.parse("2026-12-26T05:30:00Z"));
    expect(reasoningWindow("pro", new Date("2026-12-26T05:30:00Z")).key).toBe(window.key);
  });
});

describe("consuming the reasoning allowance", () => {
  it("allows use within the allowance", async () => {
    counter.findOneAndUpdate.mockResolvedValue({ _id: "c1", reasoning: 1 });
    await expect(consumeReasoningBudget("u1", "free")).resolves.toMatchObject({ used: 1 });
    expect(counter.updateOne).not.toHaveBeenCalled();
  });

  it("rolls back and rejects once the window is exhausted", async () => {
    counter.findOneAndUpdate.mockResolvedValue({ _id: "c1", reasoning: planEntitlements("free").reasoningPerDay + 1 });
    await expect(consumeReasoningBudget("u1", "free")).rejects.toThrow(/deep-reasoning explanations/);
    expect(counter.updateOne).toHaveBeenCalledWith({ _id: "c1" }, { $inc: { reasoning: -1 } });
  });

  it("reports remaining reasoning for the UI", async () => {
    counter.findOne.mockReturnValue({ lean: async () => ({ reasoning: 2 }) });
    await expect(getReasoningUsage("u1", "plus")).resolves.toMatchObject({
      used: 2,
      limit: planEntitlements("plus").reasoningPerDay,
      resetHours: 6,
    });
  });
});
