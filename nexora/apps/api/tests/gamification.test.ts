import { describe, it, expect } from "vitest";
import {
  mondayOfWeek, weekKeyFor, monthKeyFor, weekRangeFor, localDayKey, previousDayKey,
  computeStreakTransition, compareRanked, rankRows, levelForXpWithThresholds,
  nextLevelThreshold, leagueMovement, DEFAULT_LEAGUE_CONFIGS, tierFor,
  evaluateCondition, battleScore, canTransitionTournament, isTournamentEligible,
  DEFAULT_XP_RULES, ACHIEVEMENT_CATALOG, DEFAULT_LEVEL_THRESHOLDS,
  xpRulesUpdateSchema, tournamentCreateSchema,
} from "@nexora/shared";

describe("weekly competition periods (Monday–Sunday)", () => {
  it("maps any day to its Monday", () => {
    // 2026-01-07 is a Wednesday; Monday is 2026-01-05.
    expect(mondayOfWeek(new Date("2026-01-07T12:00:00Z")).toISOString().slice(0, 10)).toBe("2026-01-05");
    // Sunday belongs to the week that started the previous Monday.
    expect(mondayOfWeek(new Date("2026-01-11T12:00:00Z")).toISOString().slice(0, 10)).toBe("2026-01-05");
    expect(mondayOfWeek(new Date("2026-01-12T00:00:00Z")).toISOString().slice(0, 10)).toBe("2026-01-12");
  });
  it("produces stable week and month keys", () => {
    expect(weekKeyFor(new Date("2026-01-07T12:00:00Z"))).toBe("2026-01-05");
    expect(monthKeyFor(new Date("2026-01-07T12:00:00Z"))).toBe("2026-01");
    const { start, end } = weekRangeFor(new Date("2026-01-07T12:00:00Z"));
    expect(end.getTime() - start.getTime()).toBe(7 * 86400000);
  });
});

describe("timezone-aware streak days", () => {
  it("uses the student's local date, not UTC", () => {
    // 2026-01-06 01:00 UTC is still 2026-01-05 20:00 in New York (EST).
    expect(localDayKey(new Date("2026-01-06T01:00:00Z"), "America/New_York")).toBe("2026-01-05");
    expect(localDayKey(new Date("2026-01-06T01:00:00Z"), "UTC")).toBe("2026-01-06");
    expect(localDayKey(new Date("2026-01-06T01:00:00Z"), "Africa/Lagos")).toBe("2026-01-06");
  });
  it("increments consecutive days, resets after a gap, ignores same-day repeats", () => {
    expect(computeStreakTransition("2026-01-05", 2, "2026-01-06")).toEqual({ currentStreak: 3, changed: true });
    expect(computeStreakTransition("2026-01-05", 2, "2026-01-05")).toEqual({ currentStreak: 2, changed: false });
    expect(computeStreakTransition("2026-01-03", 5, "2026-01-06")).toEqual({ currentStreak: 1, changed: true });
    expect(computeStreakTransition(null, 0, "2026-01-06")).toEqual({ currentStreak: 1, changed: true });
    expect(previousDayKey("2026-01-01")).toBe("2025-12-31");
  });
});

describe("levels", () => {
  it("uses configurable thresholds", () => {
    expect(levelForXpWithThresholds(0, DEFAULT_LEVEL_THRESHOLDS).level).toBe(1);
    expect(levelForXpWithThresholds(100, DEFAULT_LEVEL_THRESHOLDS).level).toBe(2);
    expect(levelForXpWithThresholds(99999, DEFAULT_LEVEL_THRESHOLDS).level).toBe(7);
    expect(nextLevelThreshold(50, DEFAULT_LEVEL_THRESHOLDS)?.level).toBe(2);
    expect(nextLevelThreshold(99999, DEFAULT_LEVEL_THRESHOLDS)).toBeNull();
  });
});

