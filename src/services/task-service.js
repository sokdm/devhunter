const {AutomationTask}=require('../models');
async function createTask(ownerId,taskType,payload,queueJobId,priority=0){return AutomationTask.create({ownerId,taskType,payload,queueJobId,priority,status:'queued'});}
async function listTasks(ownerId,limit=50){return AutomationTask.find({ownerId}).sort({createdAt:-1}).limit(Math.min(100,Math.max(1,limit))).lean();}
module.exports={createTask,listTasks};
