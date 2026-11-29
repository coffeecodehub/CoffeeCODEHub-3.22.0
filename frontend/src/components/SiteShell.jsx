'use client';
import { SiteProvider } from '../context/SiteProvider';
import Navbar from '../Navbar';
import Footer from '../Footer';
import AssistantLauncher from './AssistantLauncher';
import ContentLiveSync from './ContentLiveSync';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
function Shell({children}) {
  const pathname = usePathname();
  useEffect(() => { window.scrollTo({top:0,behavior:'instant'}); },[pathname]);
  return <div className="site-shell"><ContentLiveSync/><Navbar/><div className="min-h-[75vh]">{children}</div><Footer/><AssistantLauncher/></div>;
}
export default function SiteShell({children, initialSite, initialHome}) { return <SiteProvider initialSite={initialSite} initialHome={initialHome}><Shell>{children}</Shell></SiteProvider>; }
