export const ROLES = [
  "student",
  "group_moderator",
  "community_moderator",
  "instructor",
  "admin",
  "super_admin",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  group_moderator: "Group moderator",
  community_moderator: "Community moderator",
  instructor: "Instructor / content creator",
  admin: "Administrator",
  super_admin: "Super administrator",
};

export const PERMISSIONS = [
  "profile:read",
  "profile:write",
  "course:read",
  "course:create",
  "course:publish",
  "lesson:create",
    "quiz:create",
    "quiz:publish",
    "exam:create",
  "competition:create",
  "competition:manage",
  "community:moderate",
  "group:moderate",
  "admin:read",
  "admin:write",
  "user:impersonate",
  "group:manage",
  "chat:moderate",
  "user:restrict",
  "exam:mark",
  "subject:manage",
  "question:review",
  "system:manage",
  "gamification:manage",
  "prize:manage",
  "tournament:manage",
  "announcement:manage",
  "user:ban",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Single source of truth. Enforced server-side — never trust UI hiding. */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  student: ["profile:read", "profile:write", "course:read"],
  group_moderator: ["profile:read", "profile:write", "course:read", "group:moderate"],
  community_moderator: [
    "profile:read",
    "profile:write",
    "course:read",
    "community:moderate",
    "group:moderate",
    "group:manage",
    "chat:moderate",
    "user:restrict",
  ],
  instructor: [
    "profile:read",
    "profile:write",
    "course:read",
    "course:create",
    "course:publish",
    "lesson:create",
    "quiz:create",
    "quiz:publish",
    "exam:create",
  ],
  admin: [
    "profile:read",
    "profile:write",
    "course:read",
    "course:create",
    "course:publish",
    "lesson:create",
    "quiz:create",
    "quiz:publish",
    "exam:create",
    "competition:create",
    "competition:manage",
    "community:moderate",
    "group:moderate",
    "group:manage",
    "chat:moderate",
    "user:restrict",
    "admin:read",
    "admin:write",
    "quiz:create",
    "quiz:publish",
    "exam:create",
    "exam:mark",
    "subject:manage",
    "question:review",
    "gamification:manage",
    "prize:manage",
    "tournament:manage",
    "announcement:manage",
    "user:ban",
  ],
  super_admin: [...PERMISSIONS],
};

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessAdmin(role: Role | undefined): boolean {
  return role === "admin" || role === "super_admin";
}
