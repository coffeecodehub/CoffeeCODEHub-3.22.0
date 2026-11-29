import { useEffect,useState } from 'react';
export const fieldClass='mt-2 w-full border rounded-xl px-4 py-3 bg-white';
export function Field({label,textarea=false,children,...props}){return <label className="block text-sm font-bold text-slate-700">{label}{children||(textarea?<textarea className={fieldClass} rows={4} {...props}/>:<input className={fieldClass} {...props}/>)}</label>;}
export function Notice({error,message}){return error?<p role="alert" className="my-4 rounded-xl bg-red-50 text-red-700 p-4">{error}</p>:message?<p role="status" className="my-4 rounded-xl bg-blue-50 text-blue-800 p-4">{message}</p>:null;}
export function Preview({blob,alt,className=''}){const [url,setUrl]=useState('');useEffect(()=>{if(!blob){setUrl('');return;}const u=URL.createObjectURL(blob);setUrl(u);return()=>URL.revokeObjectURL(u);},[blob]);return url?<img src={url} alt={alt} className={`w-full rounded-xl border ${className}`}/>:null;}
export function saveBlob(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
export const button='inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50';
export const secondary='inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-5 py-3 text-sm font-bold text-slate-700 disabled:opacity-50';
