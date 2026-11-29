'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from '../../components/RouterLink';
import BackButton from '../../components/BackButton';
import { api } from '../../lib/api';
import {brandLogo,BRAND_LOGO} from '../../lib/brand';
import {
  FiActivity, FiArrowUpRight, FiBell, FiBookOpen, FiBriefcase,
  FiChevronDown, FiCommand, FiFileText, FiGrid, FiHome, FiLayers,
  FiLogOut, FiMenu, FiMessageSquare, FiSearch, FiSettings, FiUsers,
  FiUserPlus, FiX, FiAward, FiCreditCard
} from 'react-icons/fi';

const SECTIONS = [
  {label: 'OVERVIEW', items: [{name:'Dashboard', Icon:FiGrid}, {name:'Business', Icon:FiActivity}]},
  {label: 'SALES & DELIVERY', items: [{name:'Support', Icon:FiMessageSquare}, {name:'Leads', Icon:FiMessageSquare}, {name:'AI Sales', Icon:FiActivity}, {name:'Projects', Icon:FiBriefcase}, {name:'Services', Icon:FiLayers}]},
  {label: 'PEOPLE', items: [{name:'Team', Icon:FiUsers}, {name:'Hiring', Icon:FiUserPlus}, {name:'Quizzes', Icon:FiFileText}]},
  {label: 'DOCUMENTS', items: [{name:'Certificates', Icon:FiAward}, {name:'Employee Cards', Icon:FiCreditCard}]},
  {label: 'WEBSITE', items: [{name:'Homepage', Icon:FiHome}, {name:'About & Media', Icon:FiBookOpen}, {name:'AI Knowledge', Icon:FiMessageSquare}, {name:'Blogs', Icon:FiBookOpen}, {name:'Reviews', Icon:FiFileText}]},
  {label: 'ACCOUNT', items: [{name:'Settings', Icon:FiSettings}]},
];
const subtitles = {
  Dashboard:'Your operations, at a glance',
  Business:'Company performance and pipeline',
  Homepage:'Manage your public first impression',
  Services:'Service catalog and offerings',
  Projects:'Work and portfolio management',
  Reviews:'Moderation and client feedback',
  Leads:'Inquiries and sales opportunities',
  'AI Sales':'Controlled outreach, client replies, meetings and website AI',
  Support:'Live website conversations, human handoff and notifications',
  Team:'Your published people directory',
  Hiring:'Applications, assessments and review',
  Quizzes:'Editable instant joining assessments',
  'About & Media':'Company story, process, FAQs and video showcase',
  'AI Knowledge':'Verified website answers for the CoffeeCODEHub assistant',
  Certificates:'Certificate templates, issuance and email delivery',
  'Employee Cards':'Editable employee identities and print-ready cards',
  Blogs:'Articles and content publishing',
  Settings:'Brand identity and configuration'
};
export default function AdminWorkspace({admin, tab, setTab, onLogout, children}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(null);
  const [online, setOnline] = useState(null);
  const [logo,setLogo]=useState(BRAND_LOGO);
  const [uploadNotice,setUploadNotice]=useState('');
  function guardPendingUploads(event){if(event.target.querySelector?.('[data-uploading="true"]')){event.preventDefault();event.stopPropagation();setUploadNotice('Finish or cancel the current image crop / upload before saving this section.');}else setUploadNotice('');}
  useEffect(()=>{let active=true;api('/settings').then(r=>{if(active)setLogo(brandLogo(r.data?.logo));}).catch(()=>{});return()=>{active=false;};},[tab]);
  const displayName = admin?.name || admin?.email?.split('@')[0] || 'Administrator';
  const initials = displayName.trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('') || 'AD';
  const found = useMemo(() => SECTIONS.flatMap(s=>s.items).filter(x=>x.name.toLowerCase().includes(search.toLowerCase())), [search]);
  const navigate = (name) => { setTab(name); setMobileOpen(false); setSearchOpen(false); setSearch(''); };
  useEffect(() => {
    let live = true;
    api('/dashboard').then((r)=> { if (live) { setPending(r.data?.pendingApplications || 0); setOnline(true); } }).catch(()=>{ if(live) setOnline(false); });
    return () => { live=false; };
  }, [tab]);
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(x=>!x); }
      if (event.key === 'Escape') { setMobileOpen(false); setSearchOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return ()=>window.removeEventListener('keydown', onKey);
  }, []);
  const nav = <>
    <div className="admin-brand">
      <div className="rounded-xl bg-white px-3 py-2"><img src={logo} alt="CoffeeCODEHub" className="w-[175px] h-auto"/></div>
      <button className="admin-icon-btn admin-sidebar-close" type="button" onClick={()=>setMobileOpen(false)} aria-label="Close navigation"><FiX/></button>
    </div>
    <div className="admin-sidebar-identity"><span className="admin-sidebar-glow"/><span className="admin-identity-label">WORKSPACE</span><b>CoffeeCODEHub</b><span className="admin-identity-status"><span style={{background:online===false?"#ef9a8f":online===null?"#dfb35b":"#35d6a0"}}/> {online===true?"API connected":online===false?"API unavailable":"Checking API connection"}</span></div>
    <nav className="admin-nav" aria-label="Admin navigation">
      {SECTIONS.map(section=><div key={section.label} className="admin-nav-section"><p className="admin-nav-label">{section.label}</p>{section.items.map(({name,Icon})=><button key={name} type="button" onClick={()=>navigate(name)} className={`admin-nav-link ${name===tab?'active':''}`} aria-current={name===tab?'page':undefined}><Icon size={17}/><span>{name==='Hiring'?'Recruitment':name}</span>{name==='Hiring' && pending>0 && <span className="admin-count">{pending}</span>}{name===tab && <span className="admin-active-rail"/>}</button>)}</div>)}
    </nav>
    <div className="admin-sidebar-footer"><Link to="/" className="admin-website-link">View live website <FiArrowUpRight size={15}/></Link><div className="admin-profile"><span className="admin-profile-avatar">{initials}</span><div className="admin-profile-copy"><strong>{displayName}</strong><small>{admin?.role||'Administrator'}</small></div><button type="button" onClick={onLogout} className="admin-logout" title="Sign out" aria-label="Sign out"><FiLogOut/></button></div></div>
  </>;
  return <div className="admin-workspace">
    {mobileOpen && <button type="button" className="admin-overlay" onClick={()=>setMobileOpen(false)} aria-label="Close menu" />}
    <aside className={`admin-sidebar ${mobileOpen?'is-open':''}`}>{nav}</aside>
    <div className="admin-main-area">
      <header className="admin-topbar">
        <div className="admin-topbar-left"><button type="button" className="admin-icon-btn admin-mobile-menu" onClick={()=>setMobileOpen(true)} aria-label="Open navigation"><FiMenu size={22}/></button><div className="admin-breadcrumb"><span>Workspace</span><span className="admin-breadcrumb-separator">/</span><strong>{tab==='Hiring'?'Recruitment':tab}</strong></div></div>
        <div className="admin-topbar-right"><button type="button" onClick={()=>setSearchOpen(true)} className="admin-search-trigger"><FiSearch/><span>Find a section...</span><kbd>Ctrl K</kbd></button><button type="button" onClick={()=>navigate('Hiring')} className="admin-icon-btn admin-notification" aria-label="Open recruitment notifications" title="Recruitment notifications"><FiBell size={19}/>{pending>0&&<i/>}</button><div className="admin-top-avatar" title={displayName}>{initials}</div></div>
      </header>
      <div className="admin-content-wrap">
        <div className="admin-page-banner"><div><p className="admin-page-eyebrow">COMPANY CONTROL CENTER</p><h2>{tab==='Hiring'?'Recruitment':tab}</h2><p>{subtitles[tab]||'Manage your workspace'}</p></div><div className="admin-banner-actions">{tab!=='Dashboard'?<button type="button" onClick={()=>navigate('Dashboard')} className="admin-quick-link">← Back</button>:<BackButton fallback="/"/>}<span className="admin-live"><i/> Live workspace</span><Link to="/" className="admin-quick-link">Website <FiArrowUpRight/></Link></div></div>
        {uploadNotice&&<div role="alert" className="mb-4 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900 flex justify-between gap-3">{uploadNotice}<button type="button" aria-label="Dismiss upload notice" onClick={()=>setUploadNotice('')}><FiX/></button></div>}<div className="admin-content" onSubmitCapture={guardPendingUploads}>{children}</div>
        <footer className="admin-bottom">coffeeCODEhub Business Workspace <span>·</span> Secured admin operations</footer>
      </div>
    </div>
    {searchOpen && <div className="admin-command-overlay" onClick={()=>setSearchOpen(false)}><div className="admin-command" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Search admin sections"><div className="admin-command-field"><FiSearch/><input autoFocus value={search} placeholder="Search dashboard sections..." onChange={e=>setSearch(e.target.value)}/><button type="button" onClick={()=>setSearchOpen(false)}><FiX/></button></div><div className="admin-command-list"><p>JUMP TO</p>{found.length?found.map(x=><button key={x.name} type="button" onClick={()=>navigate(x.name)}>{x.name}<span><FiChevronDown/></span></button>):<span className="admin-no-results">No sections found</span>}</div><div className="admin-command-help"><FiCommand/> Choose a section · ESC to close</div></div></div>}
  </div>;
}
