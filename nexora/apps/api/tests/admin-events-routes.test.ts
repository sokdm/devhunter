import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

/**
 * Event administration is powerful, so it must be impossible to reach without
 * an authenticated administrator. These checks run before any database work.
 */
const app = createApp();
const base = "/api/v1/admin/events";

describe("admin event endpoints", () => {
  it("refuses anonymous event listing", async () => {
    await request(app).get(base).expect(401);
  });

  it("refuses anonymous event creation", async () => {
    const body = { title: "Friday Physics Sprint", subject: "Physics", startsAt: new Date(Date.now() + 3_600_000).toISOString(), durationMinutes: 60 };
    await request(app).post(base).send(body).expect(401);
  });

  it("refuses anonymous status changes", async () => {
    await request(app).patch(`${base}/64b7f0000000000000000001`).send({ status: "live" }).expect(401);
  });

  it("still protects the existing tournament endpoints", async () => {
    await request(app).post("/api/v1/admin/tournaments").send({}).expect(401);
    await request(app).post("/api/v1/admin/competitions/weekly/finalize").send({}).expect(401);
  });
});
