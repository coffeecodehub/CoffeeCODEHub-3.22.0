'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
// In-memory, same-tab route trail: no private query strings or access tokens are recorded.
let current='',trail=[],popped=false;
export function canGoBackWithinSite(){return trail.length>0;}
export default function NavigationHistory(){
 const pathname=usePathname();
 useEffect(()=>{const onPop=()=>{popped=true;};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop);},[]);
 useEffect(()=>{
  if(!current){current=pathname;return;}
  if(current===pathname)return;
  if(popped){const i=trail.lastIndexOf(pathname);trail=i>=0?trail.slice(0,i):[];popped=false;}
  else trail=[...trail,current].slice(-40);
  current=pathname;
 },[pathname]);return null;
}
