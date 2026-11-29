'use client';
import ServiceShowcase from './components/ServiceShowcase';
import {useEffect, useState} from 'react';
import { heroImage } from './lib/brand';
import HeroBackground from './components/HeroBackground';
import { SERVICE_ICONS as iconMap } from './lib/service-icons';
import {FiArrowRight, FiArrowUpRight, FiCheck, FiCode, FiCpu, FiExternalLink, FiGlobe, FiLayers, FiPenTool, FiPlay, FiSmartphone, FiTrendingUp, FiX, FiZap, FiMonitor, FiShoppingCart, FiDatabase, FiBarChart2} from 'react-icons/fi';
import Link from './components/RouterLink';
import SEO from './components/SEO';
import ServiceRequestModal from './components/ServiceRequestModal';
import {useSite} from './context/useSite';
import {api} from './lib/api';
import {mediaUrl} from './lib/media';
import {fallbackServices,fallbackProjects} from './lib/data';
import scoped from './styles/requested-changes.module.css';

const processDefaults = [
  {title:'Discover',description:'We understand the idea, audience and goals before writing a line of code.'},
  {title:'Design',description:'We shape a clear experience and validate the direction together.'},
  {title:'Develop',description:'We build thoughtfully, with clean code and room to grow.'},
  {title:'Launch & evolve',description:'We test, release and help the product take its next step.'},
];
function projectRoute(p) {
  return `/project/${encodeURIComponent(p.slug && !/^https?:\/\//i.test(p.slug)?p.slug:(p._id||p.id||''))}`;
}
function Eyebrow({children,light=false}) {
  return <p className={`eyebrow ${light?'eyebrow-on-dark':''}`}><span className="eyebrow-dot"/>{children}</p>;
}
function SectionHeading({eyebrow,title,text,light=false,link}) {
  return <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7 mb-12">
    <div className="max-w-3xl"><Eyebrow light={light}>{eyebrow}</Eyebrow><h2 className={`section-heading mt-5 ${light?'text-white':'text-[#0b1532]'}`}>{title}</h2>{text&&<p className={`mt-5 text-lg leading-8 ${light?'text-slate-300':'text-slate-600'}`}>{text}</p>}</div>
    {link&&<Link to={link.href} className={`link-arrow shrink-0 ${light?'text-white':'text-[#273bd7]'}`}>{link.label}<FiArrowUpRight/></Link>}
  </div>;
}
export default function Home({ initialServices = null, initialProjects = null, initialReviews = null }) {
  const {home,site} = useSite();
  const [services,setServices] = useState(initialServices ?? fallbackServices);
  const [projects,setProjects] = useState(initialProjects ?? fallbackProjects);
  const [reviews,setReviews] = useState(initialReviews ?? []);
  const [selected,setSelected] = useState(null);
  useEffect(()=>{if(initialServices!==null)setServices(initialServices);},[initialServices]);
  useEffect(()=>{if(initialProjects!==null)setProjects(initialProjects);},[initialProjects]);
  useEffect(()=>{if(initialReviews!==null)setReviews(initialReviews);},[initialReviews]);
  
  const [proof,setProof] = useState(null);
  useEffect(()=>{
    let active = true;
    if (initialServices === null) api('/services?active=true').then(r=>{if(active && Array.isArray(r.data))setServices(r.data)}).catch(()=>{});
    if (initialProjects === null) api('/projects?featured=true').then(r=>{if(active && Array.isArray(r.data))setProjects(r.data)}).catch(()=>{});
    if (initialReviews === null) api('/reviews?limit=3').then(r=>{if(active && Array.isArray(r.data))setReviews(r.data)}).catch(()=>{});
    return ()=>{active=false};
  },[initialServices,initialProjects,initialReviews]);
  const baseStats = [{value:'8+',label:'Core Services'},{value:'MERN',label:'Delivery Approach'},{value:'24h',label:'Target Response'},{value:'End-to-End',label:'Project Support'}];
  const homeStats = [...(Array.isArray(home.stats) && home.stats.length ? home.stats.slice(0,4) : baseStats)];
  while(homeStats.length < 4) homeStats.push(baseStats[homeStats.length]);
  const steps = Array.isArray(home.process)&&home.process.length?[...home.process].sort((a,b)=>(a.displayOrder||0)-(b.displayOrder||0)):processDefaults;
  const featured=projects.slice(0,3);
  return <>
    <SEO title="Custom Websites, Apps & Digital Products" description="CoffeeCODEHub designs and develops websites, mobile apps, software and digital experiences for growing businesses." path="/" />
    <section className={scoped.hero} aria-labelledby="home-hero-title">
      <HeroBackground poster="/media/hero-background.webp" src={home.hero?.backgroundVideo||'/media/bg-video.mp4'}/>
      <div className={scoped.heroOverlay} aria-hidden="true"/>
      <div className={scoped.heroInner}>
        <div className={scoped.heroIntro}>
          <p className={scoped.heroKicker}>Your ideas. Our engineering.</p>
          <h1 id="home-hero-title" className={scoped.heroTitle}>{home.hero?.title || 'We build digital products that move businesses forward.'}</h1>
          <p className={scoped.heroDescription}>{home.hero?.description || 'From business websites and custom software to mobile apps, e-commerce and UI/UX — CoffeeCODEHub turns business requirements into reliable digital experiences.'}</p>
          <div className={scoped.heroActions}>
            <Link to="/contact" className={scoped.heroPrimary}>{home.hero?.primaryCta||'Start Your Project'} <FiArrowUpRight aria-hidden="true"/></Link>
            <Link to="/projects" className={scoped.heroSecondary}><FiPlay aria-hidden="true"/> {home.hero?.secondaryCta||'Explore Our Work'}</Link>
          </div>
          <ul className={scoped.heroPromises}>
            {['Strategy to launch','Design-led development','Built for your business'].map(item=><li key={item}><FiCheck aria-hidden="true"/>{item}</li>)}
          </ul>
        </div>
        <div className={scoped.productStage}>
          <div className={scoped.engineeringBadge}>
            <FiCode aria-hidden="true"/><div><strong>Clean engineering</strong><span>Built to scale</span></div>
          </div>
          <div className={scoped.productWindow}>
            <div className={scoped.windowBar} aria-hidden="true">
              <span className={scoped.windowDots}><i/><i/><i/></span>
              <span>Made at CoffeeCODEHub</span><FiCode/>
            </div>
            <div className={scoped.productVisual}><img src={heroImage(home.hero?.image || site?.heroImage)} alt="" width="1000" height="750"/></div>
            <div className={scoped.productCopy}>
              <p>Your digital product partner</p>
              <h2>Web. Apps.<br/>Digital experiences.</h2>
              <Link to="/contact">Build your next project <FiArrowUpRight aria-hidden="true"/></Link>
            </div>
            <Link to="/projects" className={scoped.productFooter} aria-label="Explore our digital product work">Product experiences, made thoughtful.<FiArrowUpRight aria-hidden="true"/></Link>
          </div>
          <div className={scoped.designBadge}>
            <FiLayers aria-hidden="true"/><div><strong>Product design</strong><span>Made for people</span></div>
          </div>
        </div>
      </div>
    </section>

    <section className="py-7 bg-white border-b border-[#edf0f7]"><div className="mx-auto max-w-7xl px-5 lg:px-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x divide-[#e7ebf4]">{homeStats.map((s,i)=><div key={i} className="text-center px-4"><strong className="text-3xl font-black text-[#1f35dc]">{s.value}</strong><p className="mt-2 text-sm text-slate-500">{s.label}</p></div>)}</div>
    </div></section>

    <section className="relative py-24 lg:py-32 bg-[#f7f9fe] overflow-hidden"><div className="soft-orb soft-orb-top"/><div className="relative mx-auto max-w-7xl px-5 lg:px-8">
      <SectionHeading eyebrow="WHAT WE DO" title={<>Everything you need to <span className="gradient-text-ink">build what’s next.</span></>} text="From the first sketch to the final deploy, one creative technology partner for the whole journey." link={{href:'/services',label:'Explore all services'}}/>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">{services.slice(0,6).map((s,i)=>{const Icon=iconMap[s.iconIdentifier]||iconMap.code;return <article key={s._id||s.slug||i} className="service-tile cch-service-card group relative"><div className="service-tile-num">0{i+1}</div><div className={`service-icon service-icon-${i%3}`}><Icon/></div><div className="mt-8"><p className="text-[11px] font-bold tracking-[.22em] uppercase text-[#6876a5]">{s.category||'Digital Services'}</p><h3 className="mt-3 text-[1.45rem] font-extrabold tracking-tight text-[#101a38]">{s.title}</h3><p className="mt-3 min-h-16 text-[15px] leading-7 text-[#63718b]">{s.shortDescription}</p></div><div className="mt-5"><ServiceShowcase service={s} compact/></div><div className="mt-7 flex items-center justify-between gap-3"><Link to={`/services/${s.slug||''}`} className="card-text-link">Service details <FiArrowUpRight/></Link><button type="button" aria-label={`Request ${s.title}`} onClick={()=>setSelected(s)} className="service-request-arrow"><FiArrowRight/></button></div></article>})}</div>
    </div></section>

    <section className="py-24 lg:py-32 bg-white"><div className="mx-auto max-w-7xl px-5 lg:px-8">
      <SectionHeading eyebrow="FEATURED PROJECTS" title={<>Selected work. <span className="gradient-text-ink">Built with purpose.</span></>} text="A look at some of the digital solutions and experiences we've worked on." link={{href:'/projects',label:'View all projects'}}/>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">{featured.map((p,i)=><Link key={p._id||p.slug||i} to={projectRoute(p)} className="project-tile group"><div className="relative aspect-[16/11] overflow-hidden rounded-[21px] bg-[#edf0fa]">{(p.coverImage||p.image)&&<img src={mediaUrl(p.coverImage||p.image)} alt={p.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"/>}<span className="project-go"><FiArrowUpRight/></span></div><div className="pt-6 flex gap-4 justify-between items-start"><div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-[#5d5bd9]">{p.category||'Digital solution'}</p><h3 className="mt-2 text-2xl font-black tracking-tight text-[#111b3a]">{p.title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{p.shortDescription||p.desc}</p></div></div><div className="mt-5 flex flex-wrap gap-2">{(p.techStack||[]).slice(0,3).map(t=><span key={t} className="rounded-full bg-[#f0f3fd] px-3 py-1.5 text-xs font-semibold text-[#62708a]">{t}</span>)}</div></Link>)}</div>
    </div></section>

    <section className="process-section relative overflow-hidden py-24 lg:py-32 text-white"><div className="process-grid"/><div className="relative mx-auto max-w-7xl px-5 lg:px-8"><SectionHeading light eyebrow="HOW WE WORK" title={<>Good ideas deserve <span className="gradient-text">great execution.</span></>} text="A clear process, collaborative communication and technology that earns its place."/>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">{steps.slice(0,4).map((step,i)=><div key={step.title||i} className="process-card"><div className="flex justify-between items-center"><span className="process-number">0{i+1}</span><FiArrowUpRight className="text-white/30 text-xl"/></div><h3 className="mt-12 text-2xl font-extrabold">{step.title}</h3><p className="mt-4 text-sm leading-7 text-[#b9c5e1]">{step.description}</p></div>)}</div>
    </div></section>

    <section className="py-20 lg:py-24 bg-white" aria-label="What CoffeeCODEHub can help you build"><div className="mx-auto max-w-7xl px-5 lg:px-8">
      <SectionHeading eyebrow="FROM BUSINESS NEED TO DIGITAL SOLUTION" title={<>The right digital tools for <span className="gradient-text-ink">real-world work.</span></>} text="A clear website is just the start. We help identify the workflows, screens and integrations that make a digital project useful."/>
      <div className="grid gap-5 md:grid-cols-3">
        <article className="rounded-3xl border border-slate-200 bg-slate-50 p-7"><FiGlobe className="text-blue-700 text-3xl"/><h3 className="mt-6 text-xl font-black">Get discovered and understood</h3><p className="mt-4 text-slate-600 leading-7">Clear service pages, helpful content, responsive navigation and accessible contact journeys help customers understand what you offer.</p></article>
        <article className="rounded-3xl border border-slate-200 bg-slate-50 p-7"><FiDatabase className="text-blue-700 text-3xl"/><h3 className="mt-6 text-xl font-black">Make workflows simpler</h3><p className="mt-4 text-slate-600 leading-7">Custom portals, dashboards and integrations can reduce repeated data entry and make important information easier to manage.</p></article>
        <article className="rounded-3xl border border-slate-200 bg-slate-50 p-7"><FiSmartphone className="text-blue-700 text-3xl"/><h3 className="mt-6 text-xl font-black">Build for real users</h3><p className="mt-4 text-slate-600 leading-7">From first-time visitors to returning customers, thoughtful mobile and desktop experiences help people finish their tasks.</p></article>
      </div></div></section>

    <section className="py-24 lg:py-28 bg-[#f7f9fe]"><div className="mx-auto max-w-7xl px-5 lg:px-8"><SectionHeading eyebrow="CLIENT PERSPECTIVE" title={<>Partnerships built on <span className="gradient-text-ink">trust.</span></>} text="Feedback from people who have worked with CoffeeCODEHub." link={{href:'/review',label:'View all reviews'}}/>
      {reviews.length?<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">{reviews.slice(0,3).map((r,i)=><article key={r._id||i} className="review-tile"><div className="flex justify-between items-start"><span className="text-[#7060e9] tracking-[.18em] text-lg">{'★'.repeat(Math.min(5,Math.max(1,r.rating||5)))}</span><span className="text-4xl leading-none font-serif text-[#ccd2fb]">“</span></div><p className="mt-6 text-[15px] leading-8 text-[#364461]">{r.feedbackText}</p>{(r.proofScreenshot||r.proofScreenshots?.[0])&&<button type="button" onClick={()=>setProof(mediaUrl(r.proofScreenshot||r.proofScreenshots[0]))} className="mt-5 text-sm font-bold text-[#4d4ad3]">View project proof ↗</button>}<div className="border-t mt-7 pt-5 border-[#e9edf6]"><p className="font-extrabold text-[#0f1a37]">{r.clientName}</p><p className="mt-1 text-sm text-[#7b88a3]">{r.companyName||'Client'}</p>{r.projectLink&&<a href={r.projectLink} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#4d4ad3]">View project <FiExternalLink/></a>}</div></article>)}</div>:
       <div className="review-empty"><div className="review-icon"><FiZap/></div><div><h3 className="text-xl font-extrabold text-[#102047]">Your experience matters.</h3><p className="mt-2 text-slate-500">Verified client reviews will appear here as they are shared.</p></div><Link to="/review" className="btn-secondary whitespace-nowrap">Share feedback <FiArrowRight/></Link></div>}
    </div></section>

    <section className="py-20 lg:py-24 bg-white"><div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="cta-panel delivery-notes">
      <div className="relative z-10"><Eyebrow light>WHAT YOUR PROJECT SHOULD INCLUDE</Eyebrow><h2 className="mt-6 text-3xl md:text-5xl font-black tracking-tight leading-tight">Clear scope.<br/><span className="gradient-text">A practical handover.</span></h2>
      <div className="delivery-notes-grid">
        <div><span>01</span><h3>Agreed milestones</h3><p>A shared scope, review points and responsibilities before development begins.</p></div>
        <div><span>02</span><h3>Documented ownership</h3><p>Source code, access and operating notes included as agreed for your project.</p></div>
        <div><span>03</span><h3>Support with clear boundaries</h3><p>Maintenance and future improvements discussed separately, without hidden assumptions.</p></div>
      </div></div>
    </div></div></section>

    {selected&&<ServiceRequestModal service={selected} onClose={()=>setSelected(null)}/>}
    {proof&&<div className="fixed inset-0 z-[120] bg-[#07132f]/90 backdrop-blur-lg flex items-center justify-center p-5" onClick={()=>setProof(null)} role="presentation"><div className="relative max-w-5xl max-h-[90vh]" onClick={e=>e.stopPropagation()}><button type="button" onClick={()=>setProof(null)} aria-label="Close proof preview" className="absolute -top-5 -right-4 rounded-full bg-white text-[#13203e] w-11 h-11 flex items-center justify-center shadow-xl"><FiX/></button><img className="max-h-[85vh] max-w-full rounded-2xl object-contain" src={proof} alt="Client project proof"/></div></div>}
  </>;
}
