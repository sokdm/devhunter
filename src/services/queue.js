const { Queue } = require('bullmq');
const Redis = require('ioredis');
const env = require('../config/env');
const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true, enableOfflineQueue: false });
const queue = new Queue('devhunter-automation', { connection });
async function enqueue(name, data, options = {}) { return queue.add(name, data, { attempts: 5, backoff: { type: 'exponential', delay: 1000 }, removeOnComplete: 1000, removeOnFail: false, timeout: 120000, ...options }); }
module.exports = { queue, connection, enqueue };
