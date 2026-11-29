'use client';
import { useEffect, useState } from 'react';
import { FiArrowUpRight, FiUserPlus, FiSearch, FiFilter } from 'react-icons/fi';
import Link from './components/RouterLink';
import PageBanner from './components/PageBanner';
import SEO from './components/SEO';
import SocialLinks from './components/SocialLinks';
import TeamJoinRequestModal from './components/TeamJoinRequestModal';
import { api } from './lib/api';
import { mediaUrl } from './lib/media';
import { sortTeamMembers, getTeamRolePriority } from './lib/teamSort';
import {useSite} from './context/useSite';

export default function Team({initialTeam=null}) {
  const {site}=useSite();
  const certificatePortalEnabled=site.featureFlags?.certificatePortalEnabled===true;
  const [team, setTeam] = useState(()=>sortTeamMembers(initialTeam || []));
  const [loading, setLoading] = useState(initialTeam===null);
  const [loadError, setLoadError] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  useEffect(()=>{if(initialTeam!==null)setTeam(sortTeamMembers(initialTeam));},[initialTeam]);
  
  const [roleSearch, setRoleSearch] = useState('');

  useEffect(() => {
    if(initialTeam!==null)return;
    let active = true;
    setLoading(true);
    api('/team?active=true')
      .then((r) => { if (active) { setTeam(sortTeamMembers(r.data || [])); setLoadError(''); } })
      .catch((e) => { if (active) setLoadError(e.message || 'Unable to load team profiles.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [initialTeam]);

  const roleOptions = [...new Set(team.map(m => String(m.designation || 'Team member').trim()).filter(Boolean))]
    .sort((a, b) => getTeamRolePriority({ designation: a }) - getTeamRolePriority({ designation: b }) || a.localeCompare(b));
  const normalizedSearch = roleSearch.trim().toLowerCase();
  const visibleTeam = team.filter(m => {
    const designation = String(m.designation || 'Team member').trim();
    const searchableText = `${m.name || ''} ${designation} ${m.bio || ''}`.toLowerCase();
    return (roleFilter === 'all' || designation === roleFilter) && (!normalizedSearch || searchableText.includes(normalizedSearch));
  });
  const grouped = [
    { title: 'CEO', subtitle: 'Leadership & direction', members: visibleTeam.filter(m => getTeamRolePriority(m) === 1), featured: false },
    { title: 'Management', subtitle: 'Planning, coordination & operations', members: visibleTeam.filter(m => getTeamRolePriority(m) === 2) },
    { title: 'Developers', subtitle: 'Engineering & delivery', members: visibleTeam.filter(m => getTeamRolePriority(m) === 3) },
    { title: 'Other Team Members', subtitle: 'Creative, support & specialist roles', members: visibleTeam.filter(m => getTeamRolePriority(m) === 4) },
  ].filter(group => group.members.length);
  const renderMember = (m, i) => <article key={m._id || `${m.name}-${i}`} className="team-member-card group">
    <div className="team-member-photo"><span className="team-member-initial" aria-hidden="true">{m.name?.[0]||'?'}</span>{m.avatarUrl&&<img src={mediaUrl(m.avatarUrl)} alt={m.name} decoding="async" loading="lazy" onError={e=>{e.currentTarget.style.visibility='hidden';}}/>}</div>
    <div className="team-member-body"><p className="text-[11px] font-bold uppercase tracking-[.12em] text-blue-700">{m.designation||'Team member'}</p><h3 className="mt-2 text-lg font-bold text-slate-950">{m.name}</h3>{m.bio&&<p className="team-member-bio mt-3 text-sm leading-6 text-slate-600">{m.bio}</p>}<SocialLinks socialLinks={m.socialLinks} className="mt-4" itemClassName="w-8 h-8 rounded-lg"/></div>
  </article>;
  return <>
    <SEO title="The Team Behind CoffeeCODEHub" description="Meet the people who create and build digital experiences at CoffeeCODEHub." path="/team" />
    <main className="pt-[82px] min-h-screen bg-[#f7f9fe]">
      <PageBanner label="THE PEOPLE" title={<>Good work is <span className="gradient-text">a team effort.</span></>} description="A blend of developers, creative thinkers and problem solvers, united by a love of making useful things." />
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-20 lg:py-24">
        <div className="mb-10 flex flex-wrap gap-4 items-end justify-between"><div><p className="eyebrow"><span className="eyebrow-dot" /> MEET THE TEAM</p><h2 className="section-heading mt-5">People behind the pixels.</h2></div><div className="flex flex-wrap gap-3">{certificatePortalEnabled&&<Link to="/application" className="btn-secondary">Apply for certificate / My application</Link>}<button type="button" onClick={() => setJoinOpen(true)} className="btn-primary"><FiUserPlus /> Join our team</button></div></div>
        {!loading && !loadError && team.length > 0 && <div className="mb-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[minmax(240px,.8fr)_minmax(0,1.2fr)] sm:p-5">
          <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-slate-700">
            <span className="flex items-center gap-2"><FiSearch className="text-blue-600"/> Search team</span>
            <input value={roleSearch} onChange={e => setRoleSearch(e.target.value)} type="search" placeholder="Search by name or role..." className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-normal text-slate-800 placeholder:text-slate-400" />
          </label>
          <div className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-slate-700">
            <span className="flex items-center gap-2"><FiFilter className="text-blue-600"/> Filter by role</span>
            <div className="flex flex-wrap gap-2" aria-label="Filter team by role">{['all',...roleOptions].map(role=><button key={role} type="button" aria-pressed={roleFilter===role} onClick={()=>setRoleFilter(role)} className={`rounded-full border px-4 py-2.5 text-xs font-bold ${roleFilter===role?'bg-[#1d4ed8] text-white border-[#1d4ed8]':'bg-white border-[#dfe5f1] text-[#5e6d87] hover:border-blue-300'}`}>{role==='all'?'All':role}</button>)}</div>
          </div>
        </div>}
        {loading ? <div aria-live="polite" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"/><div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"/><div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"/></div> : loadError ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">We couldn’t load the team profiles. Please refresh the page or try again in a moment. <span className="block mt-2 text-xs">{loadError}</span></div> : visibleTeam.length ? <div className="space-y-12">{grouped.map(group => <section key={group.title} aria-labelledby={`team-${group.title.replaceAll(' ','-')}`}><div className="mb-5 border-b border-slate-200 pb-4"><h3 id={`team-${group.title.replaceAll(' ','-')}`} className="text-2xl font-bold tracking-tight text-slate-950">{group.title}</h3><p className="mt-1 text-sm text-slate-500">{group.subtitle}</p></div><div className="team-member-grid">{group.members.map((m,i)=>renderMember(m,i,group.featured))}</div></section>)}</div> : team.length ? <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm"><h3 className="text-lg font-bold text-slate-900">No matching team members</h3><p className="mt-2 text-sm text-slate-500">Try another name or role, or clear your filters.</p><button type="button" onClick={() => { setRoleSearch(''); setRoleFilter('all'); }} className="btn-secondary mt-5">Clear filters</button></div> : <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center text-slate-500 bg-white">Team profiles will appear here when published.</div>}
        <div className="mt-14 grid lg:grid-cols-2 gap-5 rounded-3xl bg-white border border-[#e9edf6] p-8">
          <div><h3 className="text-2xl font-black">Want to work with us?</h3><p className="mt-2 text-slate-600">Complete your profile and submit your application. If assessments are enabled, your private application portal will open the quiz there—not inside the joining form.</p></div>
          <div className="flex flex-wrap gap-3 lg:justify-end items-start"><button type="button" onClick={() => setJoinOpen(true)} className="btn-primary">Apply to join <FiArrowUpRight /></button><Link to="/contact" className="btn-secondary">Business inquiry <FiArrowUpRight /></Link></div>
        </div>
      </div>
    </main>
    {joinOpen ? <TeamJoinRequestModal onClose={() => setJoinOpen(false)} /> : null}
  </>;
}
