'use client';
import {useEffect,useState} from 'react';
import {FiArrowRight,FiArrowUpRight,FiCode,FiGlobe,FiSmartphone,FiPenTool,FiShoppingCart,FiBarChart2,FiCpu,FiDatabase,FiMonitor,FiServer,FiCloud,FiShield,FiCamera,FiLayers,FiTrendingUp,FiBriefcase,FiZap} from 'react-icons/fi';
import Link from './components/RouterLink';
import PageBanner from './components/PageBanner';
import SEO from './components/SEO';
import ServiceRequestModal from './components/ServiceRequestModal';
import {api} from './lib/api';
import { SERVICE_ICONS as icons } from './lib/service-icons';
import {fallbackServices} from './lib/data';
import ServiceShowcase from './components/ServiceShowcase';
import {serviceMediaFor} from './lib/stock-media.mjs';
import Reveal from './components/Reveal';
import {completeServiceList} from './lib/service-content';
import scoped from './styles/requested-changes.module.css';

export default function Services({initialServices=null}){
 const [services,setServices]=useState(initialServices ?? fallbackServices);
 const [selected,setSelected]=useState(null);
 useEffect(()=>{if(initialServices!==null)setServices(initialServices);},[initialServices]);
 useEffect(()=>{if(initialServices!==null){setServices(initialServices);return;}let active=true;api('/services?active=true').then(r=>{if(active&&Array.isArray(r.data))setServices(r.data)}).catch(()=>{});return()=>{active=false}},[initialServices]);
 return <><SEO title="Web, Apps & Software Services" description="CoffeeCODEHub offers custom websites, software, mobile apps, UI/UX, e-commerce and digital solutions." path="/services" />
 <main className="pt-[82px] bg-[#f1f5f9] min-h-screen"><PageBanner label="OUR EXPERTISE" title={<>Digital solutions, <span className="gradient-text">done beautifully.</span></>} description="Strategy, design and development under one roof. Discover the right services for what you want to create."/>
 <div className="mx-auto max-w-7xl px-5 lg:px-8 py-20 lg:py-24"><div className="flex flex-wrap justify-between items-center gap-4 mb-10"><p className="eyebrow"><span className="eyebrow-dot"/> EXPLORE OUR SERVICES</p><p className="text-sm text-slate-500">Pick a service to learn more or send us your brief.</p></div>
 <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">{completeServiceList(services).map((s,i)=>{const Icon=icons[s.iconIdentifier]||FiCode;const media=serviceMediaFor(s);return <Reveal key={s._id||s.slug||i} className="h-full" delay={i%3*60}><article className="service-tile service-card-video cch-service-card relative flex flex-col h-full"><div className="service-tile-num">{String(i+1).padStart(2,'0')}</div><div className={`service-icon service-icon-${i%3} ${scoped.serviceIcon}`}><Icon/></div><p className="text-xs font-bold tracking-[.17em] uppercase text-[#615dd4] mt-8">{s.category||'IT service'}</p><h2 className="service-card-title mt-3 text-2xl font-black tracking-tight text-[#111e3d]">{s.title}</h2><p className="service-card-description mt-4 text-sm leading-7 text-[#64718c]">{s.shortDescription}</p>
 <div className="service-card-media"><ServiceShowcase service={s}/></div>
 <div className="service-card-tech mt-5 flex flex-wrap gap-2">{(s.technologies||[]).slice(0,4).map(t=><span key={t} className="px-3 py-1.5 text-xs font-semibold text-[#5c6a82] bg-[#f0f3fb] rounded-full">{t}</span>)}</div>
 <div className="service-card-footer border-t border-[#edf0f6] flex items-center justify-between gap-2"><Link to={`/services/${s.slug||''}`} className="card-text-link">Explore service <FiArrowUpRight/></Link><button onClick={()=>setSelected(s)} className="cch-service-cta" aria-label={`Request ${s.title}`}>Discuss your project <FiArrowRight/></button></div>
 </article></Reveal>})}</div><p className="cch-services-note">Motion studies illustrate each service, not completed client projects or guaranteed results. Tell us your goals and we’ll help define the right scope.</p></div></main>{selected&&<ServiceRequestModal service={selected} onClose={()=>setSelected(null)}/>}</>;
}
