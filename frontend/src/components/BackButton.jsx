'use client';
import {useRouter} from 'next/navigation';
import {FiArrowLeft} from 'react-icons/fi';
import {canGoBackWithinSite} from './NavigationHistory';
export default function BackButton({fallback='/',light=false,className=''}){
 const router=useRouter();
 const goBack=()=>{if(canGoBackWithinSite()&&window.history.length>1)router.back();else router.push(fallback);};
 return <button type="button" onClick={goBack} className={`cch-back-button mb-4 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold ${light?'border-white/25 bg-white/10 text-white hover:bg-white/20':'border-slate-200 bg-white text-slate-700 shadow-sm hover:border-blue-300'} ${className}`}><FiArrowLeft aria-hidden="true"/>Back</button>;
}
