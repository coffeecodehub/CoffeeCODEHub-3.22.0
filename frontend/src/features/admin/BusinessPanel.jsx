'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiActivity, FiArrowRight, FiArrowUpRight, FiAward, FiBriefcase, FiCheckCircle,
  FiClock, FiFileText, FiLayers, FiRefreshCw, FiTrendingUp, FiUsers,
  FiUserPlus, FiZap
} from 'react-icons/fi';
import { api } from '../../lib/api';

const nice = (value) => Number.isFinite(value) ? Number(value).toLocaleString('en-US') : '—';
function Stat({ label, value, hint, Icon }) {
  return <div className="admin-stat-card"><div className="admin-stat-head"><span className="admin-stat-label">{label}</span><span className="admin-stat-icon"><Icon size={19}/></span></div><p className="admin-stat-value">{nice(value)}</p><p className="admin-stat-hint">{hint}</p></div>;
}
function Status({children}) {
  const text = String(children || 'new').toLowerCase();
  const cls = ['approved','joined','completed','published','sent'].includes(text) ? 'good' : ['new','under-review','pending','test-assigned'].includes(text) ? 'warn' : '';
  return <span className={`admin-status-pill ${cls}`}>{String(children || 'New').replace(/-/g,' ')}</span>;
}
function DateText({value}) {return <span>{value?new Date(value).toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'}):'—'}</span>;}

export default function BusinessPanel({ overview = false, onNavigate = () => {} }) {
  const [data,setData] = useState(null);
  const [applications,setApplications] = useState([]);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const load = useCallback(async()=>{
    setLoading(true);setError('');
    try {
      const [dash,apps] = await Promise.all([api('/dashboard'),api('/applications/admin')]);
      setData(dash.data || {});
      setApplications(Array.isArray(apps.data)?apps.data:[]);
    } catch(e){setError(e.message || 'Unable to load dashboard');}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{load();},[load]);
  const pipeline = useMemo(()=>{
    const pending=applications.filter(x=>['new','under-review'].includes(x.status)).length;
    const assessed=applications.filter(x=>['test-assigned','shortlisted'].includes(x.status)).length;
    const approved=applications.filter(x=>['approved','joined'].includes(x.status)).length;
    const rejected=applications.filter(x=>x.status==='rejected').length;
    const count=pending+assessed+approved+rejected;
    return [{label:'New & review',count:pending,width:count?100*pending/count:0,color:'#6d66ed'},
      {label:'Assessment',count:assessed,width:count?100*assessed/count:0,color:'#60a9f5'},
      {label:'Approved / joined',count:approved,width:count?100*approved/count:0,color:'#36c69c'},
      {label:'Rejected',count:rejected,width:count?100*rejected/count:0,color:'#e5a16e'}];
  },[applications]);
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="!text-[25px]">{overview?'Company overview':'Business intelligence'}</h1><p className="text-xs text-[#8793a8] mt-2">{overview?'A clear snapshot of what needs your attention today.':'Live records from the CRM, team and recruitment database.'}</p></div><button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 bg-white border border-[#e3e8f0] rounded-[10px] px-4 py-[10px] font-semibold text-xs text-[#65748e] disabled:opacity-50"><FiRefreshCw className={loading?'animate-spin':''}/> Refresh data</button></div>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error} <button onClick={load} className="underline font-semibold ml-2">Try again</button></div>}
    <div className="admin-stat-grid">
      <Stat label="Client inquiries" value={data?.leads} hint="Leads submitted through the website" Icon={FiTrendingUp}/>
      <Stat label="Hiring requests" value={data?.applications} hint={`${nice(data?.pendingApplications)} waiting for review`} Icon={FiUserPlus}/>
      <Stat label="Assessments" value={data?.testAssigned} hint="Tests assigned, submitted or reviewed" Icon={FiFileText}/>
      <Stat label="Certificates" value={data?.issuedCertificates} hint="Issued appreciation certificates" Icon={FiAward}/>
    </div>
    <div className="grid xl:grid-cols-[1.45fr_.85fr] gap-[18px]">
      <section className="admin-panel">
        <div className="admin-panel-head"><div><h2 className="admin-panel-title">Latest business inquiries</h2><p className="admin-panel-caption">Most recent contacts from your website</p></div><button type="button" onClick={()=>onNavigate('Leads')} className="admin-panel-link">All leads <FiArrowUpRight/></button></div>
        <div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>CLIENT</th><th>REQUEST</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{(data?.recentLeads||[]).map(l=><tr key={l._id}><td><strong>{l.clientName}</strong><p className="sub">{l.email}</p></td><td>{l.selectedService||'General inquiry'}</td><td><DateText value={l.createdAt}/></td><td><Status>{l.status}</Status></td></tr>)}{!data?.recentLeads?.length && <tr><td colSpan={4} className="text-center !py-12 text-[#9da7b9]">{loading?'Loading live records…':'No client inquiries yet'}</td></tr>}</tbody></table></div>
      </section>
      <section className="admin-panel"><div className="admin-panel-head"><div><h2 className="admin-panel-title">Hiring pipeline</h2><p className="admin-panel-caption">Applicant status distribution</p></div><button type="button" onClick={()=>onNavigate('Hiring')} className="admin-panel-link">Manage <FiArrowUpRight/></button></div><div className="admin-panel-body"><div className="flex items-end justify-between"><div><strong className="text-[32px] tracking-[-.07em] text-[#172546]">{nice(data?.applications)}</strong><p className="text-[11px] text-[#98a3b7] mt-0.5">Total applications received</p></div><FiActivity className="text-[#8f90df] text-2xl"/></div><div className="mt-7 h-[12px] bg-[#f1f3f8] rounded-full flex overflow-hidden">{pipeline.map(x=>x.count>0 && <div key={x.label} style={{width:`${x.width}%`,background:x.color}}/>)}</div><div className="mt-6 space-y-4">{pipeline.map(x=><div key={x.label} className="flex items-center justify-between text-[11px]"><span className="inline-flex items-center gap-3 text-[#68758e]"><i style={{background:x.color}} className="w-2 h-2 inline-block rounded-full"/>{x.label}</span><b className="text-[#263754]">{nice(x.count)}</b></div>)}</div></div></section>
    </div>
    <div className="grid xl:grid-cols-[1.45fr_.85fr] gap-[18px]">
      <section className="admin-panel"><div className="admin-panel-head"><div><h2 className="admin-panel-title">Recent team applications</h2><p className="admin-panel-caption">Incoming talent requests and next actions</p></div><button type="button" onClick={()=>onNavigate('Hiring')} className="admin-panel-link">Review candidates <FiArrowUpRight/></button></div><div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>APPLICANT</th><th>POSITION</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{(data?.recentApplications||[]).map(x=><tr key={x._id}><td><strong>{x.fullName}</strong><p className="sub">{x.email}</p></td><td>{x.desiredRole||'General application'}</td><td><DateText value={x.createdAt}/></td><td><Status>{x.status}</Status></td></tr>)}{!data?.recentApplications?.length && <tr><td colSpan={4} className="text-center !py-12 text-[#9da7b9]">{loading?'Loading applicants…':'No applications yet'}</td></tr>}</tbody></table></div></section>
      <div className="space-y-[18px]"><div className="admin-gradient-panel"><span className="text-[#9eafff] text-[10px] font-bold tracking-[.2em]">TEAM DEVELOPMENT</span><h3 className="mt-3">Build your next team.</h3><p>Review candidates, assign assessments and manage appreciation certificates in one workflow.</p><button type="button" onClick={()=>onNavigate('Hiring')} className="admin-gradient-btn">Open recruitment <FiArrowRight/></button></div>
      <section className="admin-panel"><div className="admin-panel-head"><div><h2 className="admin-panel-title">Website & content</h2><p className="admin-panel-caption">Live published records</p></div></div><div className="admin-panel-body grid grid-cols-3 gap-3">{[[data?.projects,'Projects',FiBriefcase,'Projects'],[data?.services,'Services',FiLayers,'Services'],[data?.team,'Team',FiUsers,'Team']].map(([num,label,Icon,target])=><button key={label} type="button" onClick={()=>onNavigate(target)} className="text-center bg-[#f7f8fc] hover:bg-[#f0efff] rounded-xl p-3"><Icon className="mx-auto text-[#7772df]"/><strong className="block mt-2 text-lg text-[#25344e]">{nice(num)}</strong><span className="block mt-1 text-[10px] text-[#8996ac]">{label}</span></button>)}</div></section></div>
    </div>
    {!overview && <section className="admin-panel"><div className="admin-panel-head"><div><h2 className="admin-panel-title">More from your operation</h2><p className="admin-panel-caption">Additional published content and team indicators</p></div></div><div className="grid sm:grid-cols-3 gap-3 p-4"><Stat label="Published articles" value={data?.blogs} hint="Articles visible to visitors" Icon={FiFileText}/><Stat label="Client reviews" value={data?.reviews} hint="Reviews available for moderation" Icon={FiCheckCircle}/><Stat label="Active team" value={data?.team} hint="Published team members" Icon={FiUsers}/></div></section>}
  </div>;
}
