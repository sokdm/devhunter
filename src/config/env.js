const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_URL: z.string().url().default('http://localhost:3000'), PUBLIC_APP_URL: z.string().url().optional(),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters').optional(),
  SESSION_COOKIE_NAME: z.string().default('devhunter.sid'),
  TRUST_PROXY: z.enum(['true','false']).default('false').transform(v=>v==='true'),
  ALLOWED_ORIGINS: z.string().default(''),
  PUBLIC_REGISTRATION_ENABLED: z.enum(['true', 'false']).default('true').transform(v => v === 'true'),
  MONGODB_URI: z.string().optional(), REDIS_URL: z.string().default('redis://localhost:6379'),
  OPENROUTER_API_KEY: z.string().optional(), OPENROUTER_MODEL: z.string().optional(),
  OVERPASS_URL: z.string().url().default('https://overpass-api.de/api/interpreter'), OVERPASS_TIMEOUT_MS: z.coerce.number().int().min(5000).max(60000).default(20000),
  USER_AGENT: z.string().default('DevHunterAI/0.1 (business discovery; contact the application owner for usage details)'),
  WEBSITE_RESEARCH_ENABLED: z.enum(['true','false']).default('false').transform(v => v === 'true'),
  WEBSITE_MAX_BYTES: z.coerce.number().int().positive().max(5_000_000).default(2_000_000),
  WEBSITE_TIMEOUT_MS: z.coerce.number().int().positive().max(60_000).default(12_000),
  SMTP_HOST: z.string().optional(), SMTP_PORT: z.coerce.number().int().positive().default(587), SMTP_SECURE: z.enum(['true','false']).default('false').transform(v => v === 'true'),
  SMTP_USER: z.string().optional(), SMTP_PASS: z.string().optional(), EMAIL_FROM_NAME: z.string().default('DevHunter AI'), EMAIL_FROM_ADDRESS: z.string().email().optional()
  ,EMAIL_REPLY_TO: z.string().email().optional(),
  GMAIL_CLIENT_ID: z.string().optional(), GMAIL_CLIENT_SECRET: z.string().optional(), GMAIL_REDIRECT_URI: z.string().url().optional(), GMAIL_TOKEN_ENCRYPTION_KEY: z.string().optional(), GMAIL_PUBSUB_TOPIC: z.string().optional(), GMAIL_PUBSUB_VERIFICATION_TOKEN: z.string().optional(), GMAIL_SYNC_INTERVAL_MINUTES: z.coerce.number().int().min(2).max(1440).default(10),
  GOOGLE_AUTH_REDIRECT_URI: z.string().url().optional(),
  GOOGLE_AUTH_CLIENT_ID: z.string().optional(), GOOGLE_AUTH_CLIENT_SECRET: z.string().optional(),
  UNSUBSCRIBE_BASE_URL: z.string().url().optional(), EMAIL_MAX_DAILY_SENDS: z.coerce.number().int().positive().default(100)
});
const result = schema.safeParse(process.env);
if (!result.success) throw new Error(`Invalid environment configuration: ${result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
if(result.data.NODE_ENV==='production'&&(!result.data.SESSION_SECRET||result.data.SESSION_SECRET.length<32))throw new Error('SESSION_SECRET must be set to a random value of at least 32 characters in production');
module.exports = result.data;
