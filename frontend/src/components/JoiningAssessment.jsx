"use client";
import {useState} from 'react';
import {api} from '../lib/api';
/** Candidate-safe questions only: answer keys are never returned by the API. */
export default function JoiningAssessment({application,quiz}){
 const [answers,setAnswers]=useState([]),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  const headers={'X-Application-Token':application.accessToken};
  try{const r=await api(`/applications/${application._id}/test/submit`,{method:'POST',auth:false,headers,body:JSON.stringify({answers}),signal:AbortSignal.timeout(30000)});setResult(r.data);}
  catch(e){
   // A timeout might happen AFTER a durable submit. Read before inviting a retry.
   try{const r=await api(`/applications/${application._id}/portal`,{auth:false,headers,cache:'no-store'});const t=r.data?.application?.test;
    if(['submitted','reviewed'].includes(t?.status)){setResult({score:t.score,maxScore:t.maxScore});return;}}
   catch{}setError(e.message||'We could not confirm submission. Check your private portal before retrying.');
  }finally{setBusy(false);}
 }
 if(!quiz)return <div className="rounded-2xl border p-6"><h4 className="text-xl font-black">Application saved</h4><p className="mt-3 text-slate-600">The administrator has currently disabled quizzes. Your profile is saved for review. Your private portal will show the assessment when it is opened.</p></div>;
 if(result)return <section aria-live="polite" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6"><h4 className="text-xl font-black text-emerald-900">Quiz submitted for admin review</h4><p className="mt-3">Recorded score: {result.score} / {result.maxScore}.</p><p className="mt-3 text-sm leading-6">Your answers are saved in Recruitment. After the team reviews and approves your assessment, an administrator can issue your certificate and email the PDF to <strong>{application.email}</strong>. A score alone does not issue a certificate.</p></section>;
 return <form onSubmit={submit} className="space-y-5"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Step 2 · Your role quiz</p><h4 className="mt-2 text-xl font-black">{quiz.title}</h4><p className="mt-2 text-sm leading-6 text-slate-600">{quiz.instructions}</p></div>
 {quiz.questions.map((q,i)=><fieldset disabled={busy} key={q.id??i} className="rounded-xl border p-4"><legend className="px-1 font-semibold text-sm">{i+1}. {q.question}</legend><div className="space-y-2">{q.options.map((o,j)=><label key={j} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm hover:bg-blue-50"><input type="radio" required name={`instant-question-${i}`} checked={answers[i]===j} onChange={()=>setAnswers(old=>{const next=[...old];next[i]=j;return next;})}/><span>{o}</span></label>)}</div></fieldset>)}
 {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
 <p className="text-xs text-slate-500">Review all answers before submitting. The saved attempt cannot be overwritten.</p>
 <button className="btn-primary disabled:opacity-50" disabled={busy||quiz.questions.some((_,i)=>!Number.isInteger(answers[i]))}>{busy?'Saving quiz…':'Submit quiz for review'}</button></form>;
}
