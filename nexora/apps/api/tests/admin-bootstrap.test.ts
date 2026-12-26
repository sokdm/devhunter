import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Admin bootstrap: the account that can open the admin console must come from
 * environment variables and must be self-healing on every boot. No credentials
 * are hardcoded here — the env module is mocked per test.
 */
const env: { ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string; SEED_ADMIN_EMAIL?: string; SEED_ADMIN_PASSWORD?: string } = {};
const userModel = { findOne: vi.fn(), create: vi.fn() };
const hashPassword = vi.fn(async (password: string) => `hashed:${password}`);

vi.mock("../src/config/env.js", () => ({ default: env }));
vi.mock("../src/models/User.js", () => ({ User: userModel }));
vi.mock("../src/utils/tokens.js", () => ({ hashPassword: (password: string) => hashPassword(password) }));
vi.mock("../src/config/logger.js", () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

const { adminCredentials, ensureAdminAccount } = await import("../src/services/adminBootstrap.js");

function resetEnv() {
  for (const key of Object.keys(env) as (keyof typeof env)[]) delete env[key];
}

beforeEach(() => {
  resetEnv();
  userModel.findOne.mockReset().mockResolvedValue(null);
  userModel.create.mockReset().mockResolvedValue({ _id: "created" });
  hashPassword.mockClear();
});

describe("admin credentials", () => {
  it("reads ADMIN_EMAIL / ADMIN_PASSWORD from the environment", () => {
    env.ADMIN_EMAIL = "Boss@Nexora.app";
    env.ADMIN_PASSWORD = "env-secret";
    expect(adminCredentials()).toEqual({ email: "boss@nexora.app", password: "env-secret" });
  });

  it("still accepts the legacy SEED_ADMIN variables", () => {
    env.SEED_ADMIN_EMAIL = "legacy@nexora.app";
    env.SEED_ADMIN_PASSWORD = "legacy-secret";
    expect(adminCredentials()).toEqual({ email: "legacy@nexora.app", password: "legacy-secret" });
  });

  it("prefers the new variables when both are set", () => {
    env.ADMIN_EMAIL = "new@nexora.app";
    env.ADMIN_PASSWORD = "new-secret";
    env.SEED_ADMIN_EMAIL = "old@nexora.app";
    env.SEED_ADMIN_PASSWORD = "old-secret";
    expect(adminCredentials()).toEqual({ email: "new@nexora.app", password: "new-secret" });
  });

  it("does nothing when the environment is incomplete", async () => {
    env.ADMIN_EMAIL = "only-email@nexora.app";
    expect(adminCredentials()).toBeNull();
    await expect(ensureAdminAccount()).resolves.toBeNull();
    expect(userModel.create).not.toHaveBeenCalled();
    expect(userModel.findOne).not.toHaveBeenCalled();
  });
});

describe("admin account bootstrap", () => {
  it("creates a verified, active admin on a fresh database", async () => {
    env.ADMIN_EMAIL = "admin@nexora.app";
    env.ADMIN_PASSWORD = "s3cret-pass";
    userModel.findOne
      .mockResolvedValueOnce(null) // no account for the configured email
      .mockReturnValueOnce({ select: () => ({ lean: async () => null }) }); // username is free

    await expect(ensureAdminAccount()).resolves.toEqual({ created: true, email: "admin@nexora.app", username: "admin" });
    expect(hashPassword).toHaveBeenCalledWith("s3cret-pass");
    expect(userModel.create).toHaveBeenCalledWith(expect.objectContaining({
      username: "admin",
      email: "admin@nexora.app",
      passwordHash: "hashed:s3cret-pass",
      role: "admin",
      status: "active",
      emailVerified: true,
      verified: true,
      plan: "plus",
    }));
  });

  it("repairs an existing account instead of duplicating it", async () => {
    env.ADMIN_EMAIL = "admin@nexora.app";
    env.ADMIN_PASSWORD = "rotated-pass";
    const existing = {
      username: "admin",
      role: "student",
      emailVerified: false,
      status: "suspended",
      mfaEnabled: true,
      mfaSecretEnc: "secret",
      passwordHash: "old",
      save: vi.fn(async function save(this: { passwordHash: string }) { return this; }),
    };
    userModel.findOne.mockResolvedValueOnce(existing);

    await expect(ensureAdminAccount()).resolves.toMatchObject({ created: false, username: "admin" });
    expect(existing.passwordHash).toBe("hashed:rotated-pass");
    expect(existing.role).toBe("admin");
    expect(existing.emailVerified).toBe(true);
    expect(existing.status).toBe("active");
    // A student cannot be locked out of their own dashboard by stale MFA.
    expect(existing.mfaEnabled).toBe(false);
    expect(existing.mfaSecretEnc).toBeUndefined();
    expect(existing.save).toHaveBeenCalled();
    expect(userModel.create).not.toHaveBeenCalled();
  });

  it("never demotes a super_admin back to admin", async () => {
    env.ADMIN_EMAIL = "owner@nexora.app";
    env.ADMIN_PASSWORD = "owner-pass";
    const existing = { username: "owner", role: "super_admin", save: vi.fn(async () => undefined) };
    userModel.findOne.mockResolvedValueOnce(existing);
    await ensureAdminAccount();
    expect(existing.role).toBe("super_admin");
  });

  it("avoids a username clash with a different account", async () => {
    env.ADMIN_EMAIL = "taken@nexora.app";
    env.ADMIN_PASSWORD = "taken-pass";
    userModel.findOne
      .mockResolvedValueOnce(null) // no account with that email
      .mockReturnValueOnce({ select: () => ({ lean: async () => ({ _id: "someone-else" }) }) }); // username taken

    const result = await ensureAdminAccount();
    expect(result?.username).toMatch(/^taken_[a-z0-9]{4}$/);
    expect(userModel.create).toHaveBeenCalledWith(expect.objectContaining({ email: "taken@nexora.app" }));
  });
});
