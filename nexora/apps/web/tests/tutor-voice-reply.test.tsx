import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Regression: a spoken question used to come back as text only, so Tessa
 * "said nothing". Every answer path must now hand its text to the speech layer.
 */
const speakText = vi.fn(async (_text: string, _options?: unknown) => "server" as const);
vi.mock("@/lib/speech", () => ({
  speakText: (text: string, options?: unknown) => speakText(text, options),
  stopSpeech: vi.fn(),
  browserCanSpeak: () => true,
}));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
      React.createElement("a", { href, ...props }, children),
  };
});

const ENTITLEMENTS = {
  plan: "free",
  name: "Free",
  rank: 0,
  features: {
    visual_lessons: true, interactive_blocks: true, simulations: false, quizzes: true,
    advanced_quizzes: false, flashcards: false, charts: true, diagrams: true, images: true,
    formulas: true, manual_model_selection: false, premium_models: false, save_lessons: false,
    bookmarks: false, uploads: false, voice_tutor: true, lesson_history: false,
  },
  quizTypes: ["multiple_choice", "true_false"],
  limits: { dailyAiMessages: 20, dailyVisualLessons: 5, dailyQuizSubmissions: 2, maxBlocksPerLesson: 12, maxUploadMb: 0, historyDays: 3 },
  usage: { aiMessages: 0, visualLessons: 0, quizSubmissions: 0 },
  remaining: { aiMessages: 20, visualLessons: 5, quizSubmissions: 2 },
  resetAt: "2026-12-27T00:00:00.000Z",
  catalogue: [],
};

function envelope(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
}

function answerStream(text: string) {
  const body = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, conversationId: "c1" })}\n\n`));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

afterEach(() => {
  speakText.mockClear();
  window.localStorage.clear();
});

describe("spoken replies", () => {
  it("reads a plain-streamed answer aloud", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/tutor/entitlements")) return envelope(ENTITLEMENTS);
      if (url.endsWith("/tutor/models")) return envelope({
        models: [{ id: "qwen/qwen-2.5-7b-instruct", name: "Qwen 2.5 7B", provider: "openrouter", premium: false, reasoning: false, isDefault: true, available: true }],
        source: "configured",
        selection: false,
        defaultModel: "qwen/qwen-2.5-7b-instruct",
        reasoning: { perWindow: 3, resetHours: 24 },
        providers: ["openrouter"],
      });
      if (url.endsWith("/tutor/conversations")) return envelope([]);
      if (url.includes("/tutor/history")) return envelope({ plan: "free", historyDays: 3, items: [] });
      if (url.endsWith("/tutor/messages/stream")) return answerStream("Photosynthesis turns light into sugar.");
      return envelope({});
    }));

    const user = userEvent.setup();
    const { TutorChat } = await import("@/components/tutor/chat");
    render(<TutorChat />);
    // Plain conversational path (visual lessons off) is the one that used to stay silent.
    await user.click(screen.getByRole("button", { name: /Learning controls/ }));
    await user.click(screen.getByRole("switch", { name: /Visual lessons/ }));
    await user.type(screen.getByLabelText("Ask the AI tutor"), "What is photosynthesis?");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => expect(screen.getByText(/Photosynthesis turns light into sugar/)).toBeInTheDocument());
    await waitFor(() => expect(speakText).toHaveBeenCalledWith(
      expect.stringContaining("Photosynthesis turns light into sugar"),
      expect.objectContaining({ onEnd: expect.any(Function) }),
    ));
    vi.unstubAllGlobals();
  });
});
