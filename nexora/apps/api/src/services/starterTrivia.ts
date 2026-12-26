import { Question } from "../models/Question.js";
import { Quiz } from "../models/Quiz.js";

/**
 * Starter trivia bank. A fresh deployment otherwise has an empty question bank,
 * which makes the trivia hub look broken. Everything here is ordinary human
 * content (source: "human", status: "published") — no AI drafts — and seeding
 * is idempotent: it only runs when the bank has no published questions.
 */
const QUESTIONS: {
  type: "multiple_choice" | "true_false" | "fill_blank";
  subject: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  stem: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}[] = [
  { type: "multiple_choice", subject: "Mathematics", topic: "Algebra", difficulty: "easy", stem: "Solve for x: 3x + 6 = 21", options: ["3", "5", "7", "9"], correctAnswer: "5", explanation: "Subtract 6 from both sides: 3x = 15, then divide by 3: x = 5." },
  { type: "multiple_choice", subject: "Mathematics", topic: "Indices", difficulty: "medium", stem: "Simplify (2³)²", options: ["2⁵", "2⁶", "4⁶", "8²"], correctAnswer: "2⁶", explanation: "Multiply the exponents: 3 × 2 = 6, so (2³)² = 2⁶ = 64." },
  { type: "multiple_choice", subject: "Mathematics", topic: "Geometry", difficulty: "easy", stem: "What is the sum of the interior angles of a triangle?", options: ["90°", "180°", "270°", "360°"], correctAnswer: "180°", explanation: "Every triangle's interior angles add up to 180 degrees." },
  { type: "multiple_choice", subject: "Mathematics", topic: "Quadratic equations", difficulty: "medium", stem: "The roots of x² − 5x + 6 = 0 are…", options: ["1 and 6", "2 and 3", "−2 and −3", "−1 and 6"], correctAnswer: "2 and 3", explanation: "Factorise: (x − 2)(x − 3) = 0, so x = 2 or x = 3." },
  { type: "true_false", subject: "Mathematics", topic: "Probability", difficulty: "easy", stem: "The probability of rolling a 7 on a standard six-sided die is 1/6.", options: ["True", "False"], correctAnswer: "False", explanation: "A six-sided die cannot show 7, so the probability is 0." },
  { type: "fill_blank", subject: "Mathematics", topic: "Percentages", difficulty: "easy", stem: "15% of 200 is ____.", options: [], correctAnswer: "30", explanation: "0.15 × 200 = 30." },
  { type: "multiple_choice", subject: "Physics", topic: "Mechanics", difficulty: "easy", stem: "What is the SI unit of force?", options: ["Joule", "Newton", "Watt", "Pascal"], correctAnswer: "Newton", explanation: "Force is measured in newtons (N), where 1 N = 1 kg·m/s²." },
  { type: "multiple_choice", subject: "Physics", topic: "Electricity", difficulty: "medium", stem: "Ohm's law states that…", options: ["V = IR", "P = IV", "F = ma", "E = mc²"], correctAnswer: "V = IR", explanation: "Voltage equals current multiplied by resistance." },
  { type: "true_false", subject: "Physics", topic: "Energy", difficulty: "easy", stem: "Energy can be created and destroyed in an isolated system.", options: ["True", "False"], correctAnswer: "False", explanation: "Energy is conserved — it changes form but is never created or destroyed." },
  { type: "multiple_choice", subject: "Physics", topic: "Waves", difficulty: "medium", stem: "Which quantity is measured in hertz?", options: ["Wavelength", "Frequency", "Amplitude", "Speed"], correctAnswer: "Frequency", explanation: "One hertz is one cycle per second." },
  { type: "multiple_choice", subject: "Computer Science", topic: "Data structures", difficulty: "easy", stem: "Which structure follows first-in, first-out?", options: ["Stack", "Queue", "Tree", "Heap"], correctAnswer: "Queue", explanation: "A queue removes items in the order they were added; a stack is last-in, first-out." },
  { type: "multiple_choice", subject: "Computer Science", topic: "Algorithms", difficulty: "medium", stem: "Binary search requires the input to be…", options: ["Unsorted", "Sorted", "Unique", "Numeric"], correctAnswer: "Sorted", explanation: "Binary search halves the search space, which only works on sorted data." },
  { type: "true_false", subject: "Computer Science", topic: "Number systems", difficulty: "easy", stem: "The binary number 1010 equals 10 in decimal.", options: ["True", "False"], correctAnswer: "True", explanation: "8 + 0 + 2 + 0 = 10." },
  { type: "multiple_choice", subject: "Computer Science", topic: "Web", difficulty: "easy", stem: "Which HTTP status code means “Not Found”?", options: ["200", "301", "404", "500"], correctAnswer: "404", explanation: "404 is returned when the server cannot find the requested resource." },
  { type: "multiple_choice", subject: "English", topic: "Grammar", difficulty: "easy", stem: "Choose the correct sentence.", options: ["She don't like mangoes.", "She doesn't likes mangoes.", "She doesn't like mangoes.", "She not like mangoes."], correctAnswer: "She doesn't like mangoes.", explanation: "Third-person singular takes “doesn't” plus the base verb." },
  { type: "multiple_choice", subject: "English", topic: "Vocabulary", difficulty: "medium", stem: "Which word is closest in meaning to “meticulous”?", options: ["Careless", "Thorough", "Rapid", "Reluctant"], correctAnswer: "Thorough", explanation: "Meticulous means showing great attention to detail — thorough." },
  { type: "true_false", subject: "English", topic: "Punctuation", difficulty: "easy", stem: "A semicolon can join two independent clauses.", options: ["True", "False"], correctAnswer: "True", explanation: "A semicolon links related independent clauses without a conjunction." },
  { type: "multiple_choice", subject: "Biology", topic: "Cells", difficulty: "easy", stem: "Which organelle is known as the powerhouse of the cell?", options: ["Nucleus", "Ribosome", "Mitochondrion", "Golgi body"], correctAnswer: "Mitochondrion", explanation: "Mitochondria generate most of the cell's ATP." },
  { type: "multiple_choice", subject: "Biology", topic: "Photosynthesis", difficulty: "medium", stem: "Photosynthesis mainly takes in which gas?", options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], correctAnswer: "Carbon dioxide", explanation: "Plants take in CO₂ and release oxygen during photosynthesis." },
  { type: "fill_blank", subject: "Chemistry", topic: "Atomic structure", difficulty: "easy", stem: "The chemical symbol for sodium is ____.", options: [], correctAnswer: "Na", explanation: "Sodium's symbol comes from its Latin name, natrium." },
  { type: "multiple_choice", subject: "Chemistry", topic: "Acids and bases", difficulty: "easy", stem: "A solution with pH 3 is…", options: ["Strongly basic", "Neutral", "Acidic", "Impossible"], correctAnswer: "Acidic", explanation: "pH below 7 is acidic; below 3 is strongly acidic." },
];

