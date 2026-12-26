import type { NextFunction, Request, Response } from "express";
import { COOKIE_ACCESS, verifyAccessToken } from "../utils/tokens.js";
import { forbidden, unauthorized } from "../utils/response.js";
import { User } from "../models/User.js";
import { normalizePlan, roleHasPermission, type PlanId } from "@nexora/shared";
import type { Permission, Role } from "@nexora/shared";

export interface AuthedUser {
  id: string;
  username: string;
  role: Role;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  plan: PlanId;
}
declare global {
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[COOKIE_ACCESS] ?? req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) throw new Error("missing");
    const claims = verifyAccessToken(token);
    const user = await User.findById(claims.sub).select("username role emailVerified onboardingCompleted status plan").lean();
    if (!user || user.status !== "active") throw new Error("inactive");
    req.user = {
      id: String(user._id),
      username: user.username,
      role: user.role as Role,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted,
      plan: normalizePlan(user.plan),
    };
    next();
  } catch {
    next(unauthorized());
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.cookies?.[COOKIE_ACCESS] && !req.headers.authorization) return next();
  return requireAuth(req, _res, next);
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roleHasPermission(req.user.role, permission)) return next(Object.assign(new Error("Insufficient permissions"), { status: 403 }));
    // Use ApiError shape via forbidden helper for consistent envelope:
    next();
  };
}
// (kept simple: permission check above uses plain error; routes also use requireRole below)

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(Object.assign(new Error("Insufficient permissions"), { status: 403, code: "FORBIDDEN" }));
    }
    next();
  };
}
