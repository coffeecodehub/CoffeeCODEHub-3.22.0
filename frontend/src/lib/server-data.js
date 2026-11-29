import 'server-only';
import { cache } from 'react';
const raw = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
export const SERVER_API = raw.endsWith('/api') ? raw : `${raw}/api`;
/** Public data only. Never pass an admin token or candidate token through this cache. */
export const publicData = cache(async (path) => {
  if (!/^\/(settings(?:\/homepage)?|services|projects|blogs|team|reviews)(?:[/?]|$)/.test(path) || path.includes('/admin')) throw new Error('Not a public data endpoint');
  try {
    const response = await fetch(`${SERVER_API}${path}`, {
      next: { revalidate: 5, tags: ['public-content'] },
      signal: AbortSignal.timeout(3500),
    });
    if (response.status === 404) return { missing: true, data: null };
    if (!response.ok) return { unavailable: true, data: null };
    const payload = await response.json();
    return { data: payload.data ?? null };
  } catch { return { unavailable: true, data: null }; }
});
