'use client';
import { useEffect, useState } from 'react';
import { FiExternalLink, FiStar, FiX } from 'react-icons/fi';
import { mediaUrl } from '../lib/media';
const safeLink=value=>/^https?:\/\//i.test(value||'')?value:'';
export default function ReviewList({reviews=[],error=''}) {
 const [proof,setProof]=useState(null);
 useEffect(()=>{if(!proof)return;const close=e=>{if(e.key==='Escape')setProof(null)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[proof]);
 return <section className="max-w-7xl mx-auto px-5 lg:px-8 pb-20" aria-labelledby="all-client-reviews">
  <div className="mb-8"><p className="eyebrow">CLIENT EXPERIENCES</p><h2 id="all-client-reviews" className="section-heading mt-4">All client reviews <span className="text-blue-700 text-xl">({reviews.length})</span></h2></div>
  {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700 mb-5">{error}</p>}
  {reviews.length ? <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">{reviews.map((r,i)=>{
   const proofUrl=mediaUrl(r.proofScreenshot||r.proofScreenshots?.[0]||'');
   return <article key={r._id||i} className="review-tile flex flex-col">
    <div className="flex gap-1 text-blue-700" aria-label={`${r.rating} out of 5 stars`}>{[1,2,3,4,5].map(n=><FiStar key={n} aria-hidden="true" className={n<=r.rating?'fill-current':'text-slate-300'}/>)}</div>
    <p className="mt-6 text-[15px] leading-8 text-[#364461] whitespace-pre-line break-words flex-1">{r.feedbackText}</p>
    {proofUrl&&<button type="button" onClick={()=>setProof(proofUrl)} className="mt-5 text-left rounded-xl border overflow-hidden"><img src={proofUrl} alt={`Project proof shared by ${r.clientName}`} loading="lazy" decoding="async" className="w-full h-40 object-contain bg-slate-50"/><span className="block px-3 py-2 text-blue-700 text-sm font-semibold">View project proof</span></button>}
    <div className="border-t mt-6 pt-5 border-[#e9edf6]"><h3 className="font-extrabold text-[#0f1a37]">{r.clientName}</h3>{r.companyName&&<p className="mt-1 text-sm text-slate-500">{r.companyName}</p>}<div className="flex flex-wrap gap-4 mt-3">{[['Client website',r.clientWebsiteUrl],['Delivered work',r.projectLink]].map(([label,url])=>safeLink(url)&&<a key={label} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex gap-1 items-center text-sm font-semibold text-blue-700">{label}<FiExternalLink/></a>)}</div></div>
   </article>;
  })}</div> : !error&&<div className="rounded-2xl border bg-white p-8 text-slate-600">No reviews have been published yet. Share your experience using the form above.</div>}
  {proof&&<div className="fixed inset-0 z-[130] bg-slate-950/90 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label="Project proof" onClick={()=>setProof(null)}><button autoFocus type="button" aria-label="Close project proof" className="absolute top-5 right-5 bg-white rounded-full p-3 text-slate-900" onClick={()=>setProof(null)}><FiX/></button><img src={proof} alt="Client project proof" onClick={e=>e.stopPropagation()} className="max-w-full max-h-[85vh] rounded-xl object-contain"/></div>}
 </section>;
}
