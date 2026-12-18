const express = require('express');
const { databaseStatus } = require('../config/database');
const router = express.Router();
router.get('/', async (req, res) => {
  const db = databaseStatus();
  const redis=req.app.locals.redis;
  const redisStatus={configured:Boolean(redis),ok:redis?.status==='ready',state:redis?.status||'missing'};
  const healthy = db.ok && redisStatus.ok;
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', timestamp: new Date().toISOString(), services: { database: db, redis:redisStatus } });
});
module.exports = router;
