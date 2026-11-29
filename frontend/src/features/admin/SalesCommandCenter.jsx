'use client';
import {useEffect,useRef,useState} from 'react';
import {FiArrowRight,FiCheckCircle,FiChevronDown,FiPause,FiPlay,FiRefreshCw,FiSearch,FiTarget} from 'react-icons/fi';
import {api} from '../../lib/api';
import {sourceLink} from '../../lib/sales-workspace.mjs';
import {EMPTY_SALES_GOAL,salesGoalInput,countText,dateText,workerText,missionTitle,nextSalesStep,outreachStatus,createReadSequence,createMissionRequests,optionLabel} from '../../lib/sales-command-center.mjs';

const button='rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold transition hover:border-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50';
const primary=button+' !border-blue-700 !bg-blue-700 text-white hover:!bg-blue-800';
const field='mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-blue-600 disabled:bg-slate-100';
const card='rounded-2xl border border-slate-200 bg-white p-5';
const tones={neutral:'border-slate-200 bg-slate-50 text-slate-700',attention:'border-amber-200 bg-amber-50 text-amber-900',ready:'border-emerald-200 bg-emerald-50 text-emerald-900'};
const metrics=[['discovered','Businesses found'],['researched','Researched'],['drafts','Drafts prepared'],['eligible','Eligible contacts'],['enrolled','Enrolled'],['sent','Accepted by mail provider'],['replied','Replies received'],['meetings','Meetings confirmed']];
const draftLanguages=[['en','English'],['roman-ur','Roman Urdu'],['ur','Urdu'],['ar','Arabic'],['fr','French'],['es','Spanish'],['de','German'],['zh','Chinese'],['ja','Japanese'],['pt','Portuguese'],['it','Italian']];
function optionalStorage(){try{return globalThis.sessionStorage;}catch{return undefined;}}
function EvidenceLink({url,children}){const href=sourceLink(url);return href?<a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-blue-700 underline underline-offset-2">{children||href}</a>:null;}
function badge(status){return status==='running'?'border-blue-200 bg-blue-50 text-blue-800':status==='completed'?'border-emerald-200 bg-emerald-50 text-emerald-900':'border-slate-200 bg-slate-50 text-slate-700';}

export default function SalesCommandCenter({onOpenTool=()=>{}}) {
  const [state,setState]=useState(null),[form,setForm]=useState({...EMPTY_SALES_GOAL}),[review,setReview]=useState(null);
  const [busy,setBusy]=useState(''),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[actionError,setActionError]=useState(''),[notice,setNotice]=useState('');
  const [selected,setSelected]=useState(''),[detail,setDetail]=useState(null),[detailError,setDetailError]=useState(''),[lastRead,setLastRead]=useState(''),[advanced,setAdvanced]=useState(false);
  const mounted=useRef(false),requests=useRef(new Set()),reads=useRef(createReadSequence()),detailReads=useRef(createReadSequence()),activeAction=useRef(null),selection=useRef('');
  const starts=useRef(null),formRef=useRef(null),missionsRef=useRef(null),attentionRef=useRef(null),goalRef=useRef(null);
  if(!starts.current)starts.current=createMissionRequests(optionalStorage());

  async function request(path,options={},timeout=25000) {
    const controller=new AbortController();requests.current.add(controller);
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{return await api('/sales-agent'+path,{...options,cache:'no-store',signal:controller.signal});}
    finally{clearTimeout(timer);requests.current.delete(controller);}
  }
  const post=(path,body)=>request(path,{method:'POST',body:JSON.stringify(body)},65000);
  async function readDetail(id,{visible=false}={}) {
    if(!id)return;
    const token=detailReads.current.begin();
    if(visible){selection.current=id;setSelected(id);setDetail(null);setDetailError('');}
    try {
      const result=await request('/missions/'+encodeURIComponent(id));
      if(mounted.current&&detailReads.current.current(token)&&selection.current===id){setDetail(result.data);setDetailError('');}
    }catch(error){if(mounted.current&&detailReads.current.current(token)&&selection.current===id)setDetailError(error.message);}
  }
  async function refresh({visible=false}={}) {
    const token=reads.current.begin();if(visible)setLoading(true);
    try {
      const result=await request('/command-center');
      if(!mounted.current||!reads.current.current(token))return;
      setState(result.data);setLoadError('');setLastRead(new Date().toISOString());
      if(selection.current)await readDetail(selection.current);
    }catch(error){if(mounted.current&&reads.current.current(token))setLoadError(error.message);}
    finally{if(mounted.current&&reads.current.current(token))setLoading(false);}
  }
  useEffect(()=>{
    mounted.current=true;refresh({visible:true});let timer;
    const poll=async()=>{if(!mounted.current)return;if(!activeAction.current&&document.visibilityState!=='hidden')await refresh();if(mounted.current)timer=setTimeout(poll,30000);};
    timer=setTimeout(poll,30000);
    return()=>{mounted.current=false;clearTimeout(timer);reads.current.invalidate();detailReads.current.invalidate();for(const controller of requests.current)controller.abort();requests.current.clear();};
  },[]);
  async function act(key,fn) {
    if(activeAction.current&&key!=='pause-outreach')return;
    const token=Symbol(key);activeAction.current=token;reads.current.invalidate();detailReads.current.invalidate();setLoading(false);setBusy(key);setActionError('');setNotice('');
    try{return await fn();}
    catch(error){if(mounted.current)setActionError(error.message);}
    finally{if(activeAction.current===token){activeAction.current=null;if(mounted.current)setBusy('');}}
  }
  function edit(key,value){setForm(current=>({...current,[key]:value}));setReview(null);setActionError('');setNotice('');}
  async function preview(event) {
    event.preventDefault();
    let input;try{input=salesGoalInput(form);}catch(error){setActionError(error.message);return;}
    await act('preview',async()=>{
      const result=await post('/command/preview',input);
      if(!mounted.current)return;
      setReview(result.data);setNotice(result.data.ready?'Plan prepared. Review the targets and limits below.':'A few details need your choice before this plan can start.');
    });
  }
  async function start() {
    if(!review?.ready||!review?.fingerprint||!review?.plan)return;
    if(review.plan.enrollmentMode==='approved-template'&&(!review.templatePreview?.body||review.templatePreview.revision!==review.plan.templateRevision)){setActionError('Prepare this plan again so the exact current template can be reviewed.');return;}
    const approved=review,requestId=starts.current.get(approved.fingerprint);
    await act('start',async()=>{
      let result;
      try{result=await post('/command/start',{plan:approved.plan,fingerprint:approved.fingerprint,requestId,confirm:true});}
      catch(error){if(!error.status)throw new Error('The start request could not be confirmed. Refresh status or retry this same reviewed plan; the same request ID will be used to prevent a duplicate mission. '+error.message);throw error;}
      starts.current.confirmed(approved.fingerprint,requestId);
      if(!mounted.current)return;
      setReview(null);setNotice('Research mission saved. Open it below to follow progress. Sending remains governed by your separate outreach rules.');
      const mission=result.data?.mission||result.data;
      if(mission?._id){selection.current=mission._id;setSelected(mission._id);}
      await refresh();missionsRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
    });
  }
  async function missionState(mission,status) {
    if(!mission?._id)return;
    await act('state:'+mission._id,async()=>{
      await post('/missions/'+encodeURIComponent(mission._id)+'/state',{status,revision:mission.revision,confirm:true});
      if(!mounted.current)return;
      setNotice(status==='running'?'Mission resumed under the current rules. Its enrollment policy still applies.':status==='paused'?'Mission paused. Already running requests may finish.':'Mission completed and its linked campaign stopped. Saved research remains available.');await refresh();
    });
  }
  function openAction(action) {
    if(action==='refresh'){refresh({visible:true});return;}
    if(action==='goal'){formRef.current?.scrollIntoView({behavior:'smooth',block:'start'});goalRef.current?.focus();return;}
    if(action==='missions'){missionsRef.current?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if(action==='attention'){attentionRef.current?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    onOpenTool(action);
  }
  const options=state?.options||{},ready=state?.readiness||{},missions=Array.isArray(state?.missions)?state.missions:[],summary=state?.summary||{},next=nextSalesStep(state),outreach=outreachStatus(ready);
  const attention=Array.isArray(state?.attention)?state.attention:[],plan=review?.plan,mission=detail?.mission,prospects=Array.isArray(detail?.prospects)?detail.prospects:[];
  return <div className="space-y-6">
    <section className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-widest text-blue-700">Sales command center</p><h3 className="mt-2 text-2xl font-black text-slate-950">Set a goal. Follow the work.</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">The agent researches businesses, prepares evidence-based outreach and tracks the next step. Approved campaigns handle eligible contacts, replies and confirmed meetings.</p></div><span className={`rounded-full border px-3 py-1.5 text-xs font-bold ${tones[outreach.tone]}`}>{outreach.label}</span></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white bg-white/80 p-3"><p className="text-xs text-slate-500">Research worker</p><p className="mt-1 text-sm font-bold">{workerText(ready.researchWorker)}</p><p className="mt-1 text-xs text-slate-500">Last mission check: {dateText(ready.lastMissionTickAt)}</p></div>
        <div className="rounded-xl border border-white bg-white/80 p-3"><p className="text-xs text-slate-500">Writing provider</p><p className="mt-1 text-sm font-bold">{ready.provider||'Not reported'}</p><p className="mt-1 text-xs text-slate-500">{ready.providerConfigured===true?'Configured — availability is checked when used':ready.providerConfigured===false?'Not configured':'Configuration not reported'}</p></div>
        <div className="rounded-xl border border-white bg-white/80 p-3"><p className="text-xs text-slate-500">Outreach</p><p className="mt-1 text-sm font-bold">{ready.googleConnected===true?'Google connected':ready.googleConnected===false?'Google not connected':'Connection unknown'}</p><p className="mt-1 text-xs leading-5 text-slate-500">{outreach.detail}</p></div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" disabled={!!busy||loading} onClick={()=>refresh({visible:true})} className={button}><FiRefreshCw className={`mr-2 inline ${loading?'animate-spin':''}`}/>{loading?'Reading status…':'Refresh status'}</button><button type="button" onClick={()=>onOpenTool('sending')} className={button}>Connection & rules</button><button type="button" disabled={busy==='pause-outreach'||!state||ready.paused===true} className={button+' text-red-800'} onClick={()=>act('pause-outreach',async()=>{await post('/pause',{confirm:true});if(mounted.current){setNotice('Automated outreach paused. Research missions have their own pause controls.');await refresh();}})}><FiPause className="mr-1 inline"/>Pause outreach</button>{lastRead&&<span className="text-xs text-slate-500">Read {dateText(lastRead)} · refreshes every 30 seconds while visible</span>}</div>
    </section>

    {loadError&&<div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><b>Status could not be refreshed.</b> {loadError}{state&&<p className="mt-1">The last loaded values are shown; they may be out of date.</p>}</div>}
    {ready.lastError&&<p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><b>Worker needs attention.</b> {ready.lastError}</p>}
    {actionError&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-900">{actionError}</p>}
    {notice&&<p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">{notice}</p>}

    <section className={card+' flex flex-wrap items-center justify-between gap-4'}><div><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Next step</p><h4 className="mt-1 text-lg font-black">{next.title}</h4><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{next.detail}</p></div><button type="button" className={primary} disabled={!!busy||loading} onClick={()=>openAction(next.action)}>{next.label}<FiArrowRight className="ml-2 inline"/></button></section>

    <section className={card} ref={formRef}>
      <div className="flex items-center gap-2"><FiTarget className="text-blue-700"/><h4 className="text-lg font-black">What should the agent work on?</h4></div>
      <p className="mt-2 text-sm leading-6 text-slate-600">Write in English or Roman Urdu. The plan uses the available research locations and your published services.</p>
      <form className="mt-4 space-y-4" onSubmit={preview}>
        <label className="block text-sm font-bold" htmlFor="sales-goal">Your sales goal<textarea id="sales-goal" ref={goalRef} value={form.goal} disabled={!!busy} onChange={event=>edit('goal',event.target.value)} maxLength={1200} minLength={8} required rows={3} className={field} placeholder="Lahore ke restaurants dhoondo jin ke liye website development discuss kar saken. Pehle 10 businesses research karo."/></label>
        <button type="button" className="flex items-center gap-2 text-sm font-bold text-blue-700" aria-expanded={advanced} aria-controls="sales-goal-options" onClick={()=>setAdvanced(value=>!value)}><FiChevronDown className={advanced?'rotate-180':''}/>Targets, limits & draft language</button>
        {advanced&&<div id="sales-goal-options" className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="grid gap-3 md:grid-cols-3">{[['city','City','cities'],['industry','Industry','industries'],['serviceSlug','CoffeeCODEHub service','services']].map(([key,label,list])=><label key={key} className="text-sm font-bold">{label}<select className={field} value={form[key]} disabled={!!busy} onChange={event=>edit(key,event.target.value)}><option value="">Use my goal</option>{(Array.isArray(options[list])?options[list]:[]).map(option=><option key={option.key||option.slug} value={option.key||option.slug}>{option.label||option.title}</option>)}</select></label>)}</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['limit','Businesses per batch',1,20],['maxProspects','Total business limit',1,100],['minScore','Minimum research score',0,100]].map(([key,label,min,max])=><label className="text-sm font-bold" key={key}>{label}<input type="number" min={min} max={max} step={1} value={form[key]} disabled={!!busy} onChange={event=>edit(key,event.target.value)} placeholder="Use goal / default" className={field}/></label>)}<label className="text-sm font-bold">Schedule<select value={form.cadence} disabled={!!busy} onChange={event=>edit('cadence',event.target.value)} className={field}><option value="">Use my goal / once by default</option><option value="once">One research run</option><option value="daily">Daily, up to the total limit</option></select></label></div>
          <div className="grid gap-3 md:grid-cols-2"><label className="text-sm font-bold">Draft language<select className={field} value={form.language} disabled={!!busy} onChange={event=>edit('language',event.target.value)}>{draftLanguages.map(([code,label])=><option value={code} key={code}>{label}</option>)}</select></label><label className="text-sm font-bold">Enrollment policy<select value={form.enrollmentMode} disabled={!!busy} onChange={event=>edit('enrollmentMode',event.target.value)} className={field}><option value="review">Review each prepared message</option><option value="approved-template">Approved template for existing eligible contacts</option></select></label></div>
          {form.enrollmentMode==='approved-template'&&<p className="text-sm leading-6 text-slate-600">This option uses the reviewed deterministic template only for contacts with existing verification and permission evidence, under the current approved sending policy. AI-written drafts stay in review.</p>}
          <p className="text-xs leading-5 text-slate-500">Public-data discovery has limited coverage. A business score is an evidence score, not proof of buying intent or permission to email.</p>
        </div>}
        <button type="submit" disabled={!!busy||loading||!state||form.goal.trim().length<8} className={primary}><FiSearch className="mr-2 inline"/>{busy==='preview'?'Preparing your plan…':'Prepare my plan'}</button>
      </form>
      {review&&<div className="mt-5 space-y-4 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
        <div><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Review before starting</p><h5 className="mt-1 font-black">{plan?.name||'Your research plan'}</h5></div>
        {plan&&<dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">{[['Location',optionLabel(options,'cities',plan.city)],['Industry',optionLabel(options,'industries',plan.industry)],['Service',optionLabel(options,'services',plan.serviceSlug)],['Research limit',`${countText(plan.limit)} per batch · ${countText(plan.maxProspects)} total`],['Schedule',plan.cadence==='daily'?'Daily, within the total limit':'One research run'],['Minimum evidence score',countText(plan.minScore)],['Draft language',draftLanguages.find(([code])=>code===plan.language)?.[1]||plan.language],['Enrollment',plan.enrollmentMode==='approved-template'?'Approved template / eligible existing contacts':'Message review required']].map(([label,value])=><div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 font-bold">{value}</dd></div>)}</dl>}
        {Array.isArray(review.missing)&&review.missing.length>0&&<p className="text-sm text-amber-900">Choose or clarify: {review.missing.join(', ')}. Update your goal or the target options, then prepare the plan again.</p>}
        {Array.isArray(review.warnings)&&review.warnings.map((warning,index)=><p key={index} className="text-sm leading-6 text-amber-900">{String(warning)}</p>)}
        {plan?.enrollmentMode==='approved-template'&&<div className="rounded-xl border border-blue-200 bg-white p-4"><h6 className="font-bold">First-email template for eligible contacts</h6>{review.templatePreview?.body?<><p className="mt-3 text-sm font-bold">Subject: {review.templatePreview.subject}</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6">{review.templatePreview.body}</p>{(review.templatePreview.notes||[]).map((note,index)=><p key={index} className="mt-2 text-xs leading-5 text-slate-500">{note}</p>)}<p className="mt-3 text-xs text-slate-500">Template revision: {review.templatePreview.revision}</p></>:<p className="mt-2 text-sm text-amber-900">The template preview is missing. Prepare the plan again before starting automatic template enrollment.</p>}</div>}
        <p className="text-sm leading-6 text-slate-600">Starting saves this research mission and its draft campaign. Live sending follows the connection, policy and campaign approvals shown in Connection & rules.</p>
        <button type="button" disabled={!!busy||!review.ready||!review.fingerprint||ready.researchEnabled!==true||(plan?.enrollmentMode==='approved-template'&&(!review.templatePreview?.body||review.templatePreview.revision!==plan.templateRevision))} onClick={start} className={primary}><FiPlay className="mr-2 inline"/>{busy==='start'?'Starting research…':'Start this research plan'}</button>
      </div>}
    </section>

    <section className={card}><div className="flex flex-wrap items-baseline justify-between gap-2"><h4 className="text-lg font-black">Recorded results</h4><p className="text-xs text-slate-500">{summary.periodStart&&summary.periodEnd?`${dateText(summary.periodStart)} – ${dateText(summary.periodEnd)}`:'Reporting period not available'}</p></div><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(([key,label])=><div key={key} className="rounded-xl bg-slate-50 p-4"><p className="text-xs leading-5 text-slate-500">{label}</p><p className="mt-1 text-2xl font-black tabular-nums">{countText(summary[key])}</p></div>)}</div><p className="mt-3 text-xs leading-5 text-slate-500">{summary.periodLabel||'Counts come from saved workflow records.'} Research counts are mission records, so the same business can appear in more than one mission. Mail-provider acceptance does not confirm inbox delivery. Meetings are counted only when their creation is confirmed.</p></section>

    <section className={card} ref={missionsRef}><div className="flex flex-wrap items-center justify-between gap-3"><h4 className="text-lg font-black">Your missions</h4><div className="flex gap-2"><button type="button" className={button} onClick={()=>onOpenTool('drafts')}>Draft review</button><button type="button" className={button} onClick={()=>onOpenTool('conversations')}>Inbox & meetings</button></div></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">{missions.map(item=><button type="button" key={item._id} disabled={!!busy} onClick={()=>readDetail(item._id,{visible:true})} aria-pressed={selected===item._id} className={`rounded-xl border p-4 text-left transition hover:border-blue-400 ${selected===item._id?'border-blue-500 bg-blue-50/40':'border-slate-200 bg-white'}`}><div className="flex items-start justify-between gap-3"><h5 className="font-black">{missionTitle(item)}</h5><span className={`shrink-0 rounded-full border px-2 py-1 text-xs font-bold ${badge(item.status)}`}>{item.status||'Unknown'}</span></div><p className="mt-2 text-sm text-slate-600">{optionLabel(options,'cities',item.plan?.city)} · {optionLabel(options,'industries',item.plan?.industry)}</p><p className="mt-2 text-xs leading-5 text-slate-500">{countText(item.counts?.discovered)} discovered · {countText(item.counts?.researched)} researched · {countText(item.counts?.drafts)} drafts</p>{item.lastError&&<p className="mt-2 text-xs text-amber-900">{item.lastError}</p>}<p className="mt-2 text-xs text-slate-500">Updated {dateText(item.updatedAt)}</p></button>)}</div>
      {!missions.length&&<p className="mt-4 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">{loading?'Loading your missions…':'No saved missions yet. Prepare a goal above to start the first one.'}</p>}
      {selected&&!detail&&!detailError&&<p role="status" className="mt-4 text-sm text-slate-500">Loading mission details…</p>}
      {detailError&&<p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{detailError}</p>}
      {mission&&<div className="mt-5 space-y-4 rounded-xl border border-blue-200 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h5 className="text-lg font-black">{missionTitle(mission)}</h5><p className="mt-1 text-sm text-slate-600">{mission.goal||mission.plan?.goal}</p><p className="mt-2 text-xs text-slate-500">Stage: {mission.phase||'Not reported'} · Last check: {dateText(mission.lastTickAt||mission.lastRunAt)} · Next run: {dateText(mission.nextDiscoveryAt||mission.nextRunAt)}</p></div><div className="flex flex-wrap gap-2">{mission.status==='running'&&<button type="button" disabled={!!busy} className={button} onClick={()=>missionState(mission,'paused')}><FiPause className="mr-1 inline"/>Pause mission</button>}{mission.status==='paused'&&<button type="button" disabled={!!busy} className={primary} onClick={()=>missionState(mission,'running')}><FiPlay className="mr-1 inline"/>Resume mission under current rules</button>}{mission.status!=='completed'&&<button type="button" disabled={!!busy} className={button} onClick={()=>missionState(mission,'completed')}><FiCheckCircle className="mr-1 inline"/>Complete &amp; stop mission</button>}</div></div>
        {detail.campaign&&<p className="rounded-xl bg-slate-50 p-3 text-sm">Campaign: <b>{detail.campaign.name}</b> · {detail.campaign.status}. <button type="button" onClick={()=>onOpenTool('autopilot','campaigns')} className="font-bold text-blue-700 underline">Open contacts & campaign controls</button></p>}
        {mission.status!=='completed'&&<p className="text-xs leading-5 text-slate-500">Research can finish while a mission keeps monitoring conversations. Complete &amp; stop mission ends the linked campaign as well; a completed mission cannot be resumed.</p>}{mission.plan?.enrollmentMode==='approved-template'&&<p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm leading-6 text-slate-700">This mission can enroll existing eligible contacts using its approved template. Resuming applies the current approved sending rules to the linked campaign; outbound messages still require live transport and sending hours.</p>}{mission.lastError&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{mission.lastError}</p>}
        <div className="space-y-3">{prospects.map(prospect=><details key={prospect._id} className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm"><span className="font-bold">{prospect.company?.name||'Business'}</span><span className="ml-2 text-slate-500">{prospect.stage||'Not reported'} · Evidence score {countText(prospect.score)}</span></summary><div className="mt-3 space-y-3 text-sm"><EvidenceLink url={prospect.company?.website}/><p>Contact eligibility: <b>{prospect.eligible===true?'Recorded as eligible':prospect.eligible===false?'Held for eligibility review':'Not reported'}</b></p>{(prospect.reasons||[]).map((reason,index)=><div key={index} className="rounded-lg bg-slate-50 p-3"><p>{reason.label}</p>{reason.sourceUrl&&<EvidenceLink url={reason.sourceUrl}>Evidence source</EvidenceLink>}</div>)}{(prospect.needsAttention||prospect.lastError)&&<p className="rounded-lg bg-amber-50 p-3 text-amber-950">{typeof prospect.needsAttention==='string'?prospect.needsAttention:prospect.lastError||'This business needs a review before the workflow continues.'}</p>}{prospect.draft&&<div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{prospect.draft.generationMode||'Draft'} · {prospect.draft.status||'Review required'}{prospect.draft.language?` · ${prospect.draft.language}`:''}</p>{prospect.draft.fallbackReason&&<p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{prospect.draft.fallbackReason}{prospect.draft.requestedLanguage&&prospect.draft.language!==prospect.draft.requestedLanguage?` Requested language: ${prospect.draft.requestedLanguage}.`: ''}</p>}<h6 className="mt-2 font-bold">{prospect.draft.subject}</h6><p className="mt-2 whitespace-pre-wrap leading-6">{prospect.draft.body}</p><button type="button" onClick={()=>onOpenTool('drafts')} className="mt-3 font-bold text-blue-700 underline">Open draft editor</button></div>}</div></details>)}</div>
        {!prospects.length&&<p className="text-sm text-slate-500">No businesses are recorded for this mission yet. Research results will appear here.</p>}
      </div>}
    </section>

    <section className={card} ref={attentionRef}><div className="flex flex-wrap items-center justify-between gap-3"><h4 className="text-lg font-black">Needs your attention</h4><button type="button" className={button} onClick={()=>onOpenTool('conversations')}>Open inbox</button></div>{attention.length?<div className="mt-4 space-y-3">{attention.map((item,index)=><div key={item._id||item.id||index} className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm"><b>{item.title||item.kind||'Review needed'}</b><p className="mt-1 leading-6">{item.detail||item.reason||item.message||'Open the related mission or conversation to review this item.'}</p>{item.threadId&&<button className="mt-2 font-bold text-blue-700 underline" type="button" onClick={()=>onOpenTool('conversations')}>Open inbox &amp; meetings</button>}{item.missionId&&<button className="mt-2 font-bold text-blue-700 underline" type="button" onClick={()=>{readDetail(item.missionId,{visible:true});missionsRef.current?.scrollIntoView({behavior:'smooth',block:'start'});}}>Open mission</button>}</div>)}</div>:<p className="mt-3 text-sm text-slate-500">{state?'No attention items were returned in the latest status read.':'Attention items have not loaded.'}</p>}</section>
  </div>;
}
