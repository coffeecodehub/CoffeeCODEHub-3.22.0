'use client';
import {useEffect,useRef} from 'react';
/** Progressive enhancement: content is visible when JS or IntersectionObserver is unavailable. */
export default function Reveal({children,className='',delay=0}){
 const ref=useRef(null);
 useEffect(()=>{const element=ref.current;if(!element||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(element.getBoundingClientRect().top<window.innerHeight)return;
  element.classList.add('reveal-pending');const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){element.classList.add('reveal-visible');observer.disconnect();}},{threshold:.08});observer.observe(element);return()=>observer.disconnect();
 },[]);
 return <div ref={ref} className={`reveal ${className}`} style={{'--reveal-delay':`${Math.min(delay,240)}ms`}}>{children}</div>;
}
