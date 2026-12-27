import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Students build a quiz without any admin involvement: pick a class, subject,
 * topic, difficulty and count; the API answers with a private quiz id that the
 * player then opens.
 */
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => "/quizzes",
}));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => React.createElement("a", { href, ...props }, children),
  };
});

function envelope(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
}

const CATALOG = {
  plan: "free",
  classLevels: ["SS1", "SS2", "SS3"],
  formats: ["multiple_choice", "true_false", "multi_select"],
  subjects: ["Biology", "Mathematics"],
  topics: ["Cells", "Algebra"],
  bank: { approved: 42 },
  limits: { generationsPerDay: 3, generationsUsed: 1, generationsRemaining: 2, maxQuestions: 10, timedQuizzes: true },
};

beforeEach(() => {
  push.mockReset();
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/quiz/catalog")) return envelope(CATALOG);
    if (url.includes("/quiz/sessions")) {
      const body = JSON.parse(String(init?.body ?? "{}"));
      return new Response(JSON.stringify({
        success: true,
        data: { quizId: "quiz-123", spec: body, questionCount: body.count, timeLimitSeconds: 450, reused: 8, generated: 2, plan: "free", remainingGenerations: 1 },
      }), { status: 201, headers: { "Content-Type": "application/json" } });
    }
    return envelope({});
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("quiz builder", () => {
  it("loads the catalog and shows how many builds are left", async () => {
    const { QuizLabBuilder } = await import("@/components/quiz/QuizLabBuilder");
    render(<QuizLabBuilder />);
    await waitFor(() => expect(screen.getByText(/2 of 3 builds left today/)).toBeInTheDocument());
    expect(screen.getByLabelText("Class / level")).toBeInTheDocument();
    expect(screen.getByLabelText("Subject")).toHaveValue("Biology");
    expect(screen.getByLabelText("Topic")).toHaveValue("Cells");
  });

  it("builds a quiz and opens the player", async () => {
    const user = userEvent.setup();
    const { QuizLabBuilder } = await import("@/components/quiz/QuizLabBuilder");
    render(<QuizLabBuilder />);
    await waitFor(() => expect(screen.getByLabelText("Subject")).toHaveValue("Biology"));

    await user.selectOptions(screen.getByLabelText("Class / level"), "SS3");
    await user.selectOptions(screen.getByLabelText("Difficulty"), "hard");
    await user.click(screen.getByRole("button", { name: /Start quiz/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/quizzes/quiz-123"));
    const call = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find((entry) => String(entry[0]).includes("/quiz/sessions"));
    const body = JSON.parse(String((call?.[1] as RequestInit).body));
    expect(body).toMatchObject({ classLevel: "SS3", subject: "Biology", topic: "Cells", difficulty: "hard" });
    expect(body.formats.length).toBeGreaterThan(0);
    expect(body.timed).toBe(true);
  });

  it("reports the server's reason when the daily build allowance is spent", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/quiz/catalog")) return envelope(CATALOG);
      return new Response(JSON.stringify({ success: false, error: { message: "Free includes 3 AI quiz builds per day. Upgrade for more." } }), { status: 400, headers: { "Content-Type": "application/json" } });
    }));
    const user = userEvent.setup();
    const { QuizLabBuilder } = await import("@/components/quiz/QuizLabBuilder");
    render(<QuizLabBuilder />);
    await waitFor(() => expect(screen.getByLabelText("Subject")).toHaveValue("Biology"));
    await user.click(screen.getByRole("button", { name: /Start quiz/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/3 AI quiz builds per day/i));
    expect(push).not.toHaveBeenCalled();
  });
});

describe("daily challenge card", () => {
  it("offers today's challenge and opens it", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/quiz/daily/start")) return envelope({ quizId: "daily-1" });
      if (url.includes("/quiz/daily")) return envelope({ spec: { dayKey: "2026-12-27", subject: "Biology", topic: "Genetics", difficulty: "medium", count: 10, timed: true, secondsPerQuestion: 45 }, completed: false });
      if (url.includes("/quiz/leaderboard")) return envelope({ dayKey: "2026-12-27", rows: [], mine: null, participants: 0 });
      return envelope({});
    }));
    const user = userEvent.setup();
    const { DailyChallengeCard } = await import("@/components/quiz/DailyChallengeCard");
    render(<DailyChallengeCard />);
    await waitFor(() => expect(screen.getByText(/Biology · Genetics/)).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: /Start today's challenge/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/quizzes/daily-1"));
  });
});
