import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().trim().transform((value) => /^https?:\/\//i.test(value) ? value : `https://${value}`).pipe(z.string().url({ message: "must be a valid public URL, for example https://nexora-web.onrender.com" })).default("http://localhost:3000"),
  ALLOWED_ORIGINS: z.string().default(""),
  JWT_ACCESS_SECRET: z.string().min(32).default("dev-only-access-secret-change-me-please-32"),
  JWT_REFRESH_SECRET: z.string().min(32).default("dev-only-refresh-secret-change-me-please-32"),
  MONGODB_URI: z.string().min(1).default("mongodb://localhost:27017/nexora"),
  REDIS_URL: z.string().url().default("redis://localhost:6379"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  // Fallback model used when a request is routed through OpenRouter. Gemini
  // Flash keeps tutoring cheap; override it in Render to change models without
  // a redeploy.
  OPENROUTER_MODEL: z.string().default("google/gemini-2.5-flash"),
  // Tessa's voice. The OpenRouter audio/speech endpoint is the default path and
  // bills against OPENROUTER_API_KEY, so a single AI key is all Tessa needs.
  OPENROUTER_TTS_MODEL: z.string().default("elevenlabs/eleven-v3"),
  OPENROUTER_TTS_VOICE: z.string().default("Rachel"),
  // Optional additional providers. Any one of them is enough for the tutor to
  // work: the platform falls back across whichever keys are configured.
  GEMINI_API_KEY: z.string().optional(),
  // Cheap, fast Gemini Flash is the tutor default; the image model draws the one
  // illustration a visual lesson may ask for (set it to an empty string to stop
  // generated illustrations and keep the built-in SVG fallback).
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  GEMINI_IMAGE_MODEL: z.string().default("gemini-2.5-flash-image"),
  // "paid" = only Go and above get generated illustrations, "all" = every plan,
  // "off" = never generate (the lesson keeps its diagram/SVG visuals).
  TUTOR_IMAGE_GENERATION: z.enum(["paid", "all", "off"]).default("paid"),
  // Quiz lab: the cheapest model writes questions and a second pass verifies
  // them before anything is stored. Both are overridable in Render.
  QUIZ_AI_MODEL: z.string().default("google/gemini-2.5-flash-lite"),
  QUIZ_VERIFIER_MODEL: z.string().default("google/gemini-2.5-flash-lite"),
  // Minimum deterministic quality score for a question to be served.
  QUIZ_BANK_MIN_QUALITY: z.coerce.number().int().min(50).max(100).default(80),
  // Hard ceiling on questions written in one request (cost control).
  QUIZ_GENERATION_BATCH: z.coerce.number().int().min(3).max(30).default(15),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  // Optional direct ElevenLabs key. When set it is the fallback if OpenRouter's
  // audio endpoint fails; the browser voice is the last resort.
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_VOICE_ID: z.string().default("21m00Tcm4TlvDq8ikWAM"),
  ELEVENLABS_MODEL: z.string().default("eleven_turbo_v2_5"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM_NAME: z.string().default("Nexora"),
  EMAIL_FROM_ADDRESS: z.string().email().default("no-reply@example.com"),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default("mailto:admin@example.com"),
  FIREBASE_PROJECT_ID: z.string().optional(),
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).max(200).default(20),
  AI_MODEL: z.string().optional(),
  // Admin bootstrap. ADMIN_* is what to set on Render; SEED_ADMIN_* kept as an
  // alias so existing deployments keep working.
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(8).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid API environment: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}${i.path[0] === "APP_URL" ? ` (received ${JSON.stringify(process.env.APP_URL ?? "<unset>")})` : ""}`).join("; ")}`);
}
const env = parsed.data;
if (env.NODE_ENV === "production") {
  if (!env.JWT_ACCESS_SECRET || env.JWT_ACCESS_SECRET.includes("dev-only")) throw new Error("JWT_ACCESS_SECRET must be a strong unique secret in production");
  if (!env.JWT_REFRESH_SECRET || env.JWT_REFRESH_SECRET.includes("dev-only")) throw new Error("JWT_REFRESH_SECRET must be a strong unique secret in production");
  if (!env.MONGODB_URI.startsWith("mongodb")) throw new Error("MONGODB_URI must be a MongoDB connection string");
  if (!env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY is required in production; Nexora's AI tutor and Tessa voice depend on it");
}
export default env;
const configuredOrigins = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
// Keep production CORS fail-closed if the optional list was omitted: only the
// configured student app origin is allowed until the admin origin is added.
export const allowedOrigins = configuredOrigins.length ? configuredOrigins : [env.APP_URL];
export const isProd = env.NODE_ENV === "production";
