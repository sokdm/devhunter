"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Loader2, Sparkles, Timer } from "lucide-react";
import { Button, Card, Label, Select } from "@/components/ui";
import { quizLabApi, type QuizCatalog, type QuizSpecInput } from "@/lib/quizLab";
import { describeRequestFailure } from "@/lib/api";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const FORMATS = [
  { id: "multiple_choice", label: "Multiple choice" },
  { id: "true_false", label: "True / False" },
  { id: "multi_select", label: "Multi-select" },
] as const;

const inputCls = "w-full rounded-xl border border-mist-200 bg-white px-3 py-2.5 text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-white";

/**
 * The quiz builder: class/level, subject, topic, difficulty, formats, how many
 * questions and whether the round is timed. The server decides which questions
 * are reused from the bank and which are written by the AI, so this component
 * never needs to know what is cached.
 */
export function QuizLabBuilder({ initial }: { initial?: Partial<QuizSpecInput> }) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<QuizCatalog | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [spec, setSpec] = useState<QuizSpecInput>({
    classLevel: initial?.classLevel ?? "SS2",
    subject: initial?.subject ?? "",
    topic: initial?.topic ?? "",
    difficulty: initial?.difficulty ?? "medium",
    count: initial?.count ?? 10,
    formats: initial?.formats ?? ["multiple_choice", "true_false"],
    timed: initial?.timed ?? true,
    secondsPerQuestion: initial?.secondsPerQuestion ?? 45,
  });
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    quizLabApi.catalog()
      .then((data) => {
        const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
        const topics = Array.isArray(data?.topics) ? data.topics : [];
        const maxQuestions = Number(data?.limits?.maxQuestions) || 10;
        setCatalog({
          ...data,
          subjects,
          topics,
          classLevels: Array.isArray(data?.classLevels) && data.classLevels.length ? data.classLevels : ["SS1", "SS2", "SS3"],
          bank: { approved: Number(data?.bank?.approved) || 0 },
          limits: {
            generationsPerDay: Number(data?.limits?.generationsPerDay) || 0,
            generationsUsed: Number(data?.limits?.generationsUsed) || 0,
            generationsRemaining: Number(data?.limits?.generationsRemaining) || 0,
            maxQuestions,
            timedQuizzes: data?.limits?.timedQuizzes !== false,
          },
        });
        setSpec((current) => ({
          ...current,
          subject: current.subject || subjects[0] || "",
          topic: current.topic || topics[0] || "",
          count: Math.min(current.count, maxQuestions),
        }));
      })
      .catch((failure) => setCatalogError(describeRequestFailure(failure, "The quiz lab could not load. Check your connection and try again.")));
  }, []);

  const maxQuestions = catalog?.limits.maxQuestions ?? 10;
  const remaining = catalog?.limits.generationsRemaining ?? null;
  const canBuild = useMemo(
    () => Boolean(spec.subject.trim() && spec.topic.trim() && spec.classLevel.trim() && spec.formats.length && !building),
    [spec, building],
  );

  function toggleFormat(id: (typeof FORMATS)[number]["id"]) {
    setSpec((current) => {
      const has = current.formats.includes(id);
      const next = has ? current.formats.filter((format) => format !== id) : [...current.formats, id];
      return { ...current, formats: next.length ? next : current.formats };
    });
  }

  async function build() {
    setBuilding(true);
    setError("");
    setNotice("");
    try {
      const session = await quizLabApi.createSession({ ...spec, count: Math.min(spec.count, maxQuestions) });
      setNotice(`Your quiz is ready — ${session.questionCount} questions, ${session.generated > 0 ? `${session.generated} newly written` : "all reused from the bank"}.`);
      router.push(`/quizzes/${session.quizId}`);
    } catch (failure) {
      setError(describeRequestFailure(failure, "That quiz could not be built. Try again in a moment."));
      setBuilding(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold"><Sparkles size={18} className="text-brand-600" /> Build a quiz</h2>
          <p className="mt-1 text-sm text-ink-700/75 dark:text-mist-200">
            Pick your class, subject, topic and difficulty. Questions come from Nexora&apos;s approved bank first and are written by AI only when the bank has nothing suitable.
          </p>
        </div>
        {remaining !== null && (
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-200">
            {remaining} of {catalog?.limits.generationsPerDay} builds left today
          </span>
        )}
      </div>

      {catalogError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{catalogError}</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="quiz-class">Class / level</Label>
          <Select id="quiz-class" value={spec.classLevel} onChange={(event) => setSpec({ ...spec, classLevel: event.target.value })}>
            {(catalog?.classLevels ?? ["SS1", "SS2", "SS3"]).map((level) => <option key={level} value={level}>{level}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="quiz-subject">Subject</Label>
          <input
            id="quiz-subject"
            list="quiz-subjects"
            value={spec.subject}
            onChange={(event) => setSpec({ ...spec, subject: event.target.value })}
            placeholder="e.g. Biology"
            className={inputCls}
          />
          <datalist id="quiz-subjects">{(catalog?.subjects ?? []).map((subject) => <option key={subject} value={subject} />)}</datalist>
        </div>
        <div>
          <Label htmlFor="quiz-topic">Topic</Label>
          <input
            id="quiz-topic"
            list="quiz-topics"
            value={spec.topic}
            onChange={(event) => setSpec({ ...spec, topic: event.target.value })}
            placeholder="e.g. Cell division"
            className={inputCls}
          />
          <datalist id="quiz-topics">{(catalog?.topics ?? []).map((topic) => <option key={topic} value={topic} />)}</datalist>
        </div>
        <div>
          <Label htmlFor="quiz-difficulty">Difficulty</Label>
          <Select id="quiz-difficulty" value={spec.difficulty} onChange={(event) => setSpec({ ...spec, difficulty: event.target.value as QuizSpecInput["difficulty"] })}>
            {DIFFICULTIES.map((level) => <option key={level} value={level}>{level[0].toUpperCase() + level.slice(1)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="quiz-count">Questions: {spec.count}</Label>
          <input
            id="quiz-count"
            type="range"
            min={3}
            max={maxQuestions}
            value={spec.count}
            onChange={(event) => setSpec({ ...spec, count: Number(event.target.value) })}
            className="w-full accent-brand-600"
          />
        </div>
        <div>
          <Label htmlFor="quiz-seconds">Seconds per question: {spec.timed ? spec.secondsPerQuestion : "untimed"}</Label>
          <input
            id="quiz-seconds"
            type="range"
            min={15}
            max={120}
            step={5}
            value={spec.secondsPerQuestion}
            disabled={!spec.timed}
            onChange={(event) => setSpec({ ...spec, secondsPerQuestion: Number(event.target.value) })}
            className="w-full accent-brand-600 disabled:opacity-40"
          />
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-medium text-ink-700 dark:text-mist-200">Question formats</legend>
        <div className="flex flex-wrap gap-2">
          {FORMATS.map((format) => {
            const active = spec.formats.includes(format.id);
            return (
              <button
                key={format.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleFormat(format.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "border-brand-500 bg-brand-600 text-white" : "border-mist-200 text-ink-700 dark:border-ink-700 dark:text-mist-200"}`}
              >
                {format.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium text-ink-700 dark:text-mist-200">
          <input type="checkbox" checked={spec.timed} onChange={(event) => setSpec({ ...spec, timed: event.target.checked })} className="accent-brand-600" />
          <Timer size={15} /> Timed quiz
        </label>
        <Button onClick={build} disabled={!canBuild} className="ml-auto inline-flex items-center gap-2">
          {building ? <Loader2 size={16} className="animate-spin" /> : <BookOpenCheck size={16} />}
          {building ? "Building your quiz…" : "Start quiz"}
        </Button>
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">{error}</p>}
      {notice && <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}
      {catalog && catalog.bank.approved === 0 && (
        <p className="mt-3 text-xs text-ink-700/60 dark:text-mist-200/70">
          The bank is empty for now, so your first quizzes are written by AI and saved for every student after you.
        </p>
      )}
    </Card>
  );
}
