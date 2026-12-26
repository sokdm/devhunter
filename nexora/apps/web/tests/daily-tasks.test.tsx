import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const missions = vi.fn();
const claimMission = vi.fn();
vi.mock("@/lib/gamification", () => ({ gamificationApi: { missions: () => missions(), claimMission: (id: string) => claimMission(id) } }));

const { DailyTasks } = await import("@/components/DailyTasks");

const today = {
  dayKey: "2026-12-26",
  missions: [
    { id: "login_1", title: "Show up", description: "Open Nexora today", xp: 5, progress: 1, target: 1, completed: true, claimed: false },
    { id: "tutor_1", title: "Study with Tessa", description: "Ask the tutor 3 questions", xp: 15, progress: 1, target: 3, completed: false, claimed: false },
    { id: "quiz_1", title: "Quiz run", description: "Finish a quiz", xp: 15, progress: 1, target: 1, completed: true, claimed: true },
  ],
};

beforeEach(() => {
  missions.mockReset();
  claimMission.mockReset();
  missions.mockResolvedValue(today);
});

describe("daily tasks card", () => {
  it("shows real progress, claimable XP and the daily reset day", async () => {
    render(<DailyTasks />);
    expect(await screen.findByText("Show up")).toBeInTheDocument();
    expect(screen.getByText(/2026-12-26/)).toBeInTheDocument();
    expect(screen.getByText("1/3")).toBeInTheDocument();
    // One mission is complete and unclaimed, so the running total is 5 XP.
    expect(screen.getByText("5 XP ready")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Claim/i })).toBeInTheDocument();
    const progress = screen.getByRole("progressbar", { name: "Study with Tessa progress" });
    expect(progress).toHaveAttribute("aria-valuenow", "33");
  });

  it("claims a completed mission and reloads with the awarded amount", async () => {
    const user = userEvent.setup();
    claimMission.mockResolvedValue({ xpAwarded: 5 });
    render(<DailyTasks />);
    await user.click(await screen.findByRole("button", { name: /Claim/i }));
    expect(claimMission).toHaveBeenCalledWith("login_1");
    expect(await screen.findByRole("status")).toHaveTextContent("+5 XP claimed");
    expect(missions).toHaveBeenCalledTimes(2);
  });

  it("does not offer a claim for missions already claimed or still in progress", async () => {
    render(<DailyTasks />);
    await screen.findByText("Show up");
    const claims = screen.getAllByRole("button", { name: /Claim/i });
    // Only the completed, unclaimed mission gets a button.
    expect(claims).toHaveLength(1);
    expect(screen.getByText("Claimed")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });

  it("surfaces a claim failure without pretending the XP arrived", async () => {
    const user = userEvent.setup();
    claimMission.mockRejectedValue(new Error("Already claimed today"));
    render(<DailyTasks />);
    await user.click(await screen.findByRole("button", { name: /Claim/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already claimed today");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("reports when daily tasks cannot be loaded", async () => {
    missions.mockRejectedValue(new Error("offline"));
    render(<DailyTasks />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Daily tasks could not be loaded.");
  });

  it("shows a loading line before the missions arrive", async () => {
    missions.mockReturnValue(new Promise(() => undefined));
    render(<DailyTasks title="Today" />);
    expect(screen.getByRole("region", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByText(/Loading today/)).toBeInTheDocument();
    await waitFor(() => expect(missions).toHaveBeenCalled());
  });
});
