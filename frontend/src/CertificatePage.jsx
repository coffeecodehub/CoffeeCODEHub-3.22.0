'use client';
import { useEffect, useState } from 'react';
import BackButton from './components/BackButton';
import Link from './components/RouterLink';
import { api, apiBlob, API } from './lib/api';
import {saveBlob} from './components/admin/DocumentUI';
import { FiArrowLeft, FiDownload, FiShield } from 'react-icons/fi';

export default function CertificatePage({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');const [downloadError,setDownloadError]=useState('');const [downloading,setDownloading]=useState(false);
  async function download(){setDownloading(true);setDownloadError('');try{saveBlob(await apiBlob(`/certificates/public/${id}/pdf`,{auth:false,signal:AbortSignal.timeout(45000)}),`${data.application.certificate.certificateNumber}.pdf`);}catch(e){setDownloadError(e.message);}finally{setDownloading(false);}}
  useEffect(() => {
    if (!id) return;
    let active = true;
    api(`/applications/certificate/${id}`,{auth:false})
      .then((res) => { if (active) setData(res.data); })
      .catch((err) => { if (active) setError(err.message || 'Certificate not found.'); });
    return () => { active = false; };
  }, [id]);
  return <main className="certificate-page min-h-screen bg-[#f1f3f9] px-4 py-8 md:px-10 lg:py-12">
    <div className="certificate-toolbar mx-auto max-w-[1160px] flex flex-wrap items-center justify-between gap-4 mb-7">
      <div><p className="text-[11px] font-bold uppercase tracking-[.22em] text-[#1d4ed8]">coffeeCODEhub · Official document</p><h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-[#111b39]">{data?.application?.certificate?.certificateType||'Certificate verification'}</h1></div>
      <div className="certificate-actions flex flex-wrap items-center gap-3"><BackButton fallback="/application"/><Link to="/" className="inline-flex items-center gap-2 bg-white border border-[#dfe5ef] text-[#273553] px-4 py-3 rounded-xl font-semibold text-sm"><FiArrowLeft/> Website</Link><button type="button" disabled={!data||downloading} onClick={download} className="inline-flex items-center gap-2 bg-[#1d4ed8] text-white px-5 py-3 rounded-xl text-sm font-bold disabled:opacity-40"><FiDownload/> {downloading?'Preparing PDF...':'Download PDF'}</button></div>
    </div>
    {error ? <div className="mx-auto max-w-3xl rounded-2xl bg-white border p-10 text-center"><h2 className="text-2xl font-bold text-[#111b39]">Certificate unavailable</h2><p className="mt-3 text-slate-600">{error}</p></div> : null}
    {!error && !data ? <div className="mx-auto max-w-4xl rounded-2xl bg-white border p-10 text-center text-slate-500">Loading certificate...</div> : null}
    {data ? <div className="mx-auto max-w-[1160px]"><div className="cch-cert-document"><img className="cch-cert-art" src={`${API}/certificates/public/${id}/png`} alt={`${data.application.certificate.certificateType||'Certificate'} for ${data.application.fullName}`} onError={()=>setDownloadError('Certificate preview could not be rendered. Please contact the issuing team.')}/></div>{downloadError&&<p role="alert" className="mt-4 text-red-700">{downloadError}</p>}<p className="certificate-instructions mt-5 text-center text-sm text-[#6c7892]"><FiShield className="inline mr-1"/> This certificate is issued by coffeeCODEhub. Use Download PDF for the reference-format document. Public verification is unavailable after revocation.</p></div> : null}
  </main>;
}
