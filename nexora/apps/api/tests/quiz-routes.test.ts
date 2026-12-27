import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

/**
 * Quiz generation costs money and the bank is moderation-sensitive, so neither
 * side may be reachable anonymously. These checks run before any database work.
 */
const app = createApp();

describe("quiz lab endpoints", () => {
  it("refuses anonymous catalog and limits reads", async () => {
    await request(app).get("/api/v1/quiz/catalog").expect(401);
    await request(app).get("/api/v1/quiz/limits").expect(401);
  });

  it("refuses anonymous quiz generation", async () => {
    await request(app)
      .post("/api/v1/quiz/sessions")
      .send({ classLevel: "SS2", subject: "Biology", topic: "Cells", formats: ["multiple_choice"], count: 10 })
      .expect(401);
  });

  it("refuses anonymous daily challenge and performance access", async () => {
    await request(app).get("/api/v1/quiz/daily").expect(401);
    await request(app).post("/api/v1/quiz/daily/start").expect(401);
    await request(app).get("/api/v1/quiz/performance").expect(401);
    await request(app).get("/api/v1/quiz/leaderboard").expect(401);
  });
});

describe("quiz bank administration", () => {
  const base = "/api/v1/admin/quizzes";

  it("refuses anonymous monitoring", async () => {
    await request(app).get(`${base}/stats`).expect(401);
    await request(app).get(`${base}/analytics`).expect(401);
    await request(app).get(`${base}/questions`).expect(401);
  });

  it("refuses anonymous moderation and bank expansion", async () => {
    await request(app).patch(`${base}/questions/64b7f0000000000000000001`).send({ action: "approve" }).expect(401);
    await request(app).post(`${base}/bank/expand`).send({ subject: "Biology", topic: "Cells" }).expect(401);
  });
});