describe("leaderboard ordering", () => {
  it("ranks by score, then lifetime XP, then streak, then username", () => {
    const rows = rankRows([
      { username: "zoe", score: 100, lifetimeXp: 500, streak: 2 },
      { username: "amy", score: 100, lifetimeXp: 500, streak: 2 },
      { username: "bob", score: 100, lifetimeXp: 900, streak: 1 },
      { username: "kim", score: 150, lifetimeXp: 10, streak: 0 },
    ]);
    expect(rows.map((r) => r.username)).toEqual(["kim", "bob", "amy", "zoe"]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });
});

describe("leagues", () => {
  it("promotes top students, demotes bottom students, protects small leagues", () => {
    const bronze = DEFAULT_LEAGUE_CONFIGS[0];
    const gold = DEFAULT_LEAGUE_CONFIGS[2];
    expect(leagueMovement(bronze, 10, 3)).toBe("promote");
    expect(leagueMovement(bronze, 3, 1)).toBe("stay"); // league too small
    expect(leagueMovement(gold, 10, 9)).toBe("demote");
    expect(leagueMovement(gold, 10, 5)).toBe("stay");
  });
});

describe("tiers", () => {
  it("requires level, achievements and champion badge for the top tier", () => {
    expect(tierFor(1, 0, false).key).toBe("newcomer");
    expect(tierFor(4, 3, false).key).toBe("scholar");
    expect(tierFor(7, 10, false).key).toBe("elite_scholar");
    expect(tierFor(7, 10, true).key).toBe("global_champion");
  });
});

describe("achievements", () => {
  it("catalogue covers all requested initial badges", () => {
    const keys = ACHIEVEMENT_CATALOG.map((a) => a.key);
    for (const k of ["first_lesson", "first_quiz", "perfect_quiz", "course_completed", "revision_master",
      "streak_3", "streak_7", "streak_30", "consistent_learner", "first_tournament", "top_ten",
      "bronze_champion", "silver_champion", "gold_champion", "first_group", "helpful_contributor", "community_participant"]) {
      expect(keys).toContain(k);
    }
  });
  it("evaluates conditions against stat snapshots", () => {
    expect(evaluateCondition({ type: "streak_days", count: 7 }, { streakDays: 7 })).toBe(true);
    expect(evaluateCondition({ type: "streak_days", count: 7 }, { streakDays: 6 })).toBe(false);
    expect(evaluateCondition({ type: "perfect_quiz" }, { perfectQuiz: true })).toBe(true);
    expect(evaluateCondition({ type: "champion", placement: 1 }, { champion_1: true })).toBe(true);
    expect(evaluateCondition({ type: "champion", placement: 1 }, { champion_2: true })).toBe(false);
  });
});

describe("tournaments", () => {
  it("enforces the lifecycle state machine", () => {
    expect(canTransitionTournament("draft", "published")).toBe(true);
    expect(canTransitionTournament("draft", "active")).toBe(false);
    expect(canTransitionTournament("active", "completed")).toBe(true);
    expect(canTransitionTournament("completed", "results_verification")).toBe(true);
    expect(canTransitionTournament("archived", "draft")).toBe(false);
  });
  it("checks eligibility on the server", () => {
    expect(isTournamentEligible({ minLevel: 3, countries: [], requiresVerifiedEmail: false }, { level: 2, emailVerified: true })).toBe(false);
    expect(isTournamentEligible({ minLevel: 3, countries: ["Nigeria"], requiresVerifiedEmail: true }, { level: 3, country: "Nigeria", emailVerified: true })).toBe(true);
    expect(isTournamentEligible({ countries: ["Nigeria"] }, { level: 1, country: "Kenya", emailVerified: false })).toBe(false);
  });
  it("validates tournament creation payloads", () => {
    const bad = tournamentCreateSchema.safeParse({ name: "X" });
    expect(bad.success).toBe(false);
  });
});

describe("battles", () => {
  it("scores correct answers with a speed bonus", () => {
    const fast = battleScore(5, 5, 5000);
    const slow = battleScore(5, 5, 95000);
    expect(fast.score).toBeGreaterThan(slow.score);
    expect(battleScore(0, 5, 1000).score).toBe(0);
  });
});

describe("XP rule defaults", () => {
  it("covers every source with a non-negative amount", () => {
    for (const source of ["lesson", "quiz", "exam", "mission", "battle", "tournament", "streak_bonus", "admin"]) {
      expect(DEFAULT_XP_RULES.some((r) => r.source === source)).toBe(true);
    }
    expect(xpRulesUpdateSchema.safeParse({ rules: [] }).success).toBe(false);
  });
});
