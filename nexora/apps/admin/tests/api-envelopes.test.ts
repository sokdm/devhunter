import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminApi, adminLearningApi } from "@/lib/api";

/**
 * Regression: `request` returns the envelope's `data` only, so a paginated
 * endpoint used to arrive as a bare array. Reading `.data` off it produced an
 * empty table (“0 accounts”) on the Users, Subjects, Exams and Quizzes screens.
 */
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("paginated lists", () => {
  it("unwraps data and keeps the meta needed for paging", async () => {
    fetchMock.mockResolvedValue(json({
      success: true,
      data: [{ id: "u1", username: "ada", displayName: "Ada", email: "ada@example.com", role: "student", status: "active", emailVerified: true, verified: true, totalXp: 1200, currentStreak: 3 }],
      meta: { page: 1, limit: 20, total: 41, totalPages: 3 },
    }));

    const result = await adminApi.users(1, 20, { q: "ada" });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].username).toBe("ada");
    expect(result.meta).toEqual({ page: 1, limit: 20, total: 41, totalPages: 3 });
  });

  it("sends the search and filter parameters it was given", async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: [], meta: { page: 2, limit: 20, total: 0, totalPages: 1 } }));
    await adminApi.users(2, 20, { q: "ada", status: "banned", verified: "true" });
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain("page=2");
    expect(url).toContain("q=ada");
    expect(url).toContain("status=banned");
    expect(url).toContain("verified=true");
  });

  it("falls back to empty data instead of throwing when the body is odd", async () => {
    fetchMock.mockResolvedValue(json({ success: true }));
    const result = await adminApi.users();
    expect(result.data).toEqual([]);
    expect(result.meta.total).toBe(0);
    expect(result.meta.totalPages).toBe(1);
  });

  it("reports an API failure as an actionable message", async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: { message: "Insufficient permissions" } }, 403));
    await expect(adminApi.users()).rejects.toThrow("Insufficient permissions");
  });

  it("keeps the other paginated screens working", async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: [{ id: "s1", name: "Physics", category: "science" }], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } }));
    await expect(adminLearningApi.subjects()).resolves.toMatchObject({ data: [{ name: "Physics" }], meta: { total: 1 } });
  });
});

describe("non-paginated replies", () => {
  it("still returns plain data", async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { users: 42, verified: 3, verifiedBadges: 2, banned: 1, publishedCourses: 0, upcomingCompetitions: 0, activeLast7Days: 0 } }));
    await expect(adminApi.stats()).resolves.toMatchObject({ users: 42, verifiedBadges: 2, banned: 1 });
  });
});
