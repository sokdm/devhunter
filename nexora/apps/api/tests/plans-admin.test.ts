import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

/**
 * Plans are the only thing an administrator can publish without a deploy, so
 * both halves matter: the storefront must be public, and writing must be
 * admin-only. The catalogue can never claim more than the tier enforces.
 */
const plan = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  findByIdAndUpdate: vi.fn(),
  findByIdAndDelete: vi.fn(),
  countDocuments: vi.fn(),
  create: vi.fn(),
  updateOne: vi.fn(),
}));
vi.mock("../src/models/Plan.js", () => ({ Plan: plan }));

const app = createApp();

function chain(value: unknown) {
  const builder = {
    sort: () => builder,
    limit: () => builder,
    select: () => ({ lean: async () => value }),
    lean: async () => value,
  };
  return builder;
}

function doc(overrides: Record<string, unknown> = {}) {
  return {
    _id: "64b7f0000000000000000010",
    slug: "go",
    name: "Go",
    tagline: "Everything in Free",
    description: "",
    tier: "go",
    priceLabel: "₦2,500",
    currency: "NGN",
    interval: "month",
    features: ["150 AI tutor messages a day"],
    badge: "",
    highlight: false,
    active: true,
    position: 1,
    ctaLabel: "Choose Go",
    checkoutUrl: "",
    createdAt: new Date("2026-12-01T00:00:00Z"),
    ...overrides,
  };
}

beforeEach(() => {
  plan.find.mockReset();
  plan.findOne.mockReset();
  plan.findByIdAndUpdate.mockReset();
  plan.findByIdAndDelete.mockReset();
  plan.countDocuments.mockReset();
  plan.create.mockReset();
  plan.updateOne.mockReset();
});

describe("plan permissions", () => {
  it("publishes the storefront without authentication", async () => {
    plan.find.mockReturnValue(chain([doc()]));
    const res = await request(app).get("/api/v1/plans").expect(200);
    expect(res.body.data.plans).toHaveLength(1);
    expect(res.body.data.plans[0]).toMatchObject({ slug: "go", priceLabel: "₦2,500", tierName: "Go" });
  });

  it("never exposes an inactive plan on the storefront", async () => {
    plan.find.mockReturnValue(chain([]));
    const res = await request(app).get("/api/v1/plans").expect(200);
    // Falls back to the four tier defaults rather than an empty shopfront.
    const slugs = res.body.data.plans.map((item: { slug: string }) => item.slug);
    expect(slugs).toEqual(["free", "go", "pro", "plus"]);
    expect(res.body.data.plans.every((item: { priceLabel: string }) => item.priceLabel === "")).toBe(true);
  });

  it("refuses anonymous plan changes", async () => {
    await request(app).post("/api/v1/admin/plans").send({ name: "Go", tier: "go" }).expect(401);
    await request(app).patch("/api/v1/admin/plans/64b7f0000000000000000010").send({ active: false }).expect(401);
    await request(app).delete("/api/v1/admin/plans/64b7f0000000000000000010").expect(401);
    await request(app).get("/api/v1/admin/plans").expect(401);
  });
});

describe("plan presentation", () => {
  it("carries the enforced limits of its tier, not marketing copy", async () => {
    plan.find.mockReturnValue(chain([doc({ tier: "free", priceLabel: "" })]));
    const res = await request(app).get("/api/v1/plans").expect(200);
    const item = res.body.data.plans[0];
    expect(item.limits.dailyAiMessages).toBe(20);
    expect(item.checkoutEnabled).toBe(false);
    expect(item.capabilities.manual_model_selection).toBe(false);
  });

  it("marks checkout as enabled only when a URL exists", async () => {
    plan.find.mockReturnValue(chain([doc({ checkoutUrl: "https://pay.example.com/go" })]));
    const res = await request(app).get("/api/v1/plans").expect(200);
    expect(res.body.data.plans[0].checkoutEnabled).toBe(true);
  });
});
