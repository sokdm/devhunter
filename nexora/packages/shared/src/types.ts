import type { EducationLevel, LearningGoal, Subject } from "./catalog.js";
import type { Role } from "./roles.js";

export interface PrivacySettings {
  showCountry: boolean;
  showEmail: boolean;
  showRankings: boolean;
  showStreak: boolean;
  showAchievements: boolean;
  profileVisibility: "public" | "friends" | "private";
}

export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  country?: string;
  level: number;
  levelName: string;
  totalXp: number;
  currentStreak: number;
  weeklyRank?: number;
  lifetimeRank?: number;
  subjectsOfInterest: Subject[];
  learningGoals: LearningGoal[];
  educationLevel?: EducationLevel;
  badges: string[];
  achievements: string[];
  isOnboarded: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}
export interface PaginatedEnvelope<T> {
  success: boolean;
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
export interface ApiErrorEnvelope {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export interface DashboardData {
  greetingName: string;
  level: number;
  levelName: string;
  totalXp: number;
  xpToNextLevel: number;
  currentStreak: number;
  weeklyRank: number | null;
  lifetimeRank: number | null;
  dailyMissions: { id: string; title: string; xpReward: number; done: boolean }[];
  recommendedLessons: { id: string; title: string; subject: string; xpReward: number; lessons: number }[];
  recentAchievements: string[];
  upcomingCompetitions: { id: string; title: string; subject: string; startsInDays: number; format: string }[];
  source: "database" | "demo";
  dailyGoal?: { targetLessons: number; completedToday: number; minutesToday: number; targetMinutes: number };
  revisionReminders?: { id: string; title: string; subject: string; reason: string }[];
  continueLearning?: { id: string; title: string; subject: string; courseId: string; progressPercent: number } | null;
}
