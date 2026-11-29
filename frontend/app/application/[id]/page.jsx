'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiArrowLeft, FiCheckCircle, FiClock, FiAward, FiFileText } from 'react-icons/fi';
import { api } from '../../../src/lib/api';
import BackButton from '../../../src/components/BackButton';
import {saveApplication,tokenFor,forgetApplication} from '../../../src/lib/candidate-storage';

function ApplicationPortalPage() {
  const params=useParams();
  const search=useSearchParams();
  const router=useRouter();
  const id=String(params?.id || '');
  const [token,setToken]=useState('');
  const [tokenReady,setTokenReady]=useState(false);
  useEffect(()=>{if(!id)return;let value=search.get('token')||new URLSearchParams(window.location.hash.slice(1)).get('token')||'';try{value=value||tokenFor(id)||'';if(value)sessionStorage.setItem(`cch_application_${id}`,value);}catch{}setToken(value);setTokenReady(true);if(value&&search.get('token'))window.history.replaceState(window.history.state,'',`${window.location.pathname}#token=${encodeURIComponent(value)}`);},[id,search]);
  const [portal,setPortal]=useState(null);
  const [answers,setAnswers]=useState([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [startingQuiz,setStartingQuiz]=useState(false);
  const attemptedQuiz=useRef('');
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try { const result=await api(`/applications/${id}/portal`,{auth:false,headers:{'X-Application-Token':token},cache:'no-store'}); setPortal(result.data); saveApplication({id,token,fullName:result.data.application.fullName,desiredRole:result.data.application.desiredRole}); setAnswers(result.data.answers || []); }
    catch(e){setError(e.message || 'Unable to load your application portal.');}
    finally{setLoading(false);}
  },[id,token]);
  useEffect(()=>{if(!tokenReady)return; if(id && token) load(); else {setError('This application link is incomplete.');setLoading(false);} },[id,token,tokenReady,load]);

  const startQuiz=useCallback(async()=>{
    if(!portal?.features?.applicationQuizEnabled||portal.application.test.status!=='not-assigned'||startingQuiz||busy)return;
    setStartingQuiz(true);setError('');
    try{await api(`/applications/${id}/test/start`,{method:'POST',auth:false,headers:{'X-Application-Token':token},body:'{}',signal:AbortSignal.timeout(25000)});await load();}
    catch(e){setError(e.message||'Unable to open your assessment.');}
    finally{setStartingQuiz(false);}
  },[portal,id,token,startingQuiz,busy,load]);
  useEffect(()=>{const attemptKey=id+':'+token;if(portal?.features?.applicationQuizEnabled&&portal.application.test.status==='not-assigned'&&attemptedQuiz.current!==attemptKey){attemptedQuiz.current=attemptKey;startQuiz();}},[id,token,portal?.features?.applicationQuizEnabled,portal?.application?.test?.status,startQuiz]);

  async function submitTest(e){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    try { const result=await api(`/applications/${id}/test/submit`,{method:'POST',auth:false,headers:{'X-Application-Token':token},body:JSON.stringify({answers})}); setMessage(`Test submitted successfully. Score: ${result.data.score}/${result.data.maxScore}.`); await load(); }
    catch(e){setError(e.message || 'Unable to submit your test.');}
    finally{setBusy(false);}
  }
  async function requestCertificate(){
    setBusy(true);setError('');setMessage('');
    try { const result=await api(`/applications/${id}/certificate/request`,{method:'POST',auth:false,headers:{'X-Application-Token':token},body:'{}'});setMessage(result.message);await load(); }
    catch(e){setError(e.message || 'Unable to request certificate.');}
    finally{setBusy(false);}
  }

  return <main className="min-h-screen bg-[#f5f7fa] px-4 py-10 sm:px-6">
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3"><BackButton fallback="/application"/><Link href="/application" className="mb-4 text-sm font-semibold text-blue-700">All applications / Certificate status</Link></div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">CoffeeCODEHub · Candidate portal</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">Your application</h1>{token&&<button type="button" className="mt-3 text-blue-700 text-sm font-semibold underline" onClick={()=>navigator.clipboard.writeText(`${window.location.origin}/application/${id}#token=${token}`).then(()=>setMessage('Private link copied. Keep it safe.')).catch(()=>setError('Copy the complete address from your browser address bar.'))}>Save private link</button>}
        {portal&&<div className="mt-4 flex flex-wrap gap-4 text-xs"><button className="text-blue-700 underline" onClick={()=>{saveApplication({id,token,fullName:portal.application.fullName,desiredRole:portal.application.desiredRole},true);setMessage('Access saved on this browser for 30 days. Use only on a private device.');}}>Remember on this private device (30 days)</button><button className="text-slate-600 underline" onClick={()=>{forgetApplication(id);window.location.replace('/application');}}>Forget access on this device</button></div>}
        {loading ? <div aria-live="polite" className="mt-8 space-y-4"><div className="h-5 w-1/3 animate-pulse rounded bg-slate-100"/><div className="h-24 animate-pulse rounded-xl bg-slate-100"/></div> :
        error && !portal ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}<Link href="/application" className="mt-3 block font-bold underline">Recover access / Apply for certificate</Link><p className="mt-2">Use your saved private link, or open Applicant portal to recover access by email.</p></div> :
        portal && <>
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="text-lg font-semibold text-slate-900">{portal.application.fullName}</h2>
            <p className="mt-1 text-sm text-slate-600">{portal.application.desiredRole || 'Role not specified'}</p>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">Application status: {portal.application.status.replaceAll('-',' ')}</p>
          </div>
          {message && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
          {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {portal.features?.applicationQuizEnabled&&portal.application.test.status==='not-assigned'&&!startingQuiz&&<button type="button" onClick={startQuiz} className="mt-5 rounded-lg bg-blue-700 px-4 py-3 text-white">Open / retry role assessment</button>}
          <section className="mt-7">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><FiFileText/></span><div><h2 className="font-semibold text-slate-900">Role assessment</h2><p className="text-sm text-slate-500">{portal.application.test.title || 'Assessment'}</p></div></div>
            {portal.application.test.instructions && <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-600">{portal.application.test.instructions}</p>}
            {portal.application.test.dueDate && <p className="mt-2 flex items-center gap-2 text-sm text-slate-500"><FiClock/> Due {new Date(portal.application.test.dueDate).toLocaleDateString()}</p>}
            {!portal.features?.applicationQuizEnabled && ['not-assigned','assigned','draft'].includes(portal.application.test.status) ? <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Assessments are currently disabled by the administrator. Your application is saved; check this portal again when the quiz is opened.</div> : startingQuiz ? <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">Preparing your role assessment…</div> : portal.application.test.status==='assigned' && portal.questions.length>0 ? <form onSubmit={submitTest} className="mt-5 space-y-5">
              <p className="text-sm text-slate-600">Choose one answer for every question. You can submit this test once.</p>
              {portal.questions.map((q,i)=><fieldset key={q.id} className="rounded-xl border border-slate-200 p-4 sm:p-5"><legend className="px-1 text-sm font-semibold text-slate-900">{i+1}. {q.question}</legend><div className="mt-2 space-y-2">{q.options.map((option,j)=><label key={option} className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-100 p-3 text-sm text-slate-700 hover:bg-slate-50"><input required type="radio" name={`question-${i}`} checked={answers[i]===j} onChange={()=>setAnswers(a=>{const next=[...a];next[i]=j;return next;})} className="mt-0.5"/> {option}</label>)}</div></fieldset>)}
              <button disabled={busy || portal.questions.some((_,i)=>!Number.isInteger(answers[i]))} className="rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy?'Submitting…':'Submit test'}</button>
            </form> : <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">{['not-assigned','draft'].includes(portal.application.test.status)?'Your test has not been assigned yet. Please check back after the team updates your application.':portal.application.test.status==='submitted' || portal.application.test.status==='reviewed'?`Test submitted. Recorded score: ${portal.application.test.score ?? 'Pending review'}/${portal.application.test.maxScore ?? '—'}.`:'No test is available right now.'}</div>}
          </section>
          {portal.features?.certificatePortalEnabled && (portal.application.test.status==='submitted' || portal.application.test.status==='reviewed') && <section id="certificate-status" className="mt-8 border-t border-slate-200 pt-7">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><FiAward/></span><div><h2 className="font-semibold text-slate-900">Apply for certificate / Request status</h2><p className="text-sm text-slate-500">A certificate is issued only after admin approval.</p></div></div>
            <div className="mt-4 rounded-xl border border-slate-200 p-4">
              {portal.application.certificate.revoked ? <p className="text-sm text-red-700">This certificate has been revoked. Contact the issuing team for details.</p> : portal.application.certificate.requestStatus==='not-requested' ? <><p className="text-sm text-slate-600">Your test has been submitted. You can now request a certificate for admin review.</p><button type="button" disabled={busy} onClick={requestCertificate} className="mt-4 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50">Apply for Certificate</button></> :
              portal.application.certificate.requestStatus==='pending' ? <p className="text-sm font-medium text-amber-800">Quiz received. The team will review your answers before issuing a certificate.</p> :
              portal.application.certificate.requestStatus==='rejected' ? <p className="text-sm text-red-700">Your certificate request was declined. Contact the team if you need more information.</p> :
              portal.application.certificate.issued ? <div><p className="text-sm font-medium text-emerald-700">Certificate approved and issued.</p><p className="mt-2 text-sm text-slate-600">Certificate email: {portal.application.certificate.emailStatus==='sent'?'accepted by the provider':portal.application.certificate.emailStatus==='blocked'?'not sent — awaiting email configuration':portal.application.certificate.emailStatus||'not sent'}. Recipient: {portal.application.email}.</p><Link className="mt-4 inline-flex rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white" href={`/certificate/${id}`}>View / Download Certificate</Link></div> :
              <p className="text-sm text-emerald-700">Certificate request approved. The certificate is awaiting issuance.</p>}
            </div>
          </section>}
        </>}
      </div>
      <p className="mt-5 text-center text-xs text-slate-500">This private link grants access to your application. Do not share it with others.</p>
    </div>
  </main>;
}

export default function Page(){return <Suspense fallback={<main className="p-10 text-slate-600">Opening private application portal...</main>}><ApplicationPortalPage/></Suspense>;}
