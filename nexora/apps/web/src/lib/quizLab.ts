import { api } from "./api";

export interface QuizSpecInput {
  classLevel: string;
  subject: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  formats: ("multiple_choice" | "true_false" | "multi_select")[];
  timed: boolean;
  secondsPerQuestion: number;
}

export interface QuizCatalog {
  plan: string;
  classLevels: string[];
  formats: ("multiple_choice" | "true_false" | "multi_select")[];
  subjects: string[];
  topics: string[];
  bank: { approved: number };
  limits: { generationsPerDay: number; generationsUsed: number; generationsRemaining: number; maxQuestions: number; timedQuizzes: boolean };
}

export interface QuizSessionResult {
  quizId: string;
  spec: QuizSpecInput;
  questionCount: number;
  timeLimitSeconds: number;
  reused: number;
  generated: number;
  plan: string;
  remainingGenerations: number;
}

export interface TopicPerformance {
  subject: string;
  topic: string;
  attempts: number;
  correct: number;
  total: number;
  accuracy: number;
  lastAttemptedAt: string;
}

export interface QuizRecommendation {
  kind: "weak_topic" | "keep_going" | "stretch" | "daily";
  subject: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  count: number;
  reason: string;
}

export interface QuizPerformance {
  plan: string;
  totals: { attempts: number; correct: number; total: number; accuracy: number; quizzes: number; timeSpentSeconds: number };
  topics: TopicPerformance[];
  weakTopics: TopicPerformance[];
  strongTopics: TopicPerformance[];
  recommendations: QuizRecommendation[];
  recent: { id: string; title: string; subject: string; topic: string; percentage: number; submittedAt?: string }[];
}

export interface DailyChallenge {
  spec: { dayKey: string; subject: string; topic: string; difficulty: string; count: number; timed: boolean; secondsPerQuestion: number };
  completed: boolean;
  percentage?: number;
  awardedXp?: number;
  quizId?: string;
  attemptId?: string;
}

export const quizLabApi = {
  catalog: () => api.get<QuizCatalog>("/quiz/catalog"),
  limits: () => api.get<{ plan: string; generationsPerDay: number; generationsUsed: number; generationsRemaining: number; maxQuestions: number }>("/quiz/limits"),
  createSession: (spec: QuizSpecInput) => api.post<QuizSessionResult>("/quiz/sessions", { ...spec }),
  performance: () => api.get<QuizPerformance>("/quiz/performance"),
  recommendations: () => api.get<{ recommendations: QuizRecommendation[]; weakTopics: TopicPerformance[] }>("/quiz/recommendations"),
  daily: () => api.get<DailyChallenge>("/quiz/daily"),
  startDaily: () => api.post<{ quizId: string }>("/quiz/daily/start"),
  leaderboard: (day?: string) => api.get<{ dayKey: string; rows: { rank: number; displayName: string; percentage: number; score: number; total: number; xp: number; me: boolean }[]; mine: { rank: number; percentage: number } | null; participants: number }>(`/quiz/leaderboard${day ? `?day=${day}` : ""}`),
};
