import type { DashboardData } from "@nexora/shared";

/** Clearly-labelled demo data shown ONLY when the API is unavailable.
 *  It is never presented as real achievements, winners or rankings. */
export const DEMO_DASHBOARD: DashboardData = {
  greetingName: "Alex",
  level: 3,
  levelName: "Achiever",
  totalXp: 420,
  xpToNextLevel: 280,
  currentStreak: 6,
  weeklyRank: null,
  lifetimeRank: null,
  dailyMissions: [
    { id: "m1", title: "Complete one lesson", xpReward: 20, done: false },
    { id: "m2", title: "Score 80% or more on a quiz", xpReward: 30, done: false },
    { id: "m3", title: "Visit the community today", xpReward: 10, done: true },
  ],
  recommendedLessons: [
    { id: "math-foundations", title: "Mathematics Foundations", subject: "Mathematics", xpReward: 240, lessons: 12 },
    { id: "cs-first-steps", title: "Computer Science First Steps", subject: "Computer Science", xpReward: 220, lessons: 10 },
    { id: "english-fluency", title: "English Fluency Sprint", subject: "English", xpReward: 160, lessons: 8 },
  ],
  recentAchievements: [],
  upcomingCompetitions: [
    { id: "nexora-math-sprint-1", title: "Nexora Mathematics Sprint", subject: "Mathematics", startsInDays: 7, format: "Timed quiz · Global leaderboard" },
    { id: "first-code-challenge", title: "First Code Challenge", subject: "Programming", startsInDays: 14, format: "Problem-solving · Team & solo" },
  ],
  source: "demo",
};

export const DEMO_LEADERBOARD = [
  { rank: 1, username: "demo_scholar", displayName: "Demo Scholar", xp: 1250, streak: 12 },
  { rank: 2, username: "demo_curious", displayName: "Demo Curious", xp: 980, streak: 9 },
  { rank: 3, username: "demo_learner", displayName: "Demo Learner", xp: 860, streak: 7 },
];
