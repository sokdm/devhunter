// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The Users screen crashed into the route error boundary on production, which
 * from the administrator's side looks like "this admin page could not load".
 * Rendering it here keeps that from shipping again.
 */
vi.mock("next/navigation", () => ({
  usePathname: () => "/users",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/AdminShell", async () => {
  const React = await import("react");
  return { AdminShell: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children) };
});

const USERS = [
  { id: "u1", username: "ada", displayName: "Ada Obi", email: "ada@example.com", role: "student", status: "active", plan: "go", emailVerified: true, verified: true, totalXp: 4200, currentStreak: 6 },
  { id: "u2", username: "banned1", displayName: "Sam Banned", email: "sam@example.com", role: "student", status: "suspended", plan: "free", emailVerified: false, verified: false, totalXp: 10, currentStreak: 0, banReason: "Spam" },
];

function page(users: unknown[]) {
  return new Response(JSON.stringify({ success: true, data: users, meta: { page: 1, limit: 20, total: users.length, totalPages: 1 } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/admin/users")) return page(USERS);
    if (url.includes("/auth/me")) return new Response(JSON.stringify({ success: true, data: { user: { id: "a1", username: "admin", displayName: "Admin", role: "admin" } } }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ success: true, data: {} }), { status: 200, headers: { "Content-Type": "application/json" } });
  }));
});

describe("admin users screen", () => {
  it("renders accounts instead of crashing", async () => {
    const { default: AdminUsersPage } = await import("@/app/users/page");
    render(<AdminUsersPage />);
    await waitFor(() => expect(screen.getAllByText("Ada Obi").length).toBeGreaterThan(0));
    expect(screen.getAllByText(/2 accounts/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Sam Banned/).length).toBeGreaterThan(0);
  });

  it("survives a user record with missing numeric fields", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => page([{ id: "u3", username: "new", displayName: "New Student", email: "n@example.com", role: "student", status: "active", emailVerified: false, verified: false }])));
    const { default: AdminUsersPage } = await import("@/app/users/page");
    render(<AdminUsersPage />);
    await waitFor(() => expect(screen.getAllByText("New Student").length).toBeGreaterThan(0));
  });

  it("verifies a student from the row action", async () => {
    const user = userEvent.setup();
    const { default: AdminUsersPage } = await import("@/app/users/page");
    render(<AdminUsersPage />);
    await waitFor(() => expect(screen.getAllByText("Ada Obi").length).toBeGreaterThan(0));
    const buttons = screen.getAllByLabelText(/Remove the green verification badge for ada/);
    expect(buttons.length).toBeGreaterThan(0);
    await user.click(buttons[0]);
    await waitFor(() => expect(screen.getAllByText(/no longer verified/).length).toBeGreaterThan(0));
  });
});
