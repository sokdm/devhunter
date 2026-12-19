const express = require('express');
const { z } = require('zod');
const auth = require('../services/auth');
const router = express.Router();
const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(128) });
function parse(schema, req) { const r = schema.safeParse(req.body); if (!r.success) { const e = new Error(r.error.issues[0].message); e.status = 400; throw e; } return r.data; }
function attach(req, user) { req.session.user = user; }
function establishSession(req, user, res, status = 200, next) {
  req.session.regenerate(err => {
    if (err) return next(err);
    attach(req, user);
    req.session.save(saveError => saveError ? next(saveError) : res.status(status).json({ user }));
  });
}
router.post('/login', async (req, res, next) => { try { const body = parse(credentials, req); const user = await auth.signIn(body.email, body.password); establishSession(req, user, res, 200, next); } catch (e) { next(e); } });
router.post('/register', async (req, res, next) => { try { const body = parse(credentials, req); const user = await auth.signUp(body.email, body.password); establishSession(req, user, res, 201, next); } catch (e) { next(e); } });
router.post('/logout', (req, res, next) => req.session.destroy(err => err ? next(err) : res.clearCookie(req.app.locals.cookieName).status(204).end()));
router.post('/forgot-password', async (req, res, next) => { try { const { email } = parse(z.object({ email: z.string().email() }), req); await auth.requestReset(email); res.json({ message: 'If the account exists, a reset email will be sent' }); } catch (e) { next(e); } });
router.post('/reset-password', async (req, res, next) => { try { const b = parse(z.object({ token: z.string(), password: z.string().min(8).max(128) }), req); await auth.updatePassword(b.token, b.password); res.json({ message: 'Password updated' }); } catch (e) { next(e); } });
router.get('/me', (req, res) => req.session?.user ? res.json({ user: req.session.user }) : res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Please sign in' } }));
router.get('/config', async (_req, res, next) => { try { res.json({ registrationEnabled: await auth.registrationStatus() }); } catch (e) { next(e); } });
module.exports = router;