const ROUNDS: { title: string; subject: string; description: string; timeLimitSeconds: number; type: "practice" | "timed" }[] = [
  { title: "Maths warm-up", subject: "Mathematics", description: "Five quick questions on algebra, indices and geometry. 25 seconds per question.", timeLimitSeconds: 600, type: "timed" },
  { title: "Science sprint", subject: "Physics", description: "Motion, electricity and waves — quick-fire science facts.", timeLimitSeconds: 600, type: "timed" },
  { title: "Computing basics", subject: "Computer Science", description: "Data structures, binary and the web.", timeLimitSeconds: 600, type: "timed" },
  { title: "English essentials", subject: "English", description: "Grammar, punctuation and vocabulary.", timeLimitSeconds: 600, type: "timed" },
];

export async function ensureStarterTrivia(): Promise<void> {
  const published = await Question.countDocuments({ status: "published" });
  if (published > 0) return;

  const created = await Question.insertMany(
    QUESTIONS.map((q) => ({ ...q, marks: 1, status: "published", source: "human" })),
  );

  const bySubject = new Map<string, unknown[]>();
  for (const question of created) {
    const list = bySubject.get(question.subject) ?? [];
    list.push(question._id);
    bySubject.set(question.subject, list);
  }

  for (const round of ROUNDS) {
    const questionIds = (bySubject.get(round.subject) ?? []) as never[];
    if (!questionIds.length) continue;
    const exists = await Quiz.exists({ title: round.title });
    if (exists) continue;
    await Quiz.create({
      title: round.title,
      description: round.description,
      subject: round.subject,
      type: round.type,
      timeLimitSeconds: round.timeLimitSeconds,
      passMark: 50,
      selection: "all",
      questionCount: questionIds.length,
      status: "published",
      questionIds,
      generatedByAi: false,
    });
  }
}
