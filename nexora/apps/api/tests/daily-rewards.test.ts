import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LEVEL_THRESHOLDS, DEFAULT_XP_RULES } from "@nexora/shared";

const USER_ID = "64b7f0000000000000000001";

/**
 * Daily login and AI-tutor XP. The ledger models are mocked so the exactly-once
 * and daily-cap guarantees can be asserted without a database.
 */
const userModel = { findById: vi.fn(), updateOne: vi.fn() };
const xpTransaction = { create: vi.fn(), aggregate: vi.fn(), find: vi.fn() };
const levelHistory = { create: vi.fn() };
const notify = vi.fn();

vi.mock("../src/models/User.js", () => ({ User: userModel }));
vi.mock("../src/models/Gamification.js", () => ({ XpTransaction: xpTransaction, LevelHistory: levelHistory }));
vi.mock("../src/services/gamificationSettings.js", () => ({
  getSettings: async () => ({ xpRules: DEFAULT_XP_RULES, levelThresholds: DEFAULT_LEVEL_THRESHOLDS, leagueConfigs: [] }),
  ruleFor: (rules: typeof DEFAULT_XP_RULES, source: string) => rules.find((rule) => rule.source === source) ?? { source, amount: 0, enabled: false },
}));
vi.mock("../src/services/notificationService.js", () => ({ notify: (...args: unknown[]) => notify(...args) }));

const { awardXp, dailyLoginReward, tutorChatReward } = await import("../src/services/xpService.js");

beforeEach(() => {
  userModel.findById.mockReset().mockResolvedValue({ _id: USER_ID, status: "active", totalXp: 120 });
  userModel.updateOne.mockReset().mockResolvedValue({ modifiedCount: 1 });
  xpTransaction.create.mockReset().mockResolvedValue({ _id: "tx1" });
  xpTransaction.aggregate.mockReset().mockResolvedValue([]);
  levelHistory.create.mockReset().mockResolvedValue({});
  notify.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("daily login reward", () => {
  it("pays the configured amount once per day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-01T09:15:00Z"));

    await expect(dailyLoginReward(USER_ID)).resolves.toEqual({ dayKey: "2026-03-01", xpAwarded: 10 });
    expect(xpTransaction.create).toHaveBeenCalledWith(expect.objectContaining({ source: "daily_login", sourceRef: "daily:2026-03-01", amount: 10 }));

    // A second visit the same day hits the unique ledger key and pays nothing.
    xpTransaction.create.mockRejectedValueOnce(Object.assign(new Error("duplicate key"), { code: 11000 }));
    await expect(dailyLoginReward(USER_ID)).resolves.toEqual({ dayKey: "2026-03-01", xpAwarded: 0 });
  });

  it("uses the student's local day, so a late-night return still counts as a new day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-01T23:30:00Z"));

    const utc = await dailyLoginReward(USER_ID, "UTC");
    const lagos = await dailyLoginReward(USER_ID, "Africa/Lagos");
    expect(utc).toEqual({ dayKey: "2026-03-01", xpAwarded: 10 });
    expect(lagos).toEqual({ dayKey: "2026-03-02", xpAwarded: 10 });
    expect(xpTransaction.create.mock.calls.map((call) => call[0].sourceRef)).toEqual(["daily:2026-03-01", "daily:2026-03-02"]);
  });

  it("does not pay inactive accounts", async () => {
    userModel.findById.mockResolvedValue({ _id: USER_ID, status: "banned", totalXp: 10 });
    await expect(dailyLoginReward(USER_ID)).resolves.toMatchObject({ xpAwarded: 0 });
    expect(xpTransaction.create).not.toHaveBeenCalled();
  });
});

describe("AI tutor question reward", () => {
  it("keys each award to the message so retries cannot double-pay", async () => {
    await expect(tutorChatReward(USER_ID, "msg-42")).resolves.toBe(2);
    expect(xpTransaction.create).toHaveBeenCalledWith(expect.objectContaining({ source: "tutor_chat", sourceRef: "tutor:msg-42", amount: 2 }));

    xpTransaction.create.mockRejectedValueOnce(Object.assign(new Error("duplicate key"), { code: 11000 }));
    await expect(tutorChatReward(USER_ID, "msg-42")).resolves.toBe(0);
  });

  it("stops paying once the daily cap is reached", async () => {
    // The cap is 20 XP, so an existing 20 XP of tutor XP blocks the next award.
    xpTransaction.aggregate.mockResolvedValue([{ _id: null, total: 20 }]);
    await expect(tutorChatReward(USER_ID, "msg-99")).resolves.toBe(0);
    expect(xpTransaction.create).not.toHaveBeenCalled();
  });

  it("still pays while the student is under the cap", async () => {
    xpTransaction.aggregate.mockResolvedValue([{ _id: null, total: 18 }]);
    await expect(tutorChatReward(USER_ID, "msg-100")).resolves.toBe(2);
  });
});

describe("ledger integrity", () => {
  it("records the level-up when an award crosses a threshold", async () => {
    userModel.findById.mockResolvedValue({ _id: USER_ID, status: "active", totalXp: DEFAULT_LEVEL_THRESHOLDS[1].xpRequired - 2 });
    await awardXp(USER_ID, { source: "quiz", sourceRef: "quiz:attempt-1", amount: 25 });
    expect(levelHistory.create).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(USER_ID, "community_update", expect.stringContaining("Level up"), expect.any(String), expect.any(Object));
  });

  it("never pays a source that an admin disabled", async () => {
    const settings = await import("../src/services/gamificationSettings.js");
    const spy = vi.spyOn(settings, "getSettings").mockResolvedValue({
      xpRules: DEFAULT_XP_RULES.map((rule) => (rule.source === "tutor_chat" ? { ...rule, enabled: false } : rule)),
      levelThresholds: DEFAULT_LEVEL_THRESHOLDS,
      leagueConfigs: [],
    });
    await expect(tutorChatReward(USER_ID, "msg-7")).resolves.toBe(0);
    expect(xpTransaction.create).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
