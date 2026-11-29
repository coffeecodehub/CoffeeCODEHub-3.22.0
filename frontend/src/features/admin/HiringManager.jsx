'use client';
import {useEffect,useState} from 'react';
import {api} from '../../lib/api';
import {Field,Notice,button,secondary,fieldClass} from '../../components/admin/DocumentUI';
const statuses=['new','under-review','test-assigned','shortlisted','approved','rejected','joined'];
export default function HiringManager({onCertificates,onQuizzes}){
 const [items,setItems]=useState([]),[selected,setSelected]=useState(null),[search,setSearch]=useState(''),[filter,setFilter]=useState('all');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[portal,setPortal]=useState(''),[flags,setFlags]=useState(null);
 async function load(refreshSelected=false){
  try{const [r,s]=await Promise.all([api('/applications/admin'),api('/settings/admin')]);setItems(r.data||[]);setFlags(s.data?.featureFlags||{});
   if(refreshSelected)setSelected(old=>(r.data||[]).find(x=>x._id===old?._id)||old);
  }catch(e){setError(e.message);}
 }
 useEffect(()=>{load();const timer=setInterval(()=>{if(!document.hidden)load(false);},15000);return()=>clearInterval(timer);},[]);
 function apply(data){setSelected(data);setItems(xs=>xs.map(x=>x._id===data._id?data:x));}
 async function enable(){
  setBusy(true);setError('');setMessage('');
  try{await api('/settings',{method:'PUT',body:JSON.stringify({featureFlags:{...flags,applicationQuizEnabled:true,certificatePortalEnabled:true}})});setFlags(x=>({...x,applicationQuizEnabled:true,certificatePortalEnabled:true}));setMessage('Instant role quiz and applicant certificate status are enabled. Existing attempts are not replaced.');}
  catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function action(kind){
  if(!selected||busy)return;setBusy(true);setError('');setMessage('');
  try{let r;
   if(kind==='approve'||kind==='reject')r=await api(`/applications/${selected._id}/review`,{method:'POST',body:JSON.stringify({decision:kind==='approve'?'approved':'rejected',employmentType:selected.employmentType,expectedUpdatedAt:selected.updatedAt,reviewNotes:selected.assignedTest?.reviewNotes||''})});
   else if(kind==='save')r=await api(`/applications/${selected._id}`,{method:'PUT',body:JSON.stringify({status:selected.status,employmentType:selected.employmentType,adminNotes:selected.adminNotes,desiredRole:selected.desiredRole,expectedUpdatedAt:selected.updatedAt,assignedTest:selected.assignedTest})});
   else r=await api(`/applications/${selected._id}/test/${kind}`,{method:'POST',body:'{}',signal:AbortSignal.timeout(45000)});
   apply(r.data);setMessage(r.message||'Application saved.');if(r.portalUrl)setPortal(r.portalUrl);
   if(r.emailDelivery==='failed')setError(r.deliveryError||'Email could not be sent. The assessment is saved; use the private portal.');
   if(kind==='approve')onCertificates?.(r.data._id);
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 const update=(k,v)=>setSelected(x=>({...x,[k]:v}));
 const test=(k,v)=>setSelected(x=>({...x,assignedTest:{...x.assignedTest,[k]:v}}));
 const at=selected?.assignedTest||{},submitted=['submitted','reviewed'].includes(at.status);
 const visible=items.filter(x=>`${x.fullName} ${x.email} ${x.desiredRole}`.toLowerCase().includes(search.toLowerCase())&&(filter==='all'||filter==='submitted'&&x.assignedTest?.status==='submitted'||filter==='reviewed'&&x.assignedTest?.status==='reviewed'||filter==='issued'&&x.certificate?.issued));
 return <section className="bg-white rounded-3xl border p-5 md:p-7">
  <div className="flex flex-wrap justify-between items-center gap-3"><div><h3 className="text-xl font-black">Recruitment · Apply → Quiz → Review → Certificate</h3><p className="text-sm text-slate-500 mt-2">With assessments enabled, applicants receive a saved role-matched quiz immediately after applying. Submitted answers arrive here for your review. Only you can approve and issue a certificate.</p></div><button className={secondary} disabled={busy} onClick={()=>load(true)} type="button">Refresh applications</button></div>
  <div className="mt-5 rounded-xl border bg-blue-50 p-4 text-sm"><p>Instant role quiz: <b>{flags===null?'Loading…':flags.applicationQuizEnabled?'ON':'OFF'}</b> · Applicant certificate status: <b>{flags===null?'Loading…':flags.certificatePortalEnabled?'ON':'OFF'}</b></p>{flags&&(!flags.applicationQuizEnabled||!flags.certificatePortalEnabled)&&<button type="button" className={`${button} mt-3`} disabled={busy} onClick={enable}>Enable instant quiz & certificate portal</button>}<p className="mt-2 text-xs text-slate-600">Owner email alerts use NOTIFICATION_EMAIL and the website email provider. Results remain saved here even when notification delivery is disabled. The list refreshes every 15 seconds while this panel is visible; unsaved selected-review fields are kept. These are not Gmail sales-agent emails.</p></div>
  <Notice error={error} message={message}/>
  <div className="grid lg:grid-cols-[280px_1fr] gap-6 mt-5"><aside>
   <input className={fieldClass} placeholder="Search name, email or role" aria-label="Search applications" value={search} onChange={e=>setSearch(e.target.value)}/>
   <select aria-label="Application queue" className={fieldClass} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All applications ({items.length})</option><option value="submitted">Quiz awaiting review ({items.filter(x=>x.assignedTest?.status==='submitted').length})</option><option value="reviewed">Reviewed</option><option value="issued">Certificate issued</option></select>
   <div className="mt-4 max-h-[650px] overflow-y-auto space-y-2">{visible.map(x=><button key={x._id} disabled={busy} type="button" onClick={()=>{setSelected(structuredClone(x));setPortal('');setError('');setMessage('');}} className={`w-full rounded-xl border p-4 text-left ${selected?._id===x._id?'bg-blue-50 border-blue-500':'bg-white'}`}><b className="block">{x.fullName}</b><span className="block text-xs text-slate-500 mt-1">{x.desiredRole} · {x.status}</span><span className="block text-xs mt-2">Quiz: {x.assignedTest?.status||'not assigned'}{x.assignedTest?.score!==undefined?` · ${x.assignedTest.score}/${x.assignedTest.maxScore}`:''}</span></button>)}{!visible.length&&<p className="p-4 text-sm text-slate-500">No matching applications.</p>}</div>
  </aside>{selected?<div className="min-w-0">
   <h4 className="text-xl font-black">{selected.fullName}</h4><p className="text-slate-500 text-sm mt-1">{selected.email} · {selected.phone}</p>
   <dl className="grid sm:grid-cols-2 gap-4 mt-5 text-sm">{[['City','city'],['Applied as','appliedFor'],['Experience','experienceLevel'],['Skills','skills'],['Education','education'],['Availability','availability']].map(([label,key])=><div key={key}><dt className="text-slate-500">{label}</dt><dd className="font-semibold mt-1 whitespace-pre-wrap break-words">{selected[key]||'Not supplied (legacy application)'}</dd></div>)}</dl>
   <p className="whitespace-pre-wrap text-sm text-slate-700 mt-4 rounded-xl bg-slate-50 p-4">{selected.coverLetter}</p>
   <div className="flex gap-4 flex-wrap my-4">{[['Portfolio','portfolioUrl'],['LinkedIn','linkedinUrl'],['Resume','resumeUrl']].map(([label,key])=>/^https?:\/\//i.test(selected[key]||'')?<a key={key} className="text-blue-700 underline text-sm" href={selected[key]} target="_blank" rel="noreferrer">{label}</a>:null)}</div>
   <div className="grid sm:grid-cols-2 gap-4"><Field label="Application status"><select value={selected.status} className={fieldClass} onChange={e=>update('status',e.target.value)}>{statuses.map(x=><option key={x} disabled={['approved','joined'].includes(x)&&!['approved','joined'].includes(items.find(a=>a._id===selected._id)?.status)}>{x}</option>)}</select></Field><Field label="Employment type (required for approval)"><select value={selected.employmentType||'pending'} className={fieldClass} onChange={e=>update('employmentType',e.target.value)}>{['pending','employee','intern'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Desired role" value={selected.desiredRole||''} onChange={e=>update('desiredRole',e.target.value)}/><Field label="Private admin notes" textarea value={selected.adminNotes||''} onChange={e=>update('adminNotes',e.target.value)}/></div>
   <div className="mt-6 border-t pt-5"><h4 className="font-black text-lg">Assessment · {at.status||'not-assigned'}</h4><p className="text-xs text-slate-500 mt-1">Category: {at.templateKey||at.templateCategory||'legacy'} · Revision: {at.templateRevision??'—'}. Changes to quiz templates do not alter an existing applicant's saved questions.</p>
    <div className="grid sm:grid-cols-2 gap-4 mt-4"><Field label="Test title" value={at.title||''} onChange={e=>test('title',e.target.value)}/><Field label="Due date (UTC)" type="datetime-local" value={at.dueDate?new Date(at.dueDate).toISOString().slice(0,16):''} onChange={e=>test('dueDate',e.target.value?new Date(e.target.value+'Z').toISOString():null)}/><div className="sm:col-span-2"><Field textarea label="Instructions" value={at.instructions||''} onChange={e=>test('instructions',e.target.value)}/></div></div>
    {selected.testQuestions?.length>0&&<details open={submitted} className="mt-4 border rounded-xl p-4"><summary className="cursor-pointer font-bold">Review quiz questions and applicant answers (admin only)</summary>{selected.testQuestions.map((q,i)=><div className="mt-4 text-sm" key={i}><b>{i+1}. {q.question}</b><ul className="mt-2 space-y-1">{q.options.map((o,j)=><li key={j} className={q.correct===j?'text-blue-800 font-bold':'text-slate-600'}>{j+1}. {o}{q.correct===j?' — correct':''}{selected.testAnswers?.[i]===j?' · applicant answer':''}</li>)}</ul></div>)}</details>}
    {submitted&&<div className="mt-4"><p className="font-bold">Server-scored result: {at.score??0} / {at.maxScore??'—'}</p><Field textarea label="Your review notes" value={at.reviewNotes||''} onChange={e=>test('reviewNotes',e.target.value)}/></div>}
    <p className="text-sm mt-4 text-slate-500">Applicant confirmation / assessment email: {at.emailStatus||'not-sent'}{at.emailError?` — ${at.emailError}`:''}</p>
    <div className="flex flex-wrap gap-3 mt-5"><button disabled={busy} className={secondary} onClick={()=>action('save')}>Save changes</button><button disabled={busy||submitted||(at.status==='assigned'&&!!selected.testQuestions?.length)} className={secondary} onClick={()=>action('generate')}>Generate legacy quiz</button><button disabled={busy||!['draft','assigned'].includes(at.status)} className={secondary} onClick={()=>action('send')}>{at.emailStatus==='sent'?'Resend assessment':'Send assessment email'}</button><button disabled={busy} className={secondary} onClick={onQuizzes}>Edit quiz templates</button></div>
    <div className="mt-5 rounded-xl border p-4"><p className="text-sm">Read the submitted answers, choose employee/intern and record your decision. Approval alone does not send a certificate.</p><div className="mt-4 flex gap-3 flex-wrap"><button disabled={busy||!submitted||!!selected.certificate?.issued||!['employee','intern'].includes(selected.employmentType)} className={button} onClick={()=>action('approve')}>Approve review & open certificate</button><button disabled={busy||!submitted||!!selected.certificate?.issued} className={secondary} onClick={()=>action('reject')}>Decline after review</button><button disabled={busy} className={secondary} onClick={()=>onCertificates?.(selected._id)}>Open applicant certificate</button></div></div>
    {portal&&<div className="mt-4 p-4 border rounded-xl"><p className="font-bold text-sm">Private candidate link — share only with this applicant</p><textarea readOnly className={fieldClass} value={portal}/><button className={secondary} onClick={()=>navigator.clipboard.writeText(portal).then(()=>setMessage('Private link copied.')).catch(()=>setError('Copy the link from the field above.'))}>Copy private link</button></div>}
   </div>
  </div>:<div className="p-10 text-slate-500 text-center">Select an application to review.</div>}</div>
 </section>;
}
