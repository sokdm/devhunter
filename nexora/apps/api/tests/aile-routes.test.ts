import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

/**
 * Route-level checks for the learning engine's public surface. These do not need
 * a database: they prove the endpoint exists, that it is safe to expose, and
 * that the subscription-protected routes reject anonymous callers before any
 * AI work (or allowance spending) can happen.
 */
const app = createApp();

describe("AILE API surface", () => {
  it("serves the price-free plan catalogue publicly", async () => {
    const res = await request(app).get("/api/v1/tutor/plans").expect(200);
    expect(res.body.success).toBe(true);
    const plans = res.body.data.plans as { id: string; limits: Record<string, number>; features: Record<string, boolean> }[];
    expect(plans.map((plan) => plan.id)).toEqual(["free", "go", "pro", "plus"]);
    expect(plans[0].limits.dailyAiMessages).toBeGreaterThan(0);
    expect(plans[3].features.simulations).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/price|amount|currency|₦|\$/i);
  });

  it("protects lesson generation, history and uploads behind authentication", async () => {
    const body = { message: "Explain photosynthesis", mode: "science", level: "standard" };
    await request(app).post("/api/v1/tutor/lessons").send(body).expect(401);
    await request(app).post("/api/v1/tutor/lessons/stream").send(body).expect(401);
    await request(app).get("/api/v1/tutor/entitlements").expect(401);
    await request(app).get("/api/v1/tutor/history").expect(401);
    await request(app).get("/api/v1/tutor/lessons/abc").expect(401);
    await request(app).post("/api/v1/tutor/lessons/abc/quiz").send({ answers: {} }).expect(401);
    await request(app).post("/api/v1/tutor/lessons/abc/progress").send({ completed: true }).expect(401);
    await request(app).delete("/api/v1/tutor/lessons/abc").expect(401);
  });

  it("keeps the original tutor endpoints protected as well", async () => {
    await request(app).get("/api/v1/tutor/models").expect(401);
    await request(app).get("/api/v1/tutor/usage").expect(401);
    await request(app).post("/api/v1/tutor/messages/stream").send({ message: "hi" }).expect(401);
    await request(app).post("/api/v1/tutor/transcribe").set("Content-Type", "audio/webm").send(Buffer.from("x")).expect(401);
    await request(app).delete("/api/v1/tutor/conversations/abc").expect(401);
  });
});
