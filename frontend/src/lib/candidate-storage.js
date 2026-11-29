// Private access is session-only by default. Persistent storage requires an explicit choice.
const INDEX = 'cch_candidate_sessions_v1';
const REMEMBERED = 'cch_candidate_remembered_v1';
const TTL = 30 * 24 * 60 * 60 * 1000;
const valid = value => value && /^[a-f0-9]{24}$/i.test(value.id || '') && /^[a-f0-9]{64}$/i.test(value.token || '') && value.expiresAt > Date.now();
function read(storage, key) { try { const value = JSON.parse(storage.getItem(key) || '[]'); return Array.isArray(value) ? value.filter(valid) : []; } catch { return []; } }
export function savedApplications() {
  if (typeof window === 'undefined') return [];
  try { const byId = new Map([...read(localStorage, REMEMBERED), ...read(sessionStorage, INDEX)].map(x => [x.id, x])); return [...byId.values()].sort((a,b) => b.savedAt-a.savedAt); } catch { return []; }
}
export function saveApplication({ id, _id, accessToken, token, fullName, desiredRole }, remember = false) {
  if (typeof window === 'undefined') return;
  const item = { id: String(id || _id || ''), token: token || accessToken || '', fullName: fullName || 'Your application', desiredRole: desiredRole || '', savedAt: Date.now(), expiresAt: Date.now() + TTL };
  if (!valid(item)) return;
  try {
    sessionStorage.setItem(`cch_application_${item.id}`, item.token);
    sessionStorage.setItem(INDEX, JSON.stringify([item, ...read(sessionStorage, INDEX).filter(x => x.id !== item.id)].slice(0,10)));
    const remembered = read(localStorage, REMEMBERED), existing = remembered.find(x=>x.id===item.id);
    // Refresh a rotated token on an already remembered device without extending its original expiry.
    if (remember || existing) localStorage.setItem(REMEMBERED, JSON.stringify([{...item,expiresAt:remember?item.expiresAt:existing.expiresAt}, ...remembered.filter(x => x.id !== item.id)].slice(0,10))); 
  } catch { /* Private browsing may disable storage; the copyable link still works. */ }
}
export function tokenFor(id) { try { return sessionStorage.getItem(`cch_application_${id}`) || savedApplications().find(x => x.id === id)?.token || ''; } catch { return ''; } }
export function forgetApplication(id) {
  try { sessionStorage.removeItem(`cch_application_${id}`); sessionStorage.setItem(INDEX, JSON.stringify(read(sessionStorage, INDEX).filter(x=>x.id!==id))); localStorage.setItem(REMEMBERED, JSON.stringify(read(localStorage, REMEMBERED).filter(x=>x.id!==id))); } catch {}
}
export function privateApplicationUrl(id, token) { return `/application/${encodeURIComponent(id)}#token=${encodeURIComponent(token)}`; }
