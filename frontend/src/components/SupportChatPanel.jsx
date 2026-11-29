'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {FiSend,FiX,FiUser,FiRefreshCw} from 'react-icons/fi';
import {api} from '../lib/api';
import {subscribeSupportEvents} from '../lib/support-events';
import AgentAvatar from './AgentAvatar';
const STORE='cch_support_session_v1';
const read=()=>{try{return JSON.parse(sessionStorage.getItem(STORE)||'null');}catch{return null;}};
const save=v=>{try{if(v)sessionStorage.setItem(STORE,JSON.stringify(v));else sessionStorage.removeItem(STORE);}catch{}};
const messageKey=()=>globalThis.crypto?.randomUUID?.()||`msg_${Date.now()}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
const missingChat=e=>[401,404,410].includes(e?.status);
export default function SupportChatPanel({onClose}){
 const [session,setSession]=useState(null),[messages,setMessages]=useState([]),[conversation,setConversation]=useState(null);
 const [consent,setConsent]=useState(false);
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[pending,setPending]=useState(null);
 const input=useRef(null),end=useRef(null),panel=useRef(null),currentSession=useRef(null),live=useRef(true),sending=useRef(false),failedDraft=useRef(null),sequence=useRef(0),applied=useRef(0),polling=useRef(false),optimistic=useRef(new Map());
 const patch=next=>{setSession(next);currentSession.current=next;save(next);};
 const forgetSession=useCallback(()=>{save(null);currentSession.current=null;optimistic.current.clear();failedDraft.current=null;setSession(null);setConversation(null);setMessages([]);setPending(null);setConsent(false);},[]);
 const update=useCallback(async(s=currentSession.current)=>{
  if(!s)return null;
  const ticket=++sequence.current;
  const r=await api(`/support/conversations/${s.id}`,{auth:false,headers:{'X-Support-Token':s.token},cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!r.conversation?.email||!r.conversation?.phone){const e=new Error('Contact details required before chatting');e.status=401;throw e;}
  if(!live.current||currentSession.current?.id!==s.id||ticket<applied.current)return r;
  applied.current=ticket;
  const incoming=r.messages||[];
  for(const m of incoming)if(m.clientMessageId)optimistic.current.delete(m.clientMessageId);
  setMessages([...incoming,...optimistic.current.values()]);setConversation(r.conversation);setPending(r.pending||null);
  return r;
 },[]);
 useEffect(()=>{
  live.current=true;const existing=read();
  (async()=>{
   if(existing?.id&&existing?.token){currentSession.current=existing;setSession(existing);
    try{await update(existing);}catch(e){if(live.current){if(missingChat(e))forgetSession();else setError('Your saved chat could not reconnect yet. Use Refresh after the backend is running.');}}
   }
   if(live.current)setLoading(false);
  })();
  return()=>{live.current=false;};
 },[update,forgetSession]);
 useEffect(()=>{
  if(!session)return;
  let timer,debounce,closed=false;
  const refresh=async()=>{if(closed||document.hidden||polling.current)return;polling.current=true;try{await update();}catch(e){if(missingChat(e)&&live.current){forgetSession();setError('This conversation is no longer available. Save your details to start a new chat.');}}finally{polling.current=false;}};
  const schedule=()=>{timer=setTimeout(async()=>{await refresh();if(!closed)schedule();},5000);};schedule();
  const invalidate=()=>{clearTimeout(debounce);debounce=setTimeout(refresh,120);};
  const progress=data=>{if(!live.current||closed||typeof data?.text!=='string')return;setPending({messageId:data.messageId,phase:data.phase,text:data.text.slice(0,2400)});};
  const stop=subscribeSupportEvents(`/support/conversations/${session.id}/events`,{'X-Support-Token':session.token},invalidate,progress);
  document.addEventListener('visibilitychange',invalidate);
  return()=>{closed=true;clearTimeout(timer);clearTimeout(debounce);stop();document.removeEventListener('visibilitychange',invalidate);};
 },[session?.id,session?.token,update,forgetSession]);
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'});},[messages.length,pending?.text]);
 useEffect(()=>{if(session&&!loading)input.current?.focus({preventScroll:true});},[session?.id,loading]);
 useEffect(()=>{
  const old=document.body.style.overflow,previous=document.activeElement;document.body.style.overflow='hidden';panel.current?.focus();
  const key=e=>{if(e.key==='Escape'){e.preventDefault();onClose();}
   if(e.key==='Tab'){const nodes=[...panel.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x=>x.offsetParent!==null);const first=nodes[0],last=nodes.at(-1);if(!first)return;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  };
  document.addEventListener('keydown',key);return()=>{document.body.style.overflow=old;document.removeEventListener('keydown',key);previous?.focus?.();};
 },[onClose]);
 async function start(e){
  e.preventDefault();
  if(!consent||sending.current)return;
  const fields=new FormData(e.currentTarget);
  const contact={
   name:fields.get('name'),email:fields.get('email'),phone:fields.get('phone'),
   consent:fields.has('consent'),website:fields.get('cch_contact_verification_trap'),
   pageUrl:window.location.origin+window.location.pathname
  };
  sending.current=true;setBusy(true);setError('');
  try{const r=await api('/support/conversations',{method:'POST',auth:false,body:JSON.stringify(contact)});const access={id:r.conversation.id,token:r.token};patch(access);setConversation(r.conversation);await update(access);}
  catch(e){if(live.current)setError(e.message);}finally{sending.current=false;if(live.current)setBusy(false);}
 }
 async function send(e,actionText=''){
  e.preventDefault();const text=actionText||draft.trim(),access=currentSession.current;if(!text||sending.current||!access)return;
  const clientMessageId=failedDraft.current?.text===text?failedDraft.current.id:messageKey();
  sending.current=true;if(!actionText)setDraft('');setBusy(true);setError('');
  const optimisticMessage={id:`pending-${clientMessageId}`,clientMessageId,role:'visitor',text,createdAt:new Date().toISOString()};
  optimistic.current.set(clientMessageId,optimisticMessage);setMessages(x=>[...x.filter(m=>m.clientMessageId!==clientMessageId),optimisticMessage]);input.current?.focus({preventScroll:true});
  try{
   const r=await api(`/support/conversations/${access.id}/messages`,{auth:false,method:'POST',headers:{'X-Support-Token':access.token},body:JSON.stringify({text,clientMessageId}),signal:AbortSignal.timeout(15000)});
   if(live.current){if(r.pending)setPending(r.pending);if(r.message){optimistic.current.delete(clientMessageId);setMessages(x=>[...x.filter(m=>m.clientMessageId!==clientMessageId),r.message]);}failedDraft.current=null;await update().catch(()=>{});}
  }catch(e){
   if(missingChat(e)&&live.current){forgetSession();setError('This conversation is no longer available. Save your details to start a new chat.');if(!actionText)setDraft(x=>x||text);return;}
   const recovered=await update().catch(()=>null);
   const saved=recovered?.messages?.some(m=>m.clientMessageId===clientMessageId);
   if(!saved&&live.current){optimistic.current.delete(clientMessageId);setMessages(x=>x.filter(m=>m.clientMessageId!==clientMessageId));failedDraft.current={id:clientMessageId,text};setError(e.message);if(!actionText)setDraft(x=>x||text);}
  }finally{sending.current=false;if(live.current)setBusy(false);}
 }
 const human=conversation?.humanActive;
 const streamingText=!human&&pending?.phase==='generating'&&pending.text&&
  !messages.some(m=>m.replyFor===pending.messageId)?pending.text:'';
 return <div className="assistant-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="assistant-panel" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="support-title">
  <header className="assistant-header"><span className="assistant-avatar"><AgentAvatar/></span><div><h2 id="support-title">CoffeeCODEHub Support</h2><p>{human?'CoffeeCODEHub team':'AI assistant · website information only'}</p></div><button type="button" aria-label="Close chat" onClick={onClose}><FiX/></button></header>
  <div className="assistant-content">
   {loading?<p role="status">Opening conversation…</p>:!session?<form onSubmit={start} className="space-y-4"><h3 className="text-xl font-bold text-slate-950">How can we help?</h3><p className="text-sm text-slate-600 leading-7">First share your email and phone number so our team can follow up if needed. Your conversation stays here. Ask about our services or tell us what you want to build. Do not share passwords, card numbers or identity documents.</p>
    <div hidden inert>
     <input type="text" name="cch_contact_verification_trap" readOnly defaultValue="" autoComplete="off" tabIndex={-1} data-lpignore="true" data-1p-ignore="true"/>
    </div>
    {[["name","Your name (optional)"],["email","Email address (required)"],["phone","Phone number (required)" ]].map(([k,label])=><label key={k} className="block text-xs font-bold text-slate-700">{label}<input className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-sm" required={k==='email'||k==='phone'} autoComplete={k==='email'?'email':k==='phone'?'tel':'name'} type={k==='email'?'email':k==='phone'?'tel':'text'} maxLength={k==='email'?254:k==='phone'?40:120} name={k}/></label>)}
    <label className="flex gap-3 text-xs text-slate-700"><input required type="checkbox" name="consent" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I agree to store this conversation and let CoffeeCODEHub contact me by email for follow-up. If AI is enabled, my messages may be processed by the configured AI provider.</label>
    <button className="assistant-primary" disabled={!consent||busy}>{busy?'Saving contact…':'Save details & start chat'}</button>
   </form>:<><div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-4"><span>{human?'Your message is with the team':'AI is ready to answer website-related questions'}</span><div className="flex flex-wrap items-center gap-3">{!human&&<button type="button" className="inline-flex items-center gap-1 text-blue-700 font-bold" disabled={busy} onClick={e=>send(e,'I would like to speak to your team.')}><FiUser/>Talk to the team</button>}<button type="button" className="inline-flex items-center gap-1 text-blue-700 font-bold" onClick={()=>update().catch(e=>{if(missingChat(e))forgetSession();setError(e.message);})}><FiRefreshCw/>Refresh</button></div></div>
   <div role="log" aria-label="Conversation" className="assistant-transcript" aria-live="polite" aria-relevant="additions">{messages.map(m=><div key={m.clientMessageId||m.id} className={`assistant-bubble ${m.role==='visitor'?'assistant-user':'assistant-agent'}`}><span className="block text-[10px] font-bold uppercase mb-1 opacity-70">{m.role==='visitor'?'You':m.role==='human'?'Human agent':m.role==='ai'?(m.mode==='knowledge-fallback'||m.mode==='website-guidance'?'Website information':'AI assistant'):'Support'}</span><span className="whitespace-pre-wrap">{m.text}</span>
    {m.sources?.length>0&&<ul className="mt-2 list-none space-y-1" aria-label="Website sources">{m.sources.map(source=><li key={source.url}><a className="text-xs font-bold text-blue-700 underline" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul>}
    {m.bookingUrl&&<a className="mt-3 inline-block rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white" href={m.bookingUrl} target="_blank" rel="noopener noreferrer">Choose a meeting time</a>}
    {m.role==='visitor'&&m.replyState==='failed'&&<span className="mt-2 block text-xs">The assistant could not reply. Use “Talk to the team” for help.</span>}</div>)}
    {streamingText&&<div className="assistant-bubble assistant-agent" aria-hidden="true"><span className="block text-[10px] font-bold uppercase mb-1 opacity-70">AI assistant</span>{streamingText}</div>}
   </div><div ref={end}/></>}
   {error&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
  </div>
  {session&&<form onSubmit={send} className="assistant-composer"><label className="sr-only" htmlFor="support-message">Your message</label><input ref={input} id="support-message" maxLength={1800} autoComplete="off" onKeyDown={e=>{if(e.key==='Enter'&&e.nativeEvent.isComposing)e.preventDefault();}} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write your question…"/><button type="submit" onMouseDown={e=>e.preventDefault()} disabled={!draft.trim()||busy} aria-label="Send message"><FiSend/></button></form>}
  <footer className="assistant-footer">AI uses published website knowledge. A human confirms quotes and commitments.</footer>
 </section></div>;
}
