import { describe, expect, it } from "vitest";
import { canAccessAdmin, roleHasPermission } from "@nexora/shared";

describe("role permissions", () => {
  it("students cannot moderate or read admin data", () => {
    expect(roleHasPermission("student", "course:read")).toBe(true);
    expect(roleHasPermission("student", "community:moderate")).toBe(false);
    expect(roleHasPermission("student", "admin:read")).toBe(false);
  });
  it("instructors can publish courses but not moderate", () => {
    expect(roleHasPermission("instructor", "course:publish")).toBe(true);
    expect(roleHasPermission("instructor", "group:moderate")).toBe(false);
  });
  it("only admin roles access the admin console", () => {
    expect(canAccessAdmin("admin")).toBe(true);
    expect(canAccessAdmin("super_admin")).toBe(true);
    expect(canAccessAdmin("student")).toBe(false);
    expect(canAccessAdmin(undefined)).toBe(false);
  });
});
