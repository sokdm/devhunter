import nodemailer from "nodemailer";
import env from "../config/env.js";
import { logger } from "../config/logger.js";

let transporter: nodemailer.Transporter | null = null;
export function isEmailConfigured() {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}
function getTransporter() {
  if (transporter) return transporter;
  if (!isEmailConfigured()) return null;
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<{ delivered: boolean }> {
  const t = getTransporter();
  if (!t) {
    // Honest dev behaviour: never pretend mail was delivered.
    logger.warn({ to, subject }, "SMTP not configured — email not sent (dev mode)");
    return { delivered: false };
  }
  await t.sendMail({ from: `"${env.EMAIL_FROM_NAME}" <${env.EMAIL_FROM_ADDRESS}>`, to, subject, html });
  return { delivered: true };
}

export async function sendVerificationEmail(email: string, token: string) {
  const url = `${env.APP_URL}/verify-email?token=${token}`;
  return sendEmail(email, "Verify your Nexora account", `<p>Welcome to Nexora!</p><p>Please confirm your email address:</p><p><a href="${url}">Verify my account</a></p><p>If you did not create this account, you can ignore this email.</p>`);
}
export async function sendPasswordResetEmail(email: string, token: string) {
  const url = `${env.APP_URL}/reset-password?token=${token}`;
  return sendEmail(email, "Reset your Nexora password", `<p>We received a password reset request.</p><p><a href="${url}">Reset my password</a></p><p>This link expires in one hour. If you did not request this, ignore this email.</p>`);
}
