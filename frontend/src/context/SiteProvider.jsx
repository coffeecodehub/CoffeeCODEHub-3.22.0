'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { SiteContext } from './SiteStateContext';
import { DEFAULT_NAV, DEFAULT_SOCIALS } from './siteDefaults';

function normalizeSite(raw = {}) {
  const incoming = Array.isArray(raw.navigation) ? raw.navigation : [];
  const byPath = new Map(incoming.filter((x) => x && x.path).map((x) => [x.path, x]));
  const navigation = DEFAULT_NAV
    .map((item, index) => {
      const current = byPath.get(item.path);
      return current ? { ...item, ...current, displayOrder: index } : item;
    })
    .filter((x) => x.isActive !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  return { ...raw, navigation, socialLinks: { ...DEFAULT_SOCIALS, ...(raw.socialLinks || {}) } };
}

export function SiteProvider({ children, initialSite = null, initialHome = null }) {
  const [site, setSite] = useState(() => normalizeSite(initialSite || {}));
  const [home, setHome] = useState(initialHome || {});
  const [ready, setReady] = useState(true);
  useEffect(()=>{if(initialSite!==null)setSite(normalizeSite(initialSite));},[initialSite]);
  useEffect(()=>{if(initialHome!==null)setHome(initialHome);},[initialHome]);

  useEffect(() => {
    let active = true;
    if (initialSite !== null && initialHome !== null) return;
    Promise.allSettled([initialSite !== null ? Promise.resolve({data:initialSite}) : api('/settings'), initialHome !== null ? Promise.resolve({data:initialHome}) : api('/settings/homepage')]).then(([a, b]) => {
      if (!active) return;
      if (a.status === 'fulfilled') setSite(normalizeSite(a.value.data || {}));
      if (b.status === 'fulfilled') setHome(b.value.data || {});
      setReady(true);
    });
    return () => { active = false; };
  }, [initialSite, initialHome]);

  useEffect(()=>{
    let active=true;
    const refresh=()=>Promise.allSettled([api('/settings',{cache:'no-store'}),api('/settings/homepage',{cache:'no-store'})]).then(([a,b])=>{if(!active)return;if(a.status==='fulfilled')setSite(normalizeSite(a.value.data||{}));if(b.status==='fulfilled')setHome(b.value.data||{});});
    const storage=event=>{if(event.key==='cch_content_updated_at')refresh();};
    window.addEventListener('cch:content-updated',refresh);window.addEventListener('storage',storage);
    return()=>{active=false;window.removeEventListener('cch:content-updated',refresh);window.removeEventListener('storage',storage);};
  },[]);
  return <SiteContext.Provider value={{ site, home, ready }}>{children}</SiteContext.Provider>;
}
