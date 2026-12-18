const pino = require('pino');
module.exports = pino({ level: process.env.LOG_LEVEL || 'info', redact: ['req.headers.authorization', 'req.headers.cookie', '*.access_token', '*.refresh_token', '*.password'] });
