import {API} from './api';
/** Authenticated fetch SSE: tokens never appear in URLs. Polling remains active if a proxy buffers SSE. */
export function subscribeSupportEvents(path,headers,onUpdate,onProgress){
 let stopped=false,controller=null,retryTimer=null,delay=2000;
 async function connect(){
  if(stopped)return;
  controller=new AbortController();
  try{
   const res=await fetch(`${API}${path}`,{headers:{...headers,Accept:'text/event-stream'},cache:'no-store',signal:controller.signal});
   if(!res.ok||!res.body)throw new Error('SSE unavailable');
   delay=2000;
   const reader=res.body.getReader(),decoder=new TextDecoder();let buffer='';
   try{while(!stopped){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>100000)throw new Error('Invalid event frame');
    let index;while((index=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,index);buffer=buffer.slice(index+2);
     if(frame.includes('event: update'))onUpdate?.();
     else if(frame.includes('event: progress')&&onProgress){const data=frame.split('\n').filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');try{onProgress(JSON.parse(data));}catch{}}
    }
   }}finally{reader.releaseLock();}
  }catch{/* Proxy/browser disconnects are expected; polling and reconnection recover. */}
  if(!stopped){retryTimer=setTimeout(connect,delay);delay=Math.min(delay*2,30000);}
 }
 connect();
 return()=>{stopped=true;controller?.abort();clearTimeout(retryTimer);};
}
