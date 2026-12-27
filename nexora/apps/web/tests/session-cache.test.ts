import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Performance regression: the shell, the public header and individual pages
 * each ask who is signed in. They must share one request, not fire three
 * identical /auth/me round-trips on every page load.
 */
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const { authApi, invalidateSession } = await import("@/lib/api");

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as unknown as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  invalidateSession();
  fetchMock.mockResolvedValue(jsonResponse({ success: true, data: { user: { id: "u1", username: "student" } } }));
});

describe("session lookups", () => {
  it("serves concurrent callers from a single request", async () => {
    const [a, b, c] = await Promise.all([authApi.me(), authApi.me(), authApi.me()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a.user.username).toBe("student");
    expect(b.user.username).toBe("student");
    expect(c.user.username).toBe("student");
    expect(String(fetchMock.mock.calls[0][0])).toContain("/auth/me");
  });

  it("reuses the cached session for later callers", async () => {
    await authApi.me();
    await authApi.me();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refetches after signing in or out", async () => {
    await authApi.me();
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, data: { loggedOut: true } }));
    await authApi.logout();
    await authApi.me();
    // one /auth/me, one /auth/logout, then a fresh /auth/me
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[2][0])).toContain("/auth/me");
  });

  it("does not cache a failed lookup", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ success: false, error: { code: "UNAUTHORISED", message: "Sign in" } }, 401))
      .mockResolvedValueOnce(jsonResponse({ success: false, error: { code: "UNAUTHORISED", message: "Sign in" } }, 401));
    await expect(authApi.me()).rejects.toThrow(/Sign in/i);
    await authApi.me();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[1][0])).toContain("/auth/refresh");
    expect(String(fetchMock.mock.calls[2][0])).toContain("/auth/me");
  });

  it("surfaces validation details from the API in the error message", async () => {
    invalidateSession();
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, error: { code: "VALIDATION_ERROR", message: "Validation failed", details: { model: ["Invalid model id"] } } }, 400));
    await expect(authApi.me()).rejects.toThrow(/model: Invalid model id/);
  });
});
