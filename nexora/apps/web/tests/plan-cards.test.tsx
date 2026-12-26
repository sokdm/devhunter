import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { invalidatePlans } from "@/lib/plans";

/**
 * Plans are published from the admin console, so the student card grid must
 * render whatever the API returns — including a plan with no price yet, which
 * must never be given a number the application invented.
 */
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
      React.createElement("a", { href, ...props }, children),
  };
});

function plan(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    slug: "go",
    name: "Go",
    tagline: "Everything in Free, with more messages",
    description: "",
    tier: "go",
    tierName: "Go",
    priceLabel: "₦2,500",
    amountMinor: null,
    currency: "NGN",
    interval: "month",
    intervalLabel: "per month",
    features: ["150 AI tutor messages a day", "Choose your AI model"],
    badge: "",
    highlight: false,
    ctaLabel: "Choose Go",
    checkoutUrl: "",
    checkoutEnabled: false,
    limits: {
      dailyAiMessages: 150, dailyVisualLessons: 40, dailyQuizSubmissions: 25,
      maxBlocksPerLesson: 32, maxUploadMb: 5, historyDays: 30, reasoningPerDay: 25, reasoningResetHours: 24,
    },
    capabilities: {},
    active: true,
    position: 1,
    ...overrides,
  };
}

function envelope(plans: unknown[]) {
  return new Response(JSON.stringify({ success: true, data: { plans } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  invalidatePlans();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("plan cards", () => {
  it("renders a published plan with its administrator-entered price", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => envelope([plan()])));
    const { PlanCards } = await import("@/components/plans/PlanCards");
    render(<PlanCards />);
    await waitFor(() => expect(screen.getByText("Go")).toBeInTheDocument());
    expect(screen.getByText("₦2,500")).toBeInTheDocument();
    expect(screen.getByText("Choose your AI model")).toBeInTheDocument();
    // No checkout URL yet, so the button never pretends to charge anyone.
    expect(screen.getByText("Payments coming soon")).toBeInTheDocument();
  });

  it("links straight to a checkout URL once a gateway is connected", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => envelope([plan({ checkoutUrl: "https://pay.example.com/go", checkoutEnabled: true, ctaLabel: "Buy Go" })])));
    const { PlanCards } = await import("@/components/plans/PlanCards");
    render(<PlanCards />);
    const link = await screen.findByRole("link", { name: "Buy Go" });
    expect(link).toHaveAttribute("href", "https://pay.example.com/go");
  });

  it("marks the student's current plan instead of selling it back to them", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => envelope([plan({ tier: "free", name: "Free", priceLabel: "" })])));
    const { PlanCards } = await import("@/components/plans/PlanCards");
    render(<PlanCards currentTier="free" />);
    await waitFor(() => expect(screen.getByText("Your current plan")).toBeInTheDocument());
    // No price means "to be announced", never a guessed figure.
    expect(screen.getByText("Price to be announced")).toBeInTheDocument();
  });

  it("shows an honest message when the catalogue is empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => envelope([])));
    const { PlanCards } = await import("@/components/plans/PlanCards");
    render(<PlanCards />);
    await waitFor(() => expect(screen.getByText(/No plans are published yet/)).toBeInTheDocument());
  });
});
