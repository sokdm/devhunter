import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Staff are not competitors. Administrators must never appear in a student
 * leaderboard, league table or weekly prize placing, even if their test account
 * has XP — otherwise ranks and rewards are wrong.
 */
const user = { find: vi.fn(), countDocuments: vi.fn() };
const xpTransaction = { aggregate: vi.fn() };
const weekly = { findOne: vi.fn(), find: vi.fn() };
const friendship = { find: vi.fn() };
const groupMember = { find: vi.fn() };

vi.mock("../src/models/User.js", () => ({ User: user }));
vi.mock("../src/models/Gamification.js", () => ({ XpTransaction: xpTransaction, WeeklyCompetition: weekly }));
vi.mock("../src/models/Friendship.js", () => ({ Friendship: friendship }));
vi.mock("../src/models/Group.js", () => ({ GroupMember: groupMember }));

const { lifetimeLeaderboard, weeklyLeaderboard, countryLeaderboard } = await import("../src/services/leaderboardService.js");

function chain(value: unknown) {
  const builder = {
    sort: () => builder,
    limit: () => builder,
    select: () => builder,
    lean: async () => value,
  };
  return builder;
}

const STUDENT = { _id: "64b7f0000000000000000001", username: "ada", displayName: "Ada", totalXp: 900, currentStreak: 4, privacy: {} };
const ADMIN = { _id: "64b7f0000000000000000002", username: "boss", displayName: "Boss", totalXp: 99_000, currentStreak: 0, privacy: {} };

beforeEach(() => {
  user.find.mockReset();
  xpTransaction.aggregate.mockReset();
});

describe("leaderboards exclude staff", () => {
  it("asks the database for non-staff accounts only", async () => {
    user.find.mockReturnValue(chain([STUDENT]));
    await lifetimeLeaderboard(1, 20);
    expect(user.find).toHaveBeenCalledWith(expect.objectContaining({ role: { $nin: ["admin", "super_admin"] } }));
  });

  it("never lists an administrator in the lifetime table", async () => {
    // The query filter is what drops the admin; the mock only returns students.
    user.find.mockReturnValue(chain([STUDENT]));
    const result = await lifetimeLeaderboard(1, 20);
    expect(result.rows.map((row) => row.username)).toEqual(["ada"]);
  });

  it("applies the same rule to country standings", async () => {
    user.find.mockReturnValue(chain([STUDENT]));
    await countryLeaderboard("Nigeria", 1, 20);
    expect(user.find).toHaveBeenCalledWith(expect.objectContaining({ role: { $nin: ["admin", "super_admin"] } }));
  });

  it("drops staff rows from a weekly ranking built from XP events", async () => {
    xpTransaction.aggregate.mockResolvedValue([
      { _id: STUDENT._id, score: 120 },
      { _id: ADMIN._id, score: 5000 },
    ]);
    // The User query is filtered by role, so the admin is simply absent here.
    user.find.mockReturnValue(chain([STUDENT]));
    const result = await weeklyLeaderboard(1, 20);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].username).toBe("ada");
    expect(user.find).toHaveBeenCalledWith(expect.objectContaining({ role: { $nin: ["admin", "super_admin"] } }));
  });
});
