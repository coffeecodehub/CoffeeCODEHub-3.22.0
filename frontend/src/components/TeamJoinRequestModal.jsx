'use client';
import { useState } from 'react';
import { FiSend, FiX, FiArrowUpRight } from 'react-icons/fi';
import { api } from '../lib/api';
import {saveApplication} from '../lib/candidate-storage';
import JoiningAssessment from './JoiningAssessment';

const initial = {
  fullName: '', email: '', phone: '', city: '', appliedFor: 'both',
  desiredRole: '', experienceLevel: '', portfolioUrl: '', linkedinUrl: '', resumeUrl: '', coverLetter: '', skills: '', education: '', availability: '', consent: false
};

export default function TeamJoinRequestModal({ onClose }) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const u = (k, v) => setForm((x) => ({ ...x, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await api('/applications', { method: 'POST', auth:false, body: JSON.stringify(form), signal:AbortSignal.timeout(30000) });
      setDone({ ...res.data, accessToken: res.accessToken, emailDelivery: res.emailDelivery, quiz: res.quiz });
      saveApplication({...res.data,desiredRole:form.desiredRole,accessToken:res.accessToken});
      setForm(initial);
    } catch (err) {
      setError(err.message || 'Could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-[120] bg-[#07132f]/80 backdrop-blur-md flex items-center justify-center p-4">
    <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[28px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-white/95 backdrop-blur px-6 py-5 border-b">
        <div>
          <p className="text-xs font-black tracking-[.22em] text-[#5a54de] uppercase">Join CoffeeCODEHub</p>
          <h3 className="text-2xl font-black mt-1 text-[#101a38]">{done?'Complete your role assessment':'Apply to join our team'}</h3>
          <p className="text-sm text-slate-500 mt-2">Submit your profile, complete the role-relevant quiz, then wait for the team's review. Quizzes appear immediately when enabled by the administrator.</p>
        </div>
        <button type="button" onClick={onClose} className="w-10 h-10 rounded-full border flex items-center justify-center text-slate-500 hover:bg-slate-50"><FiX /></button>
      </div>
      {done ? <div className="p-6 md:p-8"><div role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 mb-6">Your application is saved, {done.fullName}. Keep your private link below; email delivery is not required to continue.</div><JoiningAssessment application={done} quiz={done.quiz}/><div className="mt-6 border-t pt-5"><p className="text-xs text-slate-500">Keep your private link. On another device, use the application email recovery flow to restore access.</p><a href={`/application/${done._id}#token=${done.accessToken}`} className="mt-3 inline-flex items-center gap-2 text-blue-700 font-bold">Open private application portal <FiArrowUpRight/></a><button type="button" className="ml-4 text-sm underline text-slate-600" onClick={()=>navigator.clipboard.writeText(`${window.location.origin}/application/${done._id}#token=${done.accessToken}`).then(()=>setError('Private link copied.')).catch(()=>setError('Open the private portal, then copy the address from your browser.'))}>Copy private link</button>{error&&<p role="status" className="mt-2 text-sm text-slate-600">{error}</p>}</div></div> : <form onSubmit={submit} className="p-6 md:p-8 grid md:grid-cols-2 gap-5">
        <label className="text-sm font-bold text-slate-700">Full Name<input required value={form.fullName} onChange={(e)=>u('fullName', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="Your full name" /></label>
        <label className="text-sm font-bold text-slate-700">Email<input required type="email" value={form.email} onChange={(e)=>u('email', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="you@example.com" /></label>
        <label className="text-sm font-bold text-slate-700">Phone<input required value={form.phone} onChange={(e)=>u('phone', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="+92 ..." /></label>
        <label className="text-sm font-bold text-slate-700">City<input required value={form.city} onChange={(e)=>u('city', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="Lahore" /></label>
        <label className="text-sm font-bold text-slate-700">Apply As<select value={form.appliedFor} onChange={(e)=>u('appliedFor', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3 bg-white"><option value="employee">Employee</option><option value="intern">Intern</option><option value="both">Employee or Intern</option></select></label>
        <label className="text-sm font-bold text-slate-700">Desired Role<input required value={form.desiredRole} onChange={(e)=>u('desiredRole', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" list="joining-roles" placeholder="Frontend Developer / UI Designer" /></label>
        <label className="text-sm font-bold text-slate-700">Experience Level<input required value={form.experienceLevel} onChange={(e)=>u('experienceLevel', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="Fresh / 1 year / 3+ years" /></label>
        <label className="text-sm font-bold text-slate-700">Portfolio URL (optional)<input type="url" value={form.portfolioUrl} onChange={(e)=>u('portfolioUrl', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="https://portfolio.com" /></label>
        <label className="text-sm font-bold text-slate-700">LinkedIn URL (optional)<input type="url" value={form.linkedinUrl} onChange={(e)=>u('linkedinUrl', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="https://linkedin.com/in/..." /></label>
        <label className="text-sm font-bold text-slate-700">Resume / CV URL (optional)<input type="url" value={form.resumeUrl} onChange={(e)=>u('resumeUrl', e.target.value)} className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="Google Drive / Dropbox link" /></label>
        {[['skills','Relevant skills','e.g. HTML, CSS, React or Figma'],['education','Education / training','Degree, course or self-taught background'],['availability','Availability','e.g. Part-time, 20 hours/week']].map(([key,label,placeholder])=><label key={key} className="text-sm font-bold text-slate-700">{label}<input required maxLength={300} value={form[key]} onChange={e=>u(key,e.target.value)} placeholder={placeholder} className="mt-2 w-full border rounded-xl px-4 py-3"/></label>)}
        <label className="md:col-span-2 text-sm font-bold text-slate-700">Message / Cover Letter<textarea required minLength={20} maxLength={4000} value={form.coverLetter} onChange={(e)=>u('coverLetter', e.target.value)} rows="5" className="mt-2 w-full border rounded-xl px-4 py-3" placeholder="Tell us about your skills, goals and why you want to join CoffeeCODEHub." /></label>
        <label className="md:col-span-2 flex items-start gap-3 text-sm text-slate-600"><input required type="checkbox" checked={form.consent} onChange={e=>u('consent',e.target.checked)} className="mt-1"/>I confirm that these details are accurate and agree to their use for this application, assessment and related email communication.</label>
        <datalist id="joining-roles">{['Frontend Developer','Backend Developer','Mobile App Developer','UI/UX Designer','Social Media Marketer','SEO Specialist','Video Editor','Project Manager'].map(role=><option key={role} value={role}/>)}</datalist>{error && <p className="md:col-span-2 rounded-2xl bg-red-50 text-red-600 p-4">{error}</p>}
        <div className="md:col-span-2 flex flex-wrap gap-3 justify-end"><button type="button" onClick={onClose} className="px-5 py-3 rounded-xl border font-bold">Cancel</button><button disabled={busy} className="btn-primary disabled:opacity-60">{busy ? 'Submitting...' : 'Submit request'} <FiSend /></button></div>
      </form>}
    </div>
  </div>;
}
