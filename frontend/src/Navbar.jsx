'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {FiArrowUpRight,FiMenu,FiX} from 'react-icons/fi';
import Link from './components/RouterLink';
import {useSite} from './context/useSite';
import {brandLogo} from './lib/brand';
import scoped from './styles/requested-changes.module.css';

const order=[['Home','/'],['About','/about'],['Services','/services'],['Projects','/projects'],['Blog','/blog'],['Team','/team'],['Reviews','/review'],['Contact','/contact']];
export default function Navbar(){
 const {site}=useSite();
 const barRef=useRef(null);
 useEffect(()=>{const bar=barRef.current;if(!bar)return;const update=()=>{document.documentElement.style.setProperty('--site-header-height',`${Math.ceil(bar.getBoundingClientRect().height)+1}px`);};update();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(update):null;observer?.observe(bar);window.addEventListener('resize',update);return()=>{observer?.disconnect();window.removeEventListener('resize',update);};},[]);
 const pathname=usePathname();
 const [open,setOpen]=useState(false);
 useEffect(()=>{setOpen(false)},[pathname]);
 const stored=Array.isArray(site.navigation)?site.navigation:[];
 const keyed=new Map(stored.filter(i=>i?.path).map(i=>[i.path,i]));
 const logoUrl=brandLogo(site.logo);
 const links=order.map(([label,path])=>({label,path,...(keyed.get(path)||{})})).filter(i=>i.isActive!==false&&i.path!=='/application'&&!String(i.path||'').startsWith('/application/')&&String(i.label||'').toLowerCase()!=='portal');
 return <header className={`site-header fixed top-0 inset-x-0 z-50 ${pathname==='/'?scoped.homeHeader:''}`}><div className={`${scoped.navContainer} mx-auto max-w-[1380px] px-5 lg:px-8`}><div ref={barRef} className={`${scoped.navRow} h-[82px] flex items-center gap-6`}>
    <Link to="/" onClick={()=>setOpen(false)} aria-label="CoffeeCODEHub — Home" className="brand-lockup relative flex shrink-0 items-center"><img src={logoUrl} alt="CoffeeCODEHub" className="h-auto w-[190px] sm:w-[220px]" width="760" height="144"/></Link>
    <nav className="hidden xl:flex items-center ml-auto gap-1.5" aria-label="Primary navigation">{links.map(link=><Link key={link.path} to={link.path} aria-current={pathname===link.path?'page':undefined} className={`nav-link ${pathname===link.path||link.path!=='/'&&pathname?.startsWith(link.path+'/')?'nav-link-active':''}`}>{link.label}</Link>)}</nav>
    <Link to="/contact" className="nav-cta hidden md:inline-flex shrink-0 ml-auto xl:ml-2">Start a project <FiArrowUpRight/></Link>
    <button type="button" aria-label={open?'Close menu':'Open menu'} aria-controls="site-mobile-menu" aria-expanded={open} className="mobile-menu-button xl:hidden ml-auto md:ml-0" onClick={()=>setOpen(v=>!v)}>{open?<FiX/>:<FiMenu/>}</button>
 </div></div>
 {open&&<div id="site-mobile-menu" className="xl:hidden mobile-menu bg-white border-t border-[#e9edf6]"><nav aria-label="Mobile navigation" className="mx-auto max-w-[1380px] px-5 py-5 grid grid-cols-2 sm:grid-cols-4 gap-2">{links.map(link=><Link key={link.path} to={link.path} onClick={()=>setOpen(false)} className={`rounded-xl px-4 py-3 text-sm font-bold ${pathname===link.path?'text-[#4c4cdb] bg-[#f0f0ff]':'text-[#34405d] hover:bg-[#f7f8fc]'}`}>{link.label}</Link>)}<Link onClick={()=>setOpen(false)} to="/contact" className="col-span-2 sm:col-span-4 rounded-xl bg-[#1935d9] p-3 font-bold text-center text-white">Let’s talk <FiArrowUpRight className="inline"/></Link></nav></div>}
 </header>;
}
