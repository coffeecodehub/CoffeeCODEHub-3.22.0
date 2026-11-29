'use client';
import {FiPlus,FiTrash2,FiChevronUp,FiChevronDown} from 'react-icons/fi';
import ImageUpload from './ImageUpload';
import VideoUpload from './VideoUpload';
const fresh=()=>({title:'',description:'',image:'',video:'',mediaAlt:'',layout:'image-right',isPublished:true,displayOrder:0});
export default function RichSectionsEditor({value=[],onChange,heading='Additional content sections',folder='coffeecodehub/sections'}){
 const items=Array.isArray(value)?value:[];
 const edit=(idx,key,next)=>onChange(items.map((v,i)=>i===idx?{...v,[key]:next}:v));
 const move=(idx,delta)=>{const to=idx+delta;if(to<0||to>=items.length)return;const next=items.slice();[next[idx],next[to]]=[next[to],next[idx]];onChange(next.map((x,i)=>({...x,displayOrder:i})));};
 return <div className="md:col-span-2 rounded-2xl border bg-slate-50 p-5" aria-label={heading}>
 <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-black">{heading}</h3><p className="mt-1 text-xs text-slate-600">Add or reorder sections with title, description, image and/or looping video. Everything stays editable here.</p></div>
  <button type="button" disabled={items.length>=20} onClick={()=>onChange([...items,{...fresh(),displayOrder:items.length}])} className="rounded-xl bg-blue-700 px-4 py-2.5 text-white font-bold text-sm flex items-center gap-2"><FiPlus/> Add section</button></div>
 <div className="mt-5 space-y-5">{items.map((item,i)=><div key={i} className="rounded-2xl border bg-white p-4 sm:p-6 space-y-4">
 <div className="flex items-center gap-3"><h4 className="font-bold">Section {i+1}</h4><span className="ml-auto"/><button type="button" onClick={()=>move(i,-1)} disabled={i===0} aria-label="Move section up" className="p-2 border rounded-lg disabled:opacity-40"><FiChevronUp/></button><button type="button" onClick={()=>move(i,1)} disabled={i===items.length-1} aria-label="Move section down" className="p-2 border rounded-lg disabled:opacity-40"><FiChevronDown/></button><button type="button" onClick={()=>onChange(items.filter((_,j)=>j!==i))} aria-label="Remove section" className="p-2 border rounded-lg text-red-700"><FiTrash2/></button></div>
 <label className="block text-sm font-bold">Title<input maxLength={140} required value={item.title||''} onChange={e=>edit(i,'title',e.target.value)} className="mt-2 w-full border rounded-xl px-3 py-2.5" placeholder="What does this section explain?"/></label>
 <label className="block text-sm font-bold">Description<textarea maxLength={2200} required rows={4} value={item.description||''} onChange={e=>edit(i,'description',e.target.value)} className="mt-2 w-full border rounded-xl px-3 py-2.5" placeholder="Explain the service, benefits, approach or outcome in clear, factual text."/></label>
 <div className="grid md:grid-cols-2 gap-4"><label className="text-sm font-bold">Layout<select value={item.layout||'image-right'} onChange={e=>edit(i,'layout',e.target.value)} className="mt-2 w-full border rounded-xl p-3"><option value="image-right">Text left · media right</option><option value="image-left">Media left · text right</option><option value="full">Full width</option></select></label><label className="text-sm font-bold">Image description (alt text)<input maxLength={180} value={item.mediaAlt||''} onChange={e=>edit(i,'mediaAlt',e.target.value)} className="mt-2 w-full border rounded-xl p-3"/></label></div>
 <ImageUpload label="Section image / optional video poster" crop={false} folder={folder} value={item.image||''} onChange={url=>edit(i,'image',url)}/>
 <VideoUpload label="Section video (muted, looping)" folder={folder} value={item.video||''} onChange={url=>edit(i,'video',url)}/>
 <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={item.isPublished!==false} onChange={e=>edit(i,'isPublished',e.target.checked)}/> Published</label>
 </div>)}{!items.length&&<p className="text-sm text-slate-500">No extra sections yet. Use Add section to publish your first content block.</p>}</div></div>;
}
