'use client';
import {useState} from 'react';
import LoopVideo from './LoopVideo';
import {stockAssetForUrl} from '../lib/stock-media.mjs';
import {useSite} from '../context/useSite';
import {MEDIA_DEFAULTS,showcaseItems} from '../lib/about-content';
import {mediaUrl,allowedShowcaseVideo} from '../lib/media';
import Reveal from './Reveal';
function VideoCard({item}){
 const url=mediaUrl(item.url);const asset=stockAssetForUrl(item.url);
 return <article className="showcase-card"><div className="showcase-frame">
  <LoopVideo asset={asset} src={url} poster={item.poster?mediaUrl(item.poster):undefined} title={item.title}/>
 </div><div className="p-6"><h3 className="font-bold text-xl text-slate-950">{item.title}</h3>{item.description&&<p className="mt-3 text-sm text-slate-600 leading-7">{item.description}</p>}</div></article>;
}
export default function MediaShowcase({placement='about'}){
 const {home}=useSite();const data={...MEDIA_DEFAULTS,...(home.mediaShowcase||{})};
 const items=showcaseItems(data,placement).filter(x=>x.type!=='embed' && allowedShowcaseVideo(x.url));
 if(!items.length) return null;
 return <section className="py-16 lg:py-20 bg-[#f7f9fe]"><div className="mx-auto max-w-7xl px-5 lg:px-8"><Reveal><p className="eyebrow"><span className="eyebrow-dot"/> INSIDE THE PROCESS</p><h2 className="section-heading mt-5">{data.heading||MEDIA_DEFAULTS.heading}</h2><p className="mt-5 text-slate-600 max-w-3xl leading-8">{data.description||MEDIA_DEFAULTS.description}</p></Reveal>{items.length>0&&<div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{items.map((item,i)=><Reveal key={`${item.url}-${i}`} delay={i%3*70}><VideoCard item={item}/></Reveal>)}</div>}{items.some(x=>x.isStock||stockAssetForUrl(x.url))&&<p className="showcase-stock-note">Illustrative motion previews; not client project recordings.</p>}</div></section>;
}
