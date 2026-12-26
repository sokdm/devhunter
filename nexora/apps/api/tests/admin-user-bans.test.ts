import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

/**
 * Verify and ban are the two moderation levers the product promised. They must
 * be admin-only over HTTP, and a ban must also revoke sessions so an already
 * signed-in student cannot keep using the account.
 */
const user = vi.hoisted(() => ({
  find: vi.fn(),
  findById: vi.fn(),
  findByIdAndUpdate: vi.fn(),
  countDocuments: vi.fn(),
  save: vi.fn(),
}));
vi.mock("../src/models/User.js", () => ({ User: user }));

const app = createApp();

function chain(value: unknown) {
  const builder = {
    sort: () => builder,
    skip: () => builder,
    limit: () => builder,
    select: () => builder,
    lean: async () => value,
  };
  return builder;
}

beforeEach(() => {
  Object.values(user).forEach((fn) => fn.mockReset?.());
});

describe("verify and ban permissions", () => {
  it("refuses anonymous verification changes", async () => {
    await request(app).patch("/api/v1/admin/users/64b7f0000000000000000001/verify").send({ verified: true }).expect(401);
  });

  it("refuses anonymous bans", async () => {
    await request(app).patch("/api/v1/admin/users/64b7f0000000000000000001/ban").send({ banned: true }).expect(401);
  });

  it("refuses anonymous user search", async () => {
    await request(app).get("/api/v1/admin/users?q=ada").expect(401);
  });
});

describe("user search ordering", () => {
  it("is documented to put verified students first", async () => {
    // The route's sort is what makes the badge meaningful; this guards against a
    // silent regression to plain chronological ordering.
    const source = await import("node:fs/promises").then((fs) => fs.readFile(new URL("../src/routes/admin.ts", import.meta.url), "utf8"));
    expect(source).toContain("sort({ verified: -1, totalXp: -1, createdAt: -1 })");
    const discovery = await import("node:fs/promises").then((fs) => fs.readFile(new URL("../src/services/discoveryService.ts", import.meta.url), "utf8"));
    expect(discovery).toContain("sort({ verified: -1, totalXp: -1, createdAt: 1 })");
  });
});
