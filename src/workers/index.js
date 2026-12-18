require('dotenv').config();
const os=require('node:os');
const {Worker}=require('bullmq');
const {connection}=require('../services/queue');
const logger=require('../config/logger');
const {connectDatabase}=require('../config/database');
const {AutomationTask,Business,ResearchReport}=require('../models');
const {discover}=require('../services/discovery/overpass');
const {inspectWebsite}=require('../services/research/website');
const {analyzeBusiness}=require('../services/research/ai');
const {saveDiscoveredBusiness}=require('../services/lead-service');
const {recordActivity}=require('../services/activity');
const {Integration}=require('../models');
const {syncOwner}=require('../services/email/gmail');
const env=require('../config/env');
const workerId=`${os.hostname()}:${process.pid}`;
const processors={
  discovery:async job=>{const items=await discover(job.data);const saved=[];for(const item of items){const result=await saveDiscoveredBusiness(job.data.ownerId,item);saved.push(result.lead._id);}return {found:items.length,leadIds:saved};},
  website_inspection:async job=>{const business=await Business.findOne({_id:job.data.businessId,ownerId:job.data.ownerId});if(!business)throw new Error('Business not found for owner');const result=await inspectWebsite(business.websiteUrl);business.websiteAvailability=result.availability==='available'?'available':'unavailable';await business.save();const report=await ResearchReport.create({ownerId:job.data.ownerId,businessId:business._id,status:'completed',websiteOverview:JSON.stringify({title:result.title,metaDescription:result.metaDescription,features:result.features,performance:result.performance}),verifiedProblems:result.evidence,potentialImprovements:[],confidence:result.availability==='available'?0.8:0.5,evidence:result.evidence,rawData:result});return {businessId:business.id,reportId:report.id,inspection:result};},
  ai_analysis:async job=>{const business=await Business.findOne({_id:job.data.businessId,ownerId:job.data.ownerId}).lean();if(!business)throw new Error('Business not found for owner');const report=await ResearchReport.create({ownerId:job.data.ownerId,businessId:business._id,status:'running'});try{const analyzed=await analyzeBusiness({business,website:job.data.websiteEvidence});Object.assign(report, {status:'completed',summary:analyzed.businessOverview,websiteOverview:analyzed.websiteOverview,verifiedProblems:analyzed.verifiedProblems,potentialImprovements:analyzed.potentialImprovements,recommendedServices:analyzed.recommendedServices,outreachApproach:analyzed.outreachApproach,confidence:analyzed.confidence,evidence:analyzed.evidence});await report.save();return {reportId:report.id};}catch(err){report.status='failed';await report.save();throw err;}}
  ,gmail_sync:async job=>syncOwner(job.data.ownerId)
};
async function process(job){const started=Date.now();const task=await AutomationTask.findOneAndUpdate({ownerId:job.data.ownerId,queueJobId:String(job.id)},{$set:{status:'running',workerId,startedAt:new Date(),attemptsMade:job.attemptsMade}},{new:true});if(!task)throw new Error(`Persistent task ${job.id} not found`);try{const handler=processors[job.name];if(!handler)throw new Error(`No handler registered for job type: ${job.name}`);const result=await handler(job);task.status='completed';task.result=result;task.completedAt=new Date();task.durationMs=Date.now()-started;task.attemptsMade=job.attemptsMade+1;await task.save();await recordActivity({ownerId:job.data.ownerId,eventType:`${job.name}.completed`,action:`${job.name} completed`,entityType:'task',entityId:task._id,taskId:task._id,workerId,status:'completed',durationMs:task.durationMs,details:result});return result;}catch(err){task.attemptsMade=job.attemptsMade+1;task.error=String(err.message||err).slice(0,2000);task.durationMs=Date.now()-started;task.status=job.attemptsMade+1>=job.opts.attempts?'failed':'queued';if(task.status==='failed')task.completedAt=new Date();await task.save();await recordActivity({ownerId:job.data.ownerId,eventType:`${job.name}.${task.status}`,action:`${job.name} ${task.status}`,entityType:'task',entityId:task._id,taskId:task._id,workerId,status:task.status,durationMs:task.durationMs,details:{error:task.error,attempt:task.attemptsMade}});throw err;}}
const worker=new Worker('devhunter-automation',process,{connection,concurrency:3,limiter:{max:10,duration:1000},lockDuration:180000});
worker.on('failed',(job,err)=>logger.error({jobId:job?.id,name:job?.name,err},'Automation job failed'));
worker.on('completed',job=>logger.info({jobId:job.id,name:job.name},'Automation job completed'));
worker.on('error',err=>logger.error({err},'Worker runtime error'));
let heartbeat;
connectDatabase().then(async()=>{heartbeat=setInterval(()=>logger.info({workerId,status:worker.isRunning()?'running':'stopped'},'Worker heartbeat'),30000);await worker.waitUntilReady();logger.info({workerId,handlers:Object.keys(processors)},'Automation worker ready');const scheduleSync=async()=>{const integrations=await Integration.find({provider:'gmail',status:'connected'}).select('ownerId').lean();for(const item of integrations){const jobId=`gmail-sync-${item.ownerId}-${Math.floor(Date.now()/(env.GMAIL_SYNC_INTERVAL_MINUTES*60000))}`;const job=await require('../services/queue').enqueue('gmail_sync',{ownerId:String(item.ownerId)},{jobId,attempts:5,backoff:{type:'exponential',delay:5000}});await require('../models').AutomationTask.updateOne({ownerId:item.ownerId,queueJobId:job.id},{$setOnInsert:{ownerId:item.ownerId,taskType:'gmail_sync',queueJobId:job.id,payload:{},status:'queued'}},{upsert:true});}};await scheduleSync();setInterval(()=>scheduleSync().catch(err=>logger.error({err},'Scheduled Gmail sync enqueue failed')),env.GMAIL_SYNC_INTERVAL_MINUTES*60000);}).catch(err=>{logger.fatal({err},'Worker startup failed');process.exit(1);});
async function stop(signal){logger.info({signal},'Worker shutting down');clearInterval(heartbeat);await worker.close();await connection.quit();await require('mongoose').disconnect();process.exit(0);}
process.on('SIGTERM',()=>stop('SIGTERM'));process.on('SIGINT',()=>stop('SIGINT'));
