'use client';
import BackButton from '../../components/BackButton';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FiArrowRight, FiEye, FiEyeOff, FiLock, FiShield, FiTrendingUp, FiUsers } from 'react-icons/fi';
import { api } from '../../lib/api';

export default function AdminLogin({onLogin}) {
  const router = useRouter();
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [show,setShow]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  async function submit(e) {
    e.preventDefault();setLoading(true);setError('');
    try {
      const res=await api('/auth/login',{method:'POST',auth:false,body:JSON.stringify({email,password})});
      if(!res?.token || !res?.admin)throw new Error('Unexpected login response.');
      localStorage.setItem('cch_admin_token',res.token);
      localStorage.setItem('cch_admin_user',JSON.stringify(res.admin));
      onLogin(res.admin);
      router.replace('/admin');
    } catch(err){setError(err.status===401?'Email or password does not match the saved admin account. Changing .env alone does not reset an existing password. The server owner can run npm run admin:reset, then sign in again.':err.message || 'Unable to sign in');}
    finally{setLoading(false);}
  }
  return <main className="admin-login-page min-h-screen grid lg:grid-cols-[1.08fr_.92fr] bg-white">
    <div className="admin-login-promo p-7 md:p-14 lg:p-20 flex flex-col justify-between relative overflow-hidden">
      <div className="relative z-10"><div><BackButton fallback="/" light/></div><span className="inline-flex bg-white rounded-xl px-4 py-2.5"><img src="/brand/coffeecodehub-wordmark-v37.png" alt="CoffeeCODEHub" width="230" height="46" className="w-[230px] h-[46px] object-contain"/></span></div>
      <div className="relative z-10 max-w-xl my-20 lg:my-12"><span className="inline-flex items-center gap-2 px-3 py-2 text-[10px] font-bold tracking-[.18em] border border-white/20 text-[#cbd7ff] rounded-full bg-white/5"><FiShield/> SECURE BUSINESS WORKSPACE</span><h1 className="mt-8 text-4xl md:text-6xl font-extrabold text-white tracking-[-.07em] leading-[1.08]">One place for your<br/><span className="admin-login-gradient">entire operation.</span></h1><p className="mt-6 text-[14px] md:text-[16px] text-[#b1bedf] leading-8 max-w-md">Run your business from one organized workspace—manage client opportunities, delivery, hiring and website content.</p>
      <div className="mt-12 grid grid-cols-3 gap-3 max-w-[510px]">{[[FiTrendingUp,'Client CRM'],[FiUsers,'Team & hiring'],[FiLock,'Secure CMS']].map(([Icon,title])=><div key={title} className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm p-4"><Icon className="text-[#a5b8ff] text-[19px]"/><span className="mt-3 block text-[11px] text-[#e0e8fa] font-semibold">{title}</span></div>)}</div></div>
      <div className="relative z-10 flex gap-3 items-center text-[11px] text-[#8596c3]">Internal access only <span className="w-1 h-1 rounded-full bg-[#8197cd]"/> coffeeCODEhub Business Workspace</div>
    </div>
    <div className="flex items-center justify-center px-6 py-16 md:px-12 lg:px-16"><form className="max-w-[415px] w-full" onSubmit={submit}><div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[.18em] text-[#655fdb] uppercase"><span className="w-[7px] h-[7px] rounded-full bg-[#655fdb]"/> Admin access</div><h2 className="mt-4 text-[35px] md:text-[42px] font-extrabold tracking-[-.06em] text-[#17243f]">Welcome back</h2><p className="mt-3 text-[14px] text-[#7e8ba2] leading-7">Sign in to access the CoffeeCODEhub management workspace.</p>
      <div className="mt-9 space-y-5"><label className="block text-[12px] font-bold text-[#35435c]">Work email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="admin@coffeecodehub.com" className="mt-2 w-full rounded-xl border border-[#e0e6f0] px-4 py-3.5 outline-none focus:border-[#7771e9] focus:ring-4 focus:ring-[#7771e9]/10"/></label><label className="block text-[12px] font-bold text-[#35435c]">Password<div className="relative mt-2"><input type={show?'text':'password'} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Enter your password" className="w-full rounded-xl border border-[#e0e6f0] px-4 py-3.5 pr-12 outline-none focus:border-[#7771e9] focus:ring-4 focus:ring-[#7771e9]/10"/><button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(v=>!v)} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#97a4bb]">{show?<FiEyeOff/>:<FiEye/>}</button></div></label></div>
      {error&&<p role="alert" className="mt-5 text-[12px] text-[#bc4c59] bg-red-50 border border-red-100 rounded-xl p-3">{error}</p>}
      <button disabled={loading} className="mt-8 w-full rounded-xl bg-[#554ee4] hover:bg-[#443bd2] transition text-white font-bold py-[15px] flex justify-center items-center gap-3 text-sm disabled:opacity-60">{loading?'Signing in...':'Sign in to dashboard'}<FiArrowRight/></button>
      <div className="flex items-center justify-center gap-2 text-[11px] text-[#9ca7b9] mt-7"><FiLock/> Protected admin login · Authorized staff only</div>
    </form></div>
  </main>;
}
