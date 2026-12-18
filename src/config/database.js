const mongoose = require('mongoose');
const env = require('./env');
const logger = require('./logger');
async function connectDatabase() {
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is required. Configure your MongoDB Atlas connection string.');
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  logger.info('Connected to MongoDB');
}
function databaseStatus() { return { configured: Boolean(env.MONGODB_URI), ok: mongoose.connection.readyState === 1, state: ['disconnected','connected','connecting','disconnecting'][mongoose.connection.readyState] || 'unknown' }; }
module.exports = { connectDatabase, databaseStatus };
