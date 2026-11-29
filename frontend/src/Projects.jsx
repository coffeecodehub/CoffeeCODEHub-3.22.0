'use client';
import {useEffect,useState} from 'react';
import {FiArrowUpRight} from 'react-icons/fi';
import Link from './components/RouterLink';
import PageBanner from './components/PageBanner';
import SEO from './components/SEO';
import {api} from './lib/api';
import {fallbackProjects} from './lib/data';
import {mediaUrl} from './lib/media';
function route(p){return `/project/${encodeURIComponent(p.slug&&!/^https?:\/\//i.test(p.slug)?p.slug:(p._id||p.id))}`}
export default function Projects({initialProjects=null}){
 const [projects,setProjects]=useState(initialProjects);const [filter,setFilter]=useState('All');
  useEffect(()=>{if(initialProjects!==null)setProjects(initialProjects);},[initialProjects]);
 
 useEffect(()=>{if(initialProjects!==null){setProjects(initialProjects);return;}let active=true;api('/projects').then(r=>{if(active)setProjects(Array.isArray(r.data)?r.data:fallbackProjects)}).catch(()=>{if(active)setProjects(fallbackProjects)});return()=>{active=false}},[initialProjects]);
 const cats=['All',...new Set((projects||[]).map(p=>p.category).filter(Boolean))];
 const visible=filter==='All'?projects||[]:(projects||[]).filter(p=>p.category===filter);
 return <><SEO title="Projects & Case Studies" description="Discover CoffeeCODEHub digital projects, website design, web applications, software and mobile experiences." path="/projects"/>
 <main className="pt-[82px] bg-[#f7f9fe] min-h-screen"><PageBanner label="SELECTED WORK" title={<>Ideas made <span className="gradient-text">tangible.</span></>} description="A closer look at our design thinking, engineering and the experiences we create."/>
 <div className="mx-auto max-w-7xl px-5 lg:px-8 py-20 lg:py-24"><div className="flex flex-wrap items-center justify-between gap-5 mb-11"><h2 className="text-2xl font-black text-[#111e3d]">Explore projects <span className="text-[#767b97]">{projects?.length||''}</span></h2><div className="flex flex-wrap gap-2">{cats.map(c=><button key={c} type="button" onClick={()=>setFilter(c)} aria-pressed={filter===c} className={`rounded-full border px-4 py-2.5 text-xs font-bold ${filter===c?'bg-[#343edf] text-white border-[#343edf]':'bg-white border-[#dfe5f1] text-[#5e6d87] hover:border-indigo-300'}`}>{c}</button>)}</div></div>
 {!projects?<div className="py-20 text-center text-slate-500">Loading projects...</div>:<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">{visible.map((p,i)=><Link to={route(p)} key={p._id||p.slug||i} className="project-tile group"><div className="relative aspect-[16/11] overflow-hidden rounded-[21px] bg-[#edf0fa]"><img src={mediaUrl(p.coverImage||p.image)} alt={p.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"/><span className="project-go"><FiArrowUpRight/></span></div><div className="pt-6"><p className="text-xs font-extrabold tracking-[.18em] uppercase text-[#5d5bd9]">{p.category||'Digital project'}</p><h3 className="mt-3 text-2xl font-black tracking-tight text-[#111b3a]">{p.title}</h3><p className="mt-3 text-sm leading-7 text-slate-600">{p.shortDescription||p.desc}</p></div><div className="mt-5 flex flex-wrap gap-2">{(p.techStack||[]).slice(0,4).map(t=><span key={t} className="rounded-full bg-[#f0f3fd] px-3 py-1.5 text-xs font-semibold text-[#62708a]">{t}</span>)}</div></Link>)}</div>}
 </div></main></>;
}
