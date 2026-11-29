'use client';
import {useState} from 'react';
import {api} from '../lib/api';
/** Correct answers never enter this component; the server scores the saved snapshot. */
export default function CandidateQuiz({applicationId,token,quiz,onSubmitted}){
 const [answers,setAnswers]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const questions=quiz?.questions||[];
 async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setError('');try{
  const r=await api(`/applications/${applicationId}/test/submit`,{method:'POST',auth:false,headers:{'X-Application-Token':token},body:JSON.stringify({answers})});
  onSubmitted(r.data);
 }catch(e){setError(e.message);}finally{setBusy(false);}}
 return <form onSubmit={submit} className="space-y-5" aria-label="Team joining assessment">
  <div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Step 2 of 2 · Introductory quiz</p><h3 className="mt-2 text-2xl font-black text-slate-950">{quiz.title}</h3><p className="mt-3 text-sm text-slate-600 leading-7 whitespace-pre-line">{quiz.instructions}</p><p className="mt-3 text-sm font-semibold text-blue-700" aria-live="polite">{answers.filter(Number.isInteger).length} of {questions.length} answered</p></div>
  {questions.map((q,i)=><fieldset disabled={busy} key={q.id??i} className="rounded-2xl border border-slate-200 p-4 sm:p-5"><legend className="px-2 text-sm font-bold text-slate-900">{i+1}. {q.question}</legend><div className="mt-2 grid gap-2">{q.options.map((option,j)=><label key={j} className={`flex items-start gap-3 rounded-xl border p-3 text-sm cursor-pointer ${answers[i]===j?'border-blue-500 bg-blue-50 text-blue-900':'border-slate-200 text-slate-700 hover:bg-slate-50'}`}><input required className="mt-1 accent-blue-700" type="radio" name={`quiz-${applicationId}-${i}`} checked={answers[i]===j} onChange={()=>setAnswers(old=>{const a=[...old];a[i]=j;return a;})}/><span>{option}</span></label>)}</div></fieldset>)}
  {error&&<p role="alert" className="rounded-xl bg-red-50 text-red-700 p-4">{error}</p>}
  <p className="text-xs leading-6 text-slate-500">Check your answers before submitting. You can submit this assessment once. Your result does not automatically approve employment or issue a certificate.</p>
  <button disabled={busy||!questions.length||questions.some((_,i)=>!Number.isInteger(answers[i]))} className="w-full rounded-xl bg-blue-700 text-white py-4 font-bold disabled:opacity-50">{busy?'Submitting answers...':'Submit assessment'}</button>
 </form>;
}
