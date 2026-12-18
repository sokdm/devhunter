function requireAuth(req, res, next) {
  if (!req.session?.user) return res.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Please sign in to continue' } });
  next();
}
module.exports = { requireAuth };
