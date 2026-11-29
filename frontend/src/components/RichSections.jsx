'use client';
import {mediaUrl} from '../lib/media';
import LoopVideo from './LoopVideo';
import Reveal from './Reveal';

// Public rich content blocks come from the authenticated CMS and contain plain text only.
export default function RichSections({sections=[],label='MORE TO EXPLORE'}){
 const items=Array.isArray(sections)?sections.filter(x=>x?.isPublished!==false&&x?.title?.trim()&&x?.description?.trim()).slice(0,20).sort((a,b)=>(a.displayOrder||0)-(b.displayOrder||0)):[];
 if(!items.length)return null;
 return <section className="py-16 lg:py-20 bg-white" aria-label={label}>
  <div className="mx-auto max-w-7xl px-5 lg:px-8 space-y-14 lg:space-y-20">
  {items.map((item,i)=>{
   const media=item.video? <div className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-950 aspect-video"><LoopVideo src={mediaUrl(item.video)} poster={item.image?mediaUrl(item.image):undefined} title={item.mediaAlt||item.title}/></div>
    :item.image?<img src={mediaUrl(item.image)} alt={item.mediaAlt||item.title} loading="lazy" decoding="async" className="rounded-3xl w-full max-h-[420px] aspect-video object-contain bg-slate-50 border border-slate-200"/>:null;
   return <Reveal key={`${item.title}-${i}`}><article className={`grid ${item.layout==='full'?'grid-cols-1':'lg:grid-cols-2'} items-center gap-8 lg:gap-14`}>
    <div className={item.layout==='image-left'?'lg:order-2':''}><p className="eyebrow"><span className="eyebrow-dot"/>{label}</p><h2 className="mt-4 text-3xl md:text-4xl font-black tracking-tight text-slate-950">{item.title}</h2><p className="mt-5 text-slate-600 leading-8 whitespace-pre-line">{item.description}</p></div>
    {media&&<div className={item.layout==='image-left'?'lg:order-1':''}>{media}</div>}
   </article></Reveal>;
  })}
  </div>
 </section>;
}
