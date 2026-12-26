import { Router } from "express";
import { dailyLoginReward } from "../services/xpService.js";
import { z } from "zod";
import { forgotPasswordOtpSchema, loginSchema, onboardingSchema, refreshSchema, registerSchema, resetPasswordOtpSchema, verifyEmailSchema } from "@nexora/shared";
import { validateBody } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { send, unauthorized } from "../utils/response.js";
import { COOKIE_REFRESH } from "../utils/tokens.js";
import * as auth from "../services/authService.js";

export const authRouter = Router();

authRouter.post("/register", validateBody(registerSchema), async (req, res, next) => {
  try {
    const result = await auth.register(req.body);
    return send(res, result, 201);
  } catch (e) { next(e); }
});

authRouter.post("/login", validateBody(loginSchema), async (req, res, next) => {
  try {
    const user = await auth.login(req.body.identifier, req.body.password);
    // Administrators with MFA enabled must complete a second factor before
    // any session is issued.
    if (user.mfaEnabled) {
      return send(res, { mfaRequired: true, challengeToken: auth.issueMfaChallenge(String(user._id)) });
    }
    await auth.issueSession(res, user);
    // Showing up earns XP — once per day, enforced by the XP ledger.
    const daily = await dailyLoginReward(String(user._id), String(user.timeZone ?? "UTC")).catch(() => null);
    return send(res, { user: auth.toPublicUser(user), dailyReward: daily });
  } catch (e) { next(e); }
});

authRouter.post("/mfa/verify", validateBody(z.object({ challengeToken: z.string().min(1).max(4096), code: z.string().regex(/^\d{6}$/) })), async (req, res, next) => {
  try {
    const user = await auth.verifyMfaChallenge(String(req.body?.challengeToken ?? ""), String(req.body?.code ?? ""));
    await auth.issueSession(res, user);
    return send(res, { user: auth.toPublicUser(user) });
  } catch (e) { next(e); }
});

authRouter.post("/mfa/enroll", requireAuth, async (req, res, next) => {
  try { return send(res, await auth.enrollMfa(req.user!.id)); } catch (e) { next(e); }
});

authRouter.post("/mfa/confirm", requireAuth, validateBody(z.object({ code: z.string().regex(/^\d{6}$/) })), async (req, res, next) => {
  try { return send(res, await auth.confirmMfa(req.user!.id, String(req.body?.code ?? ""))); } catch (e) { next(e); }
});

authRouter.post("/mfa/disable", requireAuth, validateBody(z.object({ password: z.string().min(1).max(128) })), async (req, res, next) => {
  try { return send(res, await auth.disableMfa(req.user!.id, String(req.body?.password ?? ""))); } catch (e) { next(e); }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    await auth.logout(req.cookies?.[COOKIE_REFRESH]);
    auth.clearAuthCookies(res);
    return send(res, { loggedOut: true });
  } catch (e) { next(e); }
});

authRouter.post("/refresh", validateBody(refreshSchema), async (req, res, next) => {
  try {
    if (!req.cookies?.[COOKIE_REFRESH]) throw unauthorized("No refresh token");
    const user = await auth.refreshSession(res, req.cookies[COOKIE_REFRESH]);
    return send(res, { user: auth.toPublicUser(user as Record<string, unknown>) });
  } catch (e) { next(e); }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const { User } = await import("../models/User.js");
    const user = await User.findById(req.user!.id).lean();
    if (!user) return next(unauthorized());
    // A returning session also counts as "showing up today"; duplicates are
    // impossible because the XP ledger dedupes by day key.
    const daily = await dailyLoginReward(req.user!.id, String((user as { timeZone?: string }).timeZone ?? "UTC")).catch(() => null);
    return send(res, { user: auth.toPublicUser(user as Record<string, unknown>), dailyReward: daily });
  } catch (e) { next(e); }
});

authRouter.post("/verify-email", validateBody(verifyEmailSchema), async (req, res, next) => {
  try {
    const result = await auth.verifyEmail(req.body.token);
    await auth.issueSession(res, result.user);
    return send(res, { verified: true, user: auth.toPublicUser(result.user) });
  } catch (e) { next(e); }
});

authRouter.post("/forgot-password", validateBody(forgotPasswordOtpSchema), async (req, res, next) => {
  try { return send(res, await auth.requestPasswordResetOtp(req.body.email)); } catch (e) { next(e); }
});

authRouter.post("/reset-password", validateBody(resetPasswordOtpSchema), async (req, res, next) => {
  try { return send(res, await auth.resetPasswordWithOtp(req.body.email, req.body.code, req.body.password)); } catch (e) { next(e); }
});

authRouter.patch("/onboarding", requireAuth, validateBody(onboardingSchema), async (req, res, next) => {
  try { return send(res, { user: await auth.completeOnboarding(req.user!.id, req.body) }); } catch (e) { next(e); }
});
