'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {API} from '../lib/api';
export default function ContentLiveSync(){
 const router=useRouter();
 useEffect(()=>{
  if(typeof EventSource==='undefined')return undefined;
  const source=new EventSource(`${API}/content/events`);
  let lastRevision=0;
  const onUpdate=event=>{
   try{const data=JSON.parse(event.data);if(data.revision<=lastRevision)return;lastRevision=data.revision;}catch{}
   window.dispatchEvent(new Event('cch:content-updated'));
   router.refresh();
  };
  source.addEventListener('content',onUpdate);
  return()=>{source.removeEventListener('content',onUpdate);source.close();};
 },[router]);
 return null;
}
