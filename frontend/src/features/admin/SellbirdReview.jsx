'use client';
import {useEffect,useRef,useState} from 'react';
import {FiRefreshCw,FiShield,FiPauseCircle,FiSearch,FiX,FiInfo} from 'react-icons/fi';
import {api} from '../../lib/api';
import {SALES_TABS,rowsFrom,describeRow,jsonText} from '../../lib/sales-view.mjs';
const button='rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold disabled:opacity-50';
const card='rounded-2xl border border-slate-200 bg-white p-5';
function JsonPanel({value}) {
  return <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-700">{jsonText(value)}</pre>;
}
export default function SellbirdReview(){
  const [config,setConfig]=useState(null),[tab,setTab]=useState('today'),[data,setData]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [connected,setConnected]=useState(null),[readAt,setReadAt]=useState(''),[filter,setFilter]=useState('');
  const [selected,setSelected]=useState(null),[details,setDetails]=useState(null),[detailBusy,setDetailBusy]=useState(false),[detailError,setDetailError]=useState('');
  const [pauseOpen,setPauseOpen]=useState(false),[pausing,setPausing]=useState(false);
  const requestSeq=useRef(0),detailSeq=useRef(0),mounted=useRef(false);
  async function load(resource=tab){
    const seq=++requestSeq.current;
    setBusy(true);setError('');setData(null);setSelected(null);setDetails(null);setDetailError('');++detailSeq.current;setDetailBusy(false);
    try {
      const status=await api('/sales/status',{cache:'no-store'});
      if(!mounted.current||seq!==requestSeq.current)return;
      setConfig(status.data);
      if(!status.data?.ready){setConnected(null);setReadAt('');return;}
      const response=await api(`/sales/read/${resource}`,{cache:'no-store'});
      if(!mounted.current||seq!==requestSeq.current)return;
      setData(response.data);setConnected(true);setReadAt(response.readAt||'');
    }catch(e){if(mounted.current&&seq===requestSeq.current){setError(e.message);setConnected(false);setReadAt('');}}
    finally{if(mounted.current&&seq===requestSeq.current)setBusy(false);}
  }
  useEffect(()=>{mounted.current=true;load('today');return()=>{mounted.current=false;++requestSeq.current;++detailSeq.current;};},[]);
  function switchTab(key){setTab(key);setFilter('');setNotice('');load(key);}
  function tabKeyDown(event,key){
    const i=SALES_TABS.findIndex(t=>t.key===key);let next=i;
    if(event.key==='ArrowRight')next=(i+1)%SALES_TABS.length;
    else if(event.key==='ArrowLeft')next=(i+SALES_TABS.length-1)%SALES_TABS.length;
    else if(event.key==='Home')next=0;
    else if(event.key==='End')next=SALES_TABS.length-1;
    else return;
    event.preventDefault();const target=SALES_TABS[next].key;switchTab(target);document.getElementById(`sales-tab-${target}`)?.focus();
  }
  async function companyDetails(row,view){
    const id=describeRow(row).companyId||(tab==='companies'?describeRow(row).id:'');
    if(!id)return;
    const seq=++detailSeq.current;setDetailBusy(true);setDetailError('');setDetails(null);
    try{const response=await api(`/sales/companies/${encodeURIComponent(id)}/${view}`,{cache:'no-store'});if(mounted.current&&seq===detailSeq.current)setDetails({view,data:response.data});}
    catch(e){if(mounted.current&&seq===detailSeq.current)setDetailError(e.message);}
    finally{if(mounted.current&&seq===detailSeq.current)setDetailBusy(false);}
  }
  async function pause(){
    setPausing(true);setError('');setNotice('');
    try{await api('/sales/pause',{method:'POST',body:JSON.stringify({confirm:true})});
      if(!mounted.current)return;setPauseOpen(false);setNotice('Sellbird acknowledged the pause request. Already sent messages cannot be recalled; review the sender state below.');setTab('sending');await load('sending');
    }catch(e){if(mounted.current)setError(e.message);}finally{if(mounted.current)setPausing(false);}
  }
  const parsed=rowsFrom(data,tab);
  const rows=parsed.rows.map((row,index)=>({row,index,summary:describeRow(row,index)})).filter(({summary})=>Object.values(summary).join(' ').toLowerCase().includes(filter.toLowerCase()));
  const listTab=['companies','prospects','outbox','conversations'].includes(tab);
  const selectedSummary=selected?describeRow(selected):null;
  const selectedCompany=selectedSummary?.companyId||(tab==='companies'?selectedSummary?.id:'');
  return <div className="space-y-5">
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-widest text-blue-700">OPTIONAL SELLBIRD CONNECTOR</p><h3 className="mt-2 text-2xl font-black">Sales research & draft review</h3><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Review a separately installed Sellbird runtime from your existing admin. This connector does not discover, train, approve, send or resume anything.</p></div><span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">Review + emergency pause only</span></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">{[
        ['Connector',config===null?(busy?'Checking configuration':'Not available'):config.enabled?'Enabled':'Disabled'],
        ['Upstream connection',connected===true?'Read succeeded':connected===false?'Read failed':'Not verified'],
        ['Sending from this panel','Not available']
      ].map(([label,value])=><div className="rounded-xl bg-slate-50 p-4" key={label}><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>)}</div>
      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-amber-900"><FiShield className="mt-1 shrink-0"/><span>Sellbird is an independent process. This panel does not guarantee it is paused. Check “Sender state”; do not enable native autopilot during this review phase.</span></p>
      <div className="mt-4 flex flex-wrap gap-3"><button type="button" disabled={busy||pausing} onClick={()=>load()} className={button}><FiRefreshCw className="mr-2 inline"/>{busy?'Checking…':'Refresh connection & view'}</button><button type="button" disabled={!config?.ready||pausing} onClick={()=>setPauseOpen(true)} className={`${button} text-red-700`}><FiPauseCircle className="mr-2 inline"/>Pause Sellbird sending</button></div>
      {readAt&&<p className="mt-3 text-xs text-slate-500">Last successful read: {new Date(readAt).toLocaleString()}. No background polling.</p>}
    </section>
    {error&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {notice&&<p role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{notice}</p>}
    {config&&!config.ready&&<section className={card}><h4 className="font-black">Setup needed — no demo leads</h4><p className="mt-2 text-sm text-slate-600">{config.message}</p><div className="mt-4 space-y-3 text-sm leading-6 text-slate-700"><p>Run Sellbird separately on the same machine as the CoffeeCODEHub backend, keep sending paused, and configure its restricted <code>agent-token</code> server-side.</p><p>Use <code>docs/AI-SALES-PHASE1.md</code> and <code>integrations/sellbird/connector.env.example</code> included in this project. Never put the Sellbird token in a browser field, public environment variable, chat message or screenshot.</p><p>Nothing is installed or started automatically by this page. No existing website leads or support chats are moved.</p></div></section>}
    <section className={card}>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="AI Sales views">{SALES_TABS.map(t=><button id={`sales-tab-${t.key}`} role="tab" tabIndex={tab===t.key?0:-1} onKeyDown={e=>tabKeyDown(e,t.key)} aria-selected={tab===t.key} aria-controls="sales-panel" type="button" key={t.key} disabled={pausing} onClick={()=>switchTab(t.key)} className={`${button} ${tab===t.key?'border-blue-700 bg-blue-50 text-blue-800':''}`}>{t.label}</button>)}</div>
      <div id="sales-panel" role="tabpanel" aria-labelledby={`sales-tab-${tab}`} aria-busy={busy} className="mt-5">
        {tab==='outbox'&&<p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm leading-6 text-blue-900"><FiInfo className="mr-2 inline"/>Drafts are for review only. No approval or sending action is wired here; no draft is promoted automatically.</p>}
        {busy?<p role="status" className="py-8 text-sm text-slate-500">Reading the selected view…</p>:data===null?<p className="py-8 text-sm text-slate-500">This view is available. No upstream data is loaded because Sellbird is disconnected or this read has not succeeded. Use native Research for CoffeeCODEHub-managed prospects.</p>:parsed.recognized?<>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">{parsed.loaded} records in the upstream response. This is not a verified full-database total.{parsed.limited?' Display capped at 200 records.':''}</p><label className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"><FiSearch/><input aria-label="Filter loaded records" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Filter loaded records" className="min-w-0 outline-none"/></label></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b text-xs uppercase tracking-wider text-slate-500"><th scope="col" className="p-3">Business / record</th><th scope="col" className="p-3">Contact</th><th scope="col" className="p-3">Upstream status</th><th scope="col" className="p-3">Review</th></tr></thead><tbody>{rows.map(({row,index,summary})=><tr key={`${summary.id}-${index}`} className="border-b border-slate-100"><td className="max-w-sm p-3"><b className="break-words">{summary.title}</b>{summary.summary&&<p className="mt-1 text-xs text-slate-500">{summary.summary.slice(0,180)}</p>}</td><td className="break-all p-3 text-xs">{summary.contact||'Not provided'}</td><td className="p-3 text-xs">{summary.state}</td><td className="p-3"><button type="button" className={button} onClick={()=>{++detailSeq.current;setSelected(row);setDetails(null);setDetailError('');setDetailBusy(false);}}>View record</button></td></tr>)}</tbody></table></div>
          {!rows.length&&<p className="py-8 text-sm text-slate-500">{parsed.loaded?'No loaded records match your filter.':'Sellbird returned an empty list for this view.'}</p>}
        </>:<><p className="mb-3 text-xs leading-5 text-slate-500">{listTab?'This runtime returned a different list shape. Showing its actual data rather than inventing rows or totals.':'Values below are returned by Sellbird; this connector does not infer conversions, verification or sending state.'}</p><JsonPanel value={data}/></>}
      </div>
    </section>
    {selected&&<section className={card} aria-label="Selected sales record"><div className="mb-4 flex items-start justify-between gap-3"><div><h4 className="font-black">{selectedSummary.title}</h4><p className="mt-1 text-xs text-slate-500">Read-only source record. Verification and consent are separate checks.</p></div><button type="button" aria-label="Close selected record" className={button} onClick={()=>{++detailSeq.current;setSelected(null);setDetails(null);setDetailBusy(false);}}><FiX/></button></div><JsonPanel value={selected}/>{selectedCompany&&<div className="mt-4 flex flex-wrap gap-3"><button type="button" disabled={detailBusy} className={button} onClick={()=>companyDetails(selected,'profile')}>Read company evidence</button><button type="button" disabled={detailBusy} className={button} onClick={()=>companyDetails(selected,'contacts')}>Read company contacts</button></div>}{detailBusy&&<p role="status" className="mt-3 text-sm">Loading company details…</p>}{detailError&&<p role="alert" className="mt-3 text-sm text-red-700">{detailError}</p>}{details&&<div className="mt-4"><h5 className="mb-2 font-bold">Company {details.view}</h5><JsonPanel value={details.data}/></div>}</section>}
    {pauseOpen&&<section role="alertdialog" aria-modal="false" aria-labelledby="sales-pause-title" className="rounded-2xl border-2 border-red-300 bg-red-50 p-5"><h4 id="sales-pause-title" className="font-black text-red-900">Pause the separate Sellbird sender?</h4><p className="mt-2 text-sm leading-6 text-red-900">This is the only upstream change this panel can request. It cannot recall an email already sent. Resume is intentionally unavailable here.</p><div className="mt-4 flex gap-3"><button type="button" disabled={pausing} onClick={pause} className={`${button} border-red-400 text-red-800`}>{pausing?'Requesting pause…':'Confirm pause'}</button><button type="button" disabled={pausing} onClick={()=>setPauseOpen(false)} className={button}>Cancel</button></div></section>}
    <p className="text-xs leading-6 text-slate-500">Phase 1 is a private connector, not a trained model or a completed autonomous sales system. Discovery setup, model login, outbound compliance, native draft approval and reply automation remain separate activation steps.</p>
  </div>;
}
