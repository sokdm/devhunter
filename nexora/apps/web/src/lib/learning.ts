import { api } from "./api";

export interface SafeQuestion { id: string; type: string; stem: string; options: string[]; topic: string; difficulty: string; marks: number; index?: number; matchRights?: string[] }
export interface LessonBlock {
  type: string; text?: string; url?: string; caption?: string;
  exercise?: { kind: string; prompt: string; options?: string[]; correctAnswer?: string | string[]; pairs?: { left: string; right: string }[]; explanation?: string; steps?: string[] };
}
export interface LessonDoc { id: string; course: string; module?: string; title: string; order: number; xpReward: number; durationMinutes: number; contentType: string; objectives: string[]; blocks: LessonBlock[]; prerequisites: string[]; state?: string; bookmarked?: boolean; isPublished?: boolean }

export const learningApi = {
  courses: (query = "") => api.get<{ data: { id: string; title: string; subject: string; category?: string; level: string; xpReward: number; lessonCount: number; description?: string }[] }>(`/catalog/courses?page=1&limit=24${query}`),
  path: (courseId: string) => api.get<{ course: { id: string; title: string; subject: string; description?: string }; lessons: LessonDoc[]; progressPercent: number; nextLesson: { id: string; title: string } | null }>(`/learning/courses/${courseId}/path`),
  lesson: (id: string) => api.get<LessonDoc>(`/learning/lessons/${id}`),
  startLesson: (id: string) => api.post(`/learning/lessons/${id}/start`),
  completeLesson: (id: string, timeSpentSeconds = 0) => api.post<{ xpAwarded: number }>(`/learning/lessons/${id}/complete`, { timeSpentSeconds }),
  bookmark: (id: string, bookmarked: boolean) => api.post(`/learning/lessons/${id}/bookmark`, { bookmarked }),
  daily: () => api.get<{ dailyGoal: { targetLessons: number; completedToday: number; minutesToday: number; targetMinutes: number }; missions: { id: string; title: string; xpReward: number; done: boolean }[]; bookmarks: { id: string; title: string }[]; continueLearning: { id: string; title: string; courseId: string; progressPercent: number } | null }>("/learning/daily"),
  recommendations: () => api.get<{ kind: string; title: string; reason: string; topic?: string; subject?: string; difficulty?: string }[]>("/learning/recommendations"),
  enroll: (courseId: string) => api.post<{ enrolled: boolean; firstLessonId: string | null }>(`/learning/courses/${courseId}/enroll`),
  quizzes: () => api.get<{ data: { id: string; title: string; subject: string; type: string; timeLimitSeconds: number; passMark: number; description?: string }[] }>("/quizzes?page=1&limit=24"),
  startQuiz: (id: string) => api.post<{ attemptId: string; deadline?: string; timeLimitSeconds: number; passMark: number; questions: SafeQuestion[] }>(`/quizzes/${id}/start`),
  saveQuizAnswers: (attemptId: string, answers: Record<string, unknown>) => api.post(`/quizzes/attempts/${attemptId}/answers`, { answers }),
  submitQuiz: (attemptId: string) => api.post<{ id: string; score: number; maxScore: number; percentage: number; passed: boolean; status: string; timeSpentSeconds: number; awardedXp: number }>(`/quizzes/attempts/${attemptId}/submit`),
  quizResults: (attemptId: string) => api.get<{ id: string; score: number; maxScore: number; percentage: number; passed: boolean; questions: (SafeQuestion & { correctAnswer: string | string[]; explanation?: string; result?: { correct: boolean | null; marksAwarded: number; maxMarks: number } })[] }>(`/quizzes/attempts/${attemptId}`),
  exams: () => api.get<{ data: { id: string; title: string; category: string; subject: string; opensAt: string; closesAt: string; durationSeconds: number; passMark: number; status: string }[] }>("/exams?page=1&limit=24"),
  registerExam: (id: string) => api.post(`/exams/${id}/register`),
  startExam: (id: string) => api.post<{ attemptId: string; deadline?: string; durationSeconds: number; passMark: number; sections: { index: number; title: string; instructions?: string; questionIds: string[] }[]; questions: SafeQuestion[] }>(`/exams/${id}/start`),
  saveExamAnswers: (attemptId: string, answers: Record<string, unknown>, currentSection?: number) => api.post(`/exams/attempts/${attemptId}/answers`, { answers, currentSection }),
  submitExam: (attemptId: string) => api.post<{ id: string; score: number; maxScore: number; percentage: number; passed: boolean; status: string; manuallyMarked: boolean }>(`/exams/attempts/${attemptId}/submit`),
  analytics: () => api.get<{
    completedLessons: number; bookmarkedLessons: number; quizAttempts: number; examAttempts: number; totalStudySeconds: number;
    subjectPerformance: { subject: string; attempts: number; accuracy: number; totalTimeSeconds: number; totalQuestions: number }[];
    weakTopics: { topic: string; subject: string; accuracy: number }[]; strongTopics: { topic: string; subject: string; accuracy: number }[];
    improvementPercentPoints: number | null;
    recommendations: { kind: string; title: string; reason: string; topic?: string; subject?: string; difficulty?: string }[];
    examResults: { id: string; percentage: number; passed: boolean; status: string }[];
  }>("/analytics"),
  notifications: () => api.get<{ id: string; type: string; title: string; body: string; read: boolean; createdAt: string }[]>("/notifications"),
  markNotification: (id: string) => api.patch(`/notifications/${id}/read`),
  unreadCount: () => api.get<{ count: number }>("/notifications/unread-count"),
};
