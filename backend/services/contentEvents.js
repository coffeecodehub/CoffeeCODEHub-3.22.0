// Public-only content revision notifications. No admin or private data is broadcast.
const EventEmitter=require('node:events');
const emitter=new EventEmitter();emitter.setMaxListeners(500);
let revision=0;
function notify(scope='content'){
 revision+=1;
 emitter.emit('content',{revision,scope,at:Date.now()});
}
module.exports={emitter,notify,getRevision:()=>revision};
