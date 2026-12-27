import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/quizzes",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

const quizzes = vi.fn();
vi.mock("@/lib/learning", () => ({ learningApi: { quizzes: () => quizzes() } }));
// The shell pulls live session/XP data; the hub itself is what we are testing.
vi.mock("@/components/layout", () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
// The quiz lab widgets have their own tests; the hub test only cares about the
// trivia list.
vi.mock("@/components/quiz/QuizLabBuilder", () => ({ QuizLabBuilder: () => <div data-testid="quiz-builder" /> }));
vi.mock("@/components/quiz/DailyChallengeCard", () => ({ DailyChallengeCard: () => <div data-testid="daily-challenge" /> }));
vi.mock("@/lib/api", () => ({
  api: { get: vi.fn().mockResolvedValue({ count: 0 }) },
  authApi: { me: vi.fn().mockResolvedValue({ user: { id: "u1", username: "s", displayName: "S", role: "student" } }), logout: vi.fn() },
  describeRequestFailure: (_e: unknown, fallback: string) => fallback,
}));

const { default: QuizzesPage } = await import("@/app/quizzes/page");

beforeEach(() => {
  quizzes.mockReset();
});

describe("trivia hub", () => {
  it("shows a real empty state instead of a permanent loading skeleton", async () => {
    quizzes.mockResolvedValue({ data: [] });
    render(<QuizzesPage />);
    expect(await screen.findByText("No trivia rounds yet")).toBeInTheDocument();
    expect(screen.getByText(/Build a quiz above/i)).toBeInTheDocument();
  });

  it("lists rounds with their timing and pass mark", async () => {
    quizzes.mockResolvedValue({
      data: [
        { id: "r1", title: "Maths warm-up", subject: "Mathematics", type: "timed", timeLimitSeconds: 600, passMark: 50 },
        { id: "r2", title: "Science sprint", subject: "Physics", type: "timed", timeLimitSeconds: 600, passMark: 60 },
      ],
    });
    render(<QuizzesPage />);
    expect(await screen.findByText("Maths warm-up")).toBeInTheDocument();
    expect(screen.getAllByText("Play trivia")).toHaveLength(2);
    expect(screen.getAllByText("10 min round")).toHaveLength(2);
    expect(screen.getByText("Pass 60%")).toBeInTheDocument();
  });

  it("filters by subject", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    quizzes.mockResolvedValue({
      data: [
        { id: "r1", title: "Maths warm-up", subject: "Mathematics", type: "timed", timeLimitSeconds: 600, passMark: 50 },
        { id: "r2", title: "Science sprint", subject: "Physics", type: "timed", timeLimitSeconds: 600, passMark: 60 },
      ],
    });
    render(<QuizzesPage />);
    await screen.findByText("Maths warm-up");
    await user.click(screen.getByRole("button", { name: "Physics" }));
    expect(screen.queryByText("Maths warm-up")).toBeNull();
    expect(screen.getByText("Science sprint")).toBeInTheDocument();
  });

  it("reports a load failure plainly", async () => {
    quizzes.mockRejectedValue(new Error("offline"));
    render(<QuizzesPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Trivia rounds could not be loaded");
  });
});
