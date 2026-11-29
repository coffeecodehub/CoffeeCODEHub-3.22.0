'use client';
import {useCallback,useState} from 'react';
import dynamic from 'next/dynamic';
import AgentAvatar from './AgentAvatar';
const ProjectAssistant=dynamic(()=>import('./SupportChatPanel'),{ssr:false,loading:()=> <p role="status" className="fixed bottom-24 right-6 z-[100] rounded-xl bg-white border p-4 shadow-lg">Opening assistant…</p>});
export default function AssistantLauncher(){const [open,setOpen]=useState(false);const close=useCallback(()=>setOpen(false),[]);return <><button type="button" onClick={()=>setOpen(true)} className="assistant-launcher" aria-haspopup="dialog" aria-expanded={open} aria-label="Open project assistant" title="Project assistant"><AgentAvatar/></button>{open&&<ProjectAssistant onClose={close}/>}</>;}
