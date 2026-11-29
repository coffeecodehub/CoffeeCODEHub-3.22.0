'use client';
import { useEffect, useState } from 'react';
import SEO from './components/SEO';
import BackButton from './components/BackButton';
import { api } from './lib/api';
import ReviewList from './components/ReviewList';
import { FiStar, FiUploadCloud, FiExternalLink, FiCheck, FiX } from 'react-icons/fi';

export default function Review({initialReviews=null}){
  const [reviews,setReviews]=useState(initialReviews ?? []);
  const [reviewError,setReviewError]=useState('');
  useEffect(()=>{if(initialReviews!==null)return;let active=true;api('/reviews',{cache:'no-store'}).then(r=>{if(active)setReviews(r.data || [])}).catch(()=>{if(active)setReviewError('Reviews could not be loaded. Please refresh to try again.')});return()=>{active=false};},[initialReviews]);
  const [d,setD]=useState({clientName:'',companyName:'',clientWebsiteUrl:'',projectLink:'',rating:5,feedbackText:''});
  const [file,setFile]=useState(null);
  const [preview,setPreview]=useState('');
  const [state,setState]=useState({loading:false,done:false,error:'',uploaded:false});
  const u=(k,v)=>setD(x=>({...x,[k]:v}));
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
  function choose(e){
    const next=e.target.files?.[0]||null;
    if(!next)return;
    if(!next.type.startsWith('image/')){setState(s=>({...s,error:'Please choose an image file.'}));return;}
    if(next.size>15*1024*1024){setState(s=>({...s,error:'Image must be 15 MB or smaller.'}));return;}
    if(preview)URL.revokeObjectURL(preview);
    setFile(next);setPreview(URL.createObjectURL(next));setState(s=>({...s,error:''}));e.target.value='';
  }
  function removeImage(){if(preview)URL.revokeObjectURL(preview);setFile(null);setPreview('');}
  async function submit(e){
    e.preventDefault(); setState({loading:true,done:false,error:''});
    try{
      const form=new FormData(); Object.entries(d).forEach(([k,v])=>form.append(k,String(v)));
      if(file)form.append('proofScreenshot',file);
      const published=await api('/reviews',{method:'POST',body:form});
      if(published.data)setReviews(items=>[published.data,...items.filter(x=>x._id!==published.data._id)]);
      setState({loading:false,done:true,error:'',uploaded:Boolean(file)});
    }catch(err){setState({loading:false,done:false,error:err.message,uploaded:false});}
  }
  return <><SEO title="Client Reviews | CoffeeCODEHub" description="Share your experience with CoffeeCODEHub and tell future clients about the website, app, software or digital work we delivered." path="/review"/><main className="pt-20 bg-slate-50 min-h-screen"><div className="max-w-7xl mx-auto px-5 lg:px-8 pt-6"><BackButton/></div><div className="max-w-3xl mx-auto px-5 py-14 lg:py-20"><div className="bg-white border rounded-[2rem] p-8 md:p-10 shadow-xl"><p className="text-xs uppercase tracking-widest font-black text-[#1d4ed8]">Client feedback</p><h1 className="mt-3 text-4xl md:text-5xl font-black">Share your CoffeeCODEHub experience.</h1><p className="mt-4 text-slate-600 leading-7">Tell future clients what we built for you. Your company website and the link to the website, app, video, repository or any other delivered work are optional.</p>{state.done?<div className="mt-8 rounded-2xl bg-emerald-50 border border-emerald-100 p-7 text-emerald-800"><div className="flex items-center gap-3"><span className="w-11 h-11 rounded-full bg-emerald-100 flex items-center justify-center"><FiCheck/></span><b className="text-xl">Thank you for your feedback.</b></div><p className="mt-3">Your review is now live on CoffeeCODEHub. We appreciate you sharing your experience.</p>{state.uploaded&&<p className="mt-2 text-sm font-bold text-emerald-700">✓ Your project proof image was uploaded with the review.</p>}</div>:<form onSubmit={submit} className="review-form mt-8 space-y-5"><div className="grid md:grid-cols-2 gap-5"><label className="text-sm font-bold">Your Name<input required value={d.clientName} onChange={e=>u('clientName',e.target.value)} placeholder="e.g. Ahmed Khan" className="mt-2 w-full border rounded-xl px-4 py-3"/></label><label className="text-sm font-bold">Company / Business <span className="font-normal text-slate-400">(optional)</span><input value={d.companyName} onChange={e=>u('companyName',e.target.value)} placeholder="e.g. ABC Technologies" className="mt-2 w-full border rounded-xl px-4 py-3"/></label></div><div className="grid md:grid-cols-2 gap-5"><label className="block text-sm font-bold">Your Website <span className="font-normal text-slate-400">(optional)</span><input type="url" value={d.clientWebsiteUrl} onChange={e=>u('clientWebsiteUrl',e.target.value)} placeholder="https://yourcompany.com" className="mt-2 w-full border rounded-xl px-4 py-3"/></label><label className="block text-sm font-bold">Delivered Work Link <span className="font-normal text-slate-400">(optional)</span><input type="url" value={d.projectLink} onChange={e=>u('projectLink',e.target.value)} placeholder="Website, app, YouTube, Drive, GitHub, etc." className="mt-2 w-full border rounded-xl px-4 py-3"/></label></div><fieldset><legend className="text-sm font-bold">Your Rating</legend><div className="mt-3 flex gap-2">{[1,2,3,4,5].map(x=><button type="button" key={x} onClick={()=>u('rating',x)} aria-label={`${x} stars`} aria-pressed={d.rating===x} className={`w-11 h-11 rounded-xl border flex items-center justify-center ${d.rating>=x?'bg-blue-50 text-[#1d4ed8] border-blue-300':'bg-white text-slate-300'}`}><FiStar className={d.rating>=x?'fill-current':''}/></button>)}</div></fieldset><label className="block text-sm font-bold">Your Feedback<textarea required rows="7" value={d.feedbackText} onChange={e=>u('feedbackText',e.target.value)} placeholder="What did CoffeeCODEHub build for you, and how was your experience working with our team?" className="mt-2 w-full border rounded-xl px-4 py-3"/></label><div className="block text-sm font-bold">Project Proof <span className="font-normal text-slate-400">(optional, one image)</span><div className="mt-2 border-2 border-dashed rounded-2xl p-5 text-center"><FiUploadCloud className="mx-auto text-2xl text-[#1d4ed8]"/><p className="mt-2 text-sm text-slate-500">Upload one screenshot of the website, app, dashboard or other work we delivered.</p>{preview?<div className="mt-4 relative max-w-md mx-auto"><img src={preview} alt="Selected project proof" className="w-full max-h-80 object-contain bg-slate-100 rounded-xl border"/><button type="button" onClick={removeImage} className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white text-red-600 shadow flex items-center justify-center" aria-label="Remove image"><FiX/></button><p className="mt-2 text-xs font-bold text-emerald-600">✓ Image selected and ready to upload</p><p className="text-xs text-slate-500 truncate">{file?.name}</p></div>:<label className="mt-3 inline-flex cursor-pointer items-center gap-2 bg-slate-950 text-white px-4 py-2.5 rounded-xl text-sm font-bold"><FiUploadCloud/> Choose image<input type="file" accept="image/*" onChange={choose} className="hidden"/></label>}</div></div>{state.error&&<p className="bg-red-50 text-red-600 p-3 rounded-xl">{state.error}</p>}<button type="submit" disabled={state.loading} className="w-full text-white bg-[#1d4ed8] py-4 rounded-xl font-black disabled:opacity-60">{state.loading?'Publishing...':'Publish My Review'} <FiExternalLink className="inline ml-1"/></button></form>}</div></div><ReviewList reviews={reviews} error={reviewError}/></main></>;
}
