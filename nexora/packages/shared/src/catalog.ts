export const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "Computer Science",
  "Programming",
  "History",
  "Geography",
  "Government",
  "Literature",
  "Economics",
  "Art & Design",
  "Music",
  "Languages",
  "Robotics",
  "Business",
  "Technology",
  "Entrepreneurship",
  "Professional Skills",
] as const;
export type Subject = (typeof SUBJECTS)[number];

export const EDUCATION_LEVELS = [
  "primary",
  "secondary",
  "high_school",
  "undergraduate",
  "postgraduate",
  "self_learner",
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const LEARNING_GOALS = [
  "Improve exam scores",
  "Learn a new subject",
  "Compete internationally",
  "Build study habits",
  "Prepare for university",
  "Explore AI & technology",
  "Help others learn",
] as const;
export type LearningGoal = (typeof LEARNING_GOALS)[number];

export const XP_LEVELS = [
  { level: 1, name: "Novice", xpRequired: 0 },
  { level: 2, name: "Explorer", xpRequired: 100 },
  { level: 3, name: "Achiever", xpRequired: 300 },
  { level: 4, name: "Scholar", xpRequired: 700 },
  { level: 5, name: "Champion", xpRequired: 1400 },
  { level: 6, name: "Mastermind", xpRequired: 2500 },
  { level: 7, name: "Nexora Legend", xpRequired: 4500 },
] as const;

export type XpLevel = (typeof XP_LEVELS)[number];
export function levelForXp(xp: number): XpLevel {
  let current: XpLevel = XP_LEVELS[0];
  for (const entry of XP_LEVELS) if (xp >= entry.xpRequired) current = entry;
  return current;
}

/** Built-in fallback catalog used only when the database has no seeded courses.
 *  No fabricated winners, scores or testimonials — competitions are upcoming. */
export const FALLBACK_CATALOG = {
  courses: [
    { id: "math-foundations", title: "Mathematics Foundations", subject: "Mathematics", level: "secondary", lessons: 12, xpReward: 240, description: "Algebra, geometry and problem-solving fundamentals." },
    { id: "cs-first-steps", title: "Computer Science First Steps", subject: "Computer Science", level: "high_school", lessons: 10, xpReward: 220, description: "Logic, algorithms and your first programs." },
    { id: "english-fluency", title: "English Fluency Sprint", subject: "English", level: "secondary", lessons: 8, xpReward: 160, description: "Grammar, vocabulary and confident speaking." },
    { id: "physics-in-motion", title: "Physics in Motion", subject: "Physics", level: "high_school", lessons: 14, xpReward: 280, description: "Forces, energy and motion made visual." },
  ],
  competitions: [
    { id: "nexora-math-sprint-1", title: "Nexora Mathematics Sprint", subject: "Mathematics", startsInDays: 7, format: "Timed quiz · Global leaderboard" },
    { id: "nexora-coding-challenge-1", title: "First Code Challenge", subject: "Programming", startsInDays: 14, format: "Problem-solving · Team & solo" },
  ],
} as const;
