'use client';
import {useState} from 'react';
import {FiUploadCloud,FiX} from 'react-icons/fi';
import {api} from '../../lib/api';
import {mediaUrl} from '../../lib/media';
export default function VideoUpload({label='Upload video',value,onChange,folder='coffeecodehub/videos'}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function choose(e){const file=e.target.files?.[0];e.target.value='';if(!file)return;setError('');if(file.size>50*1024*1024||!(/\.(mp4|webm)$/i.test(file.name)||/^video\/(mp4|webm)$/.test(file.type))){setError('Choose an MP4 or WebM video smaller than 50 MB.');return;}setBusy(true);try{const form=new FormData();form.append('file',file);form.append('folder',folder);const r=await api('/media/video',{method:'POST',body:form,signal:AbortSignal.timeout(90000)});onChange(r.url);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div data-uploading={busy?'true':undefined} className="rounded-2xl border border-dashed border-slate-300 p-4 bg-slate-50"><div className="flex items-center justify-between gap-4"><div><p className="font-bold text-sm">{label}</p><p className="text-xs text-slate-500 mt-1">MP4 (H.264 recommended) or WebM · up to 50 MB. Upload your original video, then save this section.</p></div><label className="media-upload-button cursor-pointer rounded-xl bg-blue-700 px-4 py-3 text-white text-sm font-bold flex items-center gap-2"><FiUploadCloud/>{busy?'Uploading...':'Choose video'}<input type="file" hidden accept="video/mp4,video/webm,.mp4,.webm" disabled={busy} onChange={choose}/></label></div>{error&&<p role="alert" className="mt-3 text-red-700 text-sm">{error}</p>}{value&&<div className="mt-4"><video src={mediaUrl(value)} controls playsInline preload="metadata" className="w-full max-h-72 rounded-xl bg-slate-950"/><button type="button" onClick={()=>onChange('')} disabled={busy} className="mt-3 text-sm text-red-700 inline-flex gap-2 items-center"><FiX/> Remove video</button></div>}</div>;
}
