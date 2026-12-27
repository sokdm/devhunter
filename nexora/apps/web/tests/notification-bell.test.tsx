import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The bell is a toggle, not a one-way link: tapping it opens the panel, tapping
 * it again (or clicking outside, or Escape) closes it. Tapping once to open and
 * then being unable to dismiss it was the reported annoyance.
 */
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => React.createElement("a", { href, ...props }, children),
  };
});

const notifications = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: (path: string) => (path.startsWith("/notifications") ? notifications() : Promise.resolve({ count: 2, total: 0 })),
    post: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
  },
  authApi: { me: vi.fn().mockResolvedValue({ user: { id: "u1", username: "ada", displayName: "Ada", role: "student" } }), logout: vi.fn() },
  describeRequestFailure: (_error: unknown, fallback: string) => fallback,
}));

const { AppShell } = await import("@/components/layout");

beforeEach(() => {
  notifications.mockResolvedValue([
    { id: "n1", type: "xp_award", title: "+2 XP · studying with Tessa", body: "You earned 2 XP for studying with Tessa.", read: false, createdAt: "2026-12-27T10:00:00.000Z" },
  ]);
});

afterEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe("notification bell", () => {
  it("opens on the first tap and closes on the second", async () => {
    const user = userEvent.setup();
    render(<AppShell><p>Dashboard</p></AppShell>);

    const bell = await screen.findByRole("button", { name: /Open notifications/i });
    await user.click(bell);

    expect(await screen.findByRole("dialog", { name: /Recent notifications/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText(/studying with Tessa/).length).toBeGreaterThan(0));
    expect(screen.getByRole("button", { name: /Close notifications/i })).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: /Close notifications/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    render(<AppShell><p>Dashboard</p></AppShell>);
    await user.click(await screen.findByRole("button", { name: /Open notifications/i }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
