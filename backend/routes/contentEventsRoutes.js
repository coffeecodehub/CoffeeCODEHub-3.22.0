const router=require('express').Router();
const {emitter,getRevision}=require('../services/contentEvents');
router.get('/events',(req,res)=>{
 res.set({'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
 res.flushHeaders?.();
 res.write(`event: connected\ndata: ${JSON.stringify({revision:getRevision()})}\n\n`);
 const handler=data=>res.write(`event: content\ndata: ${JSON.stringify(data)}\n\n`);
 emitter.on('content',handler);
 const heartbeat=setInterval(()=>res.write(': keep-alive\n\n'),25000);
 req.on('close',()=>{clearInterval(heartbeat);emitter.off('content',handler);});
});
module.exports=router;
