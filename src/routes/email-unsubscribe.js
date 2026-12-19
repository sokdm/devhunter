const express=require('express');
const {verifyUnsubscribeToken}=require('../services/email');
const {suppress}=require('../services/email/thread-service');
const router=express.Router();
function values(req){const email=decodeURIComponent(req.params.email).toLowerCase();return {ownerId:req.params.ownerId,email,valid:verifyUnsubscribeToken(req.params.ownerId,email,req.params.token)};}
router.get('/:ownerId/:email/:token',(req,res,next)=>{try{const v=values(req);if(!v.valid)return res.status(400).send('Invalid unsubscribe link.');res.type('html').send('<!doctype html><html><head><meta charset="utf-8"><title>Email preferences</title></head><body style="font:16px Arial;max-width:520px;margin:12vh auto;padding:24px"><h1>Unsubscribe</h1><p>Confirm that you want to stop receiving outreach emails at this address.</p><form method="post"><button style="padding:12px 20px" type="submit">Confirm unsubscribe</button></form></body></html>');}catch(e){next(e);}});
router.post('/:ownerId/:email/:token',async(req,res,next)=>{try{const v=values(req);if(!v.valid)return res.status(400).send('Invalid unsubscribe link.');await suppress(v.ownerId,v.email,'unsubscribe','list-unsubscribe');res.status(200).send('You have been unsubscribed.');}catch(e){next(e);}});
module.exports=router;
