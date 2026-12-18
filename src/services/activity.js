const { ActivityLog } = require('../models');
async function recordActivity({ ownerId, eventType, action, entityType = 'system', entityId, taskId, workerId, status, durationMs, details = {} }) {
  return ActivityLog.create({ ownerId, eventType, action, entityType, entityId, taskId, workerId, status, durationMs, details });
}
module.exports = { recordActivity };
