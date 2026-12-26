import { describe, expect, it } from "vitest";
import { CLIENT_API_BASE, buildUpstreamUrl, normalizeApiBase, resolveUpstreamApiBase } from "@/lib/api-base";

describe("api base resolution", () => {
  it("always talks to the browser through the same-origin proxy", () => {
    expect(CLIENT_API_BASE).toBe("/api/v1");
  });

  it("normalises the env values a deployment can hold", () => {
    expect(normalizeApiBase("https://nexora-api.onrender.com")).toBe("https://nexora-api.onrender.com/api/v1");
    expect(normalizeApiBase("https://nexora-api.onrender.com/")).toBe("https://nexora-api.onrender.com/api/v1");
    expect(normalizeApiBase("https://nexora-api.onrender.com/api/v1/")).toBe("https://nexora-api.onrender.com/api/v1");
    expect(normalizeApiBase("https://nexora-api.onrender.com/api")).toBe("https://nexora-api.onrender.com/api/v1");
    expect(normalizeApiBase("nexora-api.onrender.com")).toBe("https://nexora-api.onrender.com/api/v1");
    expect(normalizeApiBase("nexora-api:10000")).toBe("http://nexora-api:10000/api/v1");
    expect(normalizeApiBase("  ")).toBeNull();
    expect(normalizeApiBase("ftp://example.com")).toBeNull();
    expect(normalizeApiBase(undefined)).toBeNull();
  });

  it("reads the upstream from the server environment, in priority order", () => {
    expect(resolveUpstreamApiBase({ NODE_ENV: "production", API_URL: "https://one.example.com" })).toBe("https://one.example.com/api/v1");
    expect(resolveUpstreamApiBase({ NODE_ENV: "production", API_BASE_URL: "https://two.example.com" })).toBe("https://two.example.com/api/v1");
    expect(resolveUpstreamApiBase({ NODE_ENV: "production", BACKEND_URL: "https://three.example.com" })).toBe("https://three.example.com/api/v1");
    expect(resolveUpstreamApiBase({ NODE_ENV: "production" })).toBeNull();
  });

  it("joins path segments and query strings safely", () => {
    expect(buildUpstreamUrl("https://api.example.com/api/v1", ["tutor", "lessons", "abc"], "?limit=2")).toBe(
      "https://api.example.com/api/v1/tutor/lessons/abc?limit=2",
    );
    expect(buildUpstreamUrl("https://api.example.com/api/v1", [])).toBe("https://api.example.com/api/v1/");
  });
});
