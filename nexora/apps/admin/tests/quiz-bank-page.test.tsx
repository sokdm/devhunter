// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The quiz bank screen is monitoring only — admins must be able to see the
 * numbers, approve or reject what the verifier was unsure about, and expand a
 * topic, without ever authoring a question by hand.
 */
vi.mock("next/navigation", () => ({
  usePathname: () => "/quizzes",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/AdminShell", async () => {
  const React = await import("react");
  return { AdminShell: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children) };
});

const STATS = {
  totals: { generated: 128, published: 96, drafts: 24, flagged: 8, generatedLast24h: 12 },
  subjects: [{ subject: "Biology", published: 40, draft: 6, flagged: 2 }],
  calibration: { served: 500, correct: 380, accuracy: 76 },
  generations: [{ id: "g1", subject: "Biology", topic: "Cells", difficulty: "medium", requested: 10, generated: 8, rejected: 2, model: "google/gemini-2.5-flash-lite", durationMs: 4200, source: "student" }],
};

const ANALYTICS = {
  totals: { attempts: 42, attemptsLast7d: 30, averagePercentage: 68, dailyParticipantsToday: 12, dailyStartedToday: 20 },
  strongestTopics: [{ subject: "Biology", topic: "Cells", accuracy: 88, attempts: 14 }],
  weakestTopics: [{ subject: "Biology", topic: "Genetics", accuracy: 42, attempts: 9 }],
};

const QUESTIONS = [
  {
    id: "q1", subject: "Biology", topic: "Cells", classLevel: "SS2", difficulty: "medium", type: "multiple_choice",
    stem: "Which organelle releases energy from glucose?", options: ["Mitochondrion", "Nucleus", "Ribosome", "Golgi body"],
    correctAnswer: "Mitochondrion", explanation: "Mitochondria carry out respiration and release usable energy as ATP.",
    status: "draft", quality: { score: 100, checks: ["options_distinct"], flags: [], verifiedBy: "deterministic-only" }, served: 0, correctServed: 0,
  },
];

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const json = (data: unknown) => new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.includes("/admin/quizzes/stats")) return json(STATS);
    if (url.includes("/admin/quizzes/analytics")) return json(ANALYTICS);
    if (url.includes("/admin/quizzes/questions")) {
      return new Response(JSON.stringify({ success: true, data: QUESTIONS, meta: { page: 1, limit: 20, total: QUESTIONS.length, totalPages: 1 } }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/auth/me")) return json({ user: { id: "a1", username: "admin", displayName: "Admin", role: "admin" } });
    return json({});
  }));
});

describe("admin quiz bank", () => {
  it("shows bank monitoring numbers, analytics and the quality queue", async () => {
    const { default: AdminQuizBankPage } = await import("@/app/quizzes/page");
    render(<AdminQuizBankPage />);
    await waitFor(() => expect(screen.getByText("Generated questions")).toBeTruthy());
    expect(screen.getByText("128")).toBeTruthy();
    expect(screen.getByText("Awaiting review")).toBeTruthy();
    expect(screen.getByText(/average 68%/)).toBeTruthy();
    expect(await screen.findByText(/Which organelle releases energy from glucose/)).toBeTruthy();
    expect(screen.getByText(/quality 100%/)).toBeTruthy();
  });

  it("approves a question from the quality queue", async () => {
    const user = userEvent.setup();
    const { default: AdminQuizBankPage } = await import("@/app/quizzes/page");
    render(<AdminQuizBankPage />);
    const approve = await screen.findByRole("button", { name: "Approve" });
    await user.click(approve);
    await waitFor(() => expect(screen.getByText(/approved and published/)).toBeTruthy());
    const call = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find((entry) => String(entry[0]).includes("/admin/quizzes/questions/q1"));
    expect(call).toBeTruthy();
    expect(String((call?.[1] as RequestInit).method)).toBe("PATCH");
  });

  it("keeps running when a monitoring endpoint fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/admin/quizzes/stats")) return new Response(JSON.stringify({ success: false, error: { message: "bank unavailable" } }), { status: 500, headers: { "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ success: true, data: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    const { default: AdminQuizBankPage } = await import("@/app/quizzes/page");
    render(<AdminQuizBankPage />);
    await waitFor(() => expect(screen.getByRole("alert").textContent ?? "").toMatch(/bank unavailable/i));
  });
});
