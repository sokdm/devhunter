const logger = require('../config/logger');
function notFound(req, res) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }); }
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err.status) ? err.status : 500;
  if (status >= 500) logger.error({ err, path: req.path, method: req.method }, 'Request failed');
  res.status(status).json({ error: { code: err.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'), message: status === 500 ? 'An unexpected error occurred' : err.message } });
}
module.exports = { notFound, errorHandler };
