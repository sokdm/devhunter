require('dotenv').config();
const express = require('express');
const session = require('express-session');
const { RedisStore } = require('connect-redis');
const Redis = require('ioredis');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pinoHttp = require('pino-http');
const env = require('./config/env');
const { connectDatabase } = require('./config/database');
const logger = require('./config/logger');
const authRoutes = require('./routes/auth');
const settingsRoutes = require('./routes/settings');
const workspaceRoutes = require('./routes/workspace');
const healthRoutes = require('./routes/health');
const discoveryRoutes = require('./routes/discovery');
const emailRoutes = require('./routes/email');
const emailUnsubscribeRoutes = require('./routes/email-unsubscribe');
const billingRoutes = require('./routes/billing');
const gmailPubSubRoutes = require('./routes/gmail-pubsub');
const { notFound, errorHandler } = require('./middleware/errors');
const { requireAuth } = require('./middleware/auth');
const app = express();
app.locals.cookieName = env.SESSION_COOKIE_NAME;
app.set('etag', false);
app.disable('x-powered-by');
// Render terminates TLS at its ingress and forwards X-Forwarded-Proto.
// Production must trust that ingress so secure session cookies are emitted
// for HTTPS requests even if an older service is missing TRUST_PROXY=true.
if(env.TRUST_PROXY||env.NODE_ENV==='production')app.set('trust proxy',1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(pinoHttp({ logger }));
app.use('/api', (_req,res,next)=>{res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('Pragma','no-cache');next();});
const allowedOrigins=new Set([new URL(env.APP_URL).origin,...env.ALLOWED_ORIGINS.split(',').map(x=>x.trim()).filter(Boolean).map(x=>new URL(x).origin)]);
app.use((req,res,next)=>{const origin=req.get('origin');if(origin&&allowedOrigins.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Access-Control-Allow-Headers','Content-Type,X-Requested-With');res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,DELETE,OPTIONS');if(req.method==='OPTIONS')return res.sendStatus(204);}else if(origin&&req.path.startsWith('/api'))return res.status(403).json({error:{code:'ORIGIN_NOT_ALLOWED',message:'Request origin is not allowed'}});next();});
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
const redis = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: null, enableOfflineQueue: false });
app.locals.redis = redis;
redis.on('error', err => logger.warn({ err }, 'Redis connection error'));
redis.on('ready', async () => { try { const info=await redis.info('memory'); const policy=info.match(/(?:^|\r?\n)maxmemory_policy:([^\r\n]+)/)?.[1]?.trim(); if(policy&&policy!=='noeviction')logger.warn({policy},'Redis maxmemory policy should be noeviction for BullMQ reliability'); } catch(err) { logger.warn({err},'Unable to verify Redis eviction policy'); } });
redis.connect().catch(err => logger.warn({ err }, 'Redis unavailable; session store will remain unavailable'));
const sessionConfig = { name: env.SESSION_COOKIE_NAME, secret: env.SESSION_SECRET || 'development-only-change-this-session-secret', resave: false, saveUninitialized: false, rolling: true, proxy: env.NODE_ENV === 'production', cookie: { httpOnly: true, sameSite: 'lax', secure: env.NODE_ENV === 'production', path: '/', maxAge: 1000 * 60 * 60 * 24 * 7 } };
const sessionMiddleware = session({ ...sessionConfig, store: new RedisStore({ client: redis }), unset: 'destroy' });
app.use('/api/auth', (req, res, next) => redis.status === 'ready' ? sessionMiddleware(req, res, next) : res.status(503).json({ error: { code: 'SESSION_STORE_UNAVAILABLE', message: 'Authentication is temporarily unavailable because the session store is offline.' } }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }), authRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/webhooks', express.json({limit:'64kb'}), gmailPubSubRoutes);
app.use('/api/email/unsubscribe',rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-7',legacyHeaders:false}),emailUnsubscribeRoutes);
app.use('/api', (req,res,next) => redis.status === 'ready' ? sessionMiddleware(req,res,next) : res.status(503).json({error:{code:'SESSION_STORE_UNAVAILABLE',message:'API session store is unavailable.'}}));
// The deployed Render environment used /api/gmail/callback. Keep that exact
// OAuth redirect working while the canonical endpoint remains /api/email/gmail/callback.
app.get('/api/gmail/callback', requireAuth, emailRoutes.gmailCallbackHandler);
app.use('/api', requireAuth, discoveryRoutes);
app.use('/api/settings', requireAuth, settingsRoutes);
app.use('/api', requireAuth, workspaceRoutes);
app.use('/api/email', requireAuth, emailRoutes);
app.use('/api/billing', requireAuth, billingRoutes);
app.use('/api/dashboard', (req, res, next) => redis.status === 'ready' ? sessionMiddleware(req, res, next) : res.status(503).json({ error: { code: 'SESSION_STORE_UNAVAILABLE', message: 'Dashboard session store is unavailable.' } }));
app.get('/api/dashboard', requireAuth, (req, res) => res.json({ user: req.session.user, message: 'DevHunter AI dashboard foundation is ready' }));
app.use(express.static('public'));
app.get(['/login','/register','/forgot-password','/reset-password'], (req, res, next) => res.sendFile(require('path').resolve('public/index.html'), err => err && next(err)));
app.get('*', (req, res, next) => req.accepts('html') ? res.sendFile(require('path').resolve('public/index.html'), err => err && next(err)) : next());
app.use(notFound);
app.use(errorHandler);
async function start() {
  await connectDatabase();
  const server = app.listen(env.PORT, () => logger.info({ port: env.PORT, environment: env.NODE_ENV }, 'DevHunter AI server listening'));
  function shutdown(signal) { logger.info({ signal }, 'Shutting down'); server.close(() => { redis.quit().catch(err => logger.warn({ err }, 'Redis shutdown error')); require('mongoose').disconnect().finally(() => process.exit(0)); }); setTimeout(() => process.exit(1), 10000).unref(); }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
start().catch(err => { logger.fatal({ err }, 'Server startup failed'); process.exit(1); });
