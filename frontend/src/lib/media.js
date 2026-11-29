const RAW_API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').trim().replace(/\/$/, '');

const API_ORIGIN = (() => {
  try { return new URL(RAW_API).origin; }
  catch { return 'http://localhost:5000'; }
})();

function isLocalHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0';
}

export function mediaUrl(value) {
  if (!value) return '';
  // Be tolerant of media objects returned by storage providers.
  if (typeof value === 'object') {
    value = value.secure_url || value.url || value.path || '';
  }
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw) return '';

  // Repair records created by older builds that stored /api/uploads/... URLs.
  if (raw.startsWith('/api/uploads/')) return `${API_ORIGIN}${raw.slice(4)}`;
  if (raw.startsWith('api/uploads/')) return `${API_ORIGIN}/${raw.slice(4)}`;
  if (raw.startsWith('/uploads/')) return `${API_ORIGIN}${raw}`;
  if (raw.startsWith('uploads/')) return `${API_ORIGIN}/${raw}`;

  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  if (/^(?:data:|javascript:|file:|vbscript:)/i.test(raw)) return '';
  if (raw.startsWith('blob:')) return typeof window !== 'undefined' ? raw : '';
  try {
    const url = new URL(raw, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
    if (url.pathname.startsWith('/api/uploads/')) {
      return `${API_ORIGIN}${url.pathname.slice(4)}${url.search}${url.hash}`;
    }
    if (url.pathname.startsWith('/uploads/') && isLocalHost(url.hostname)) {
      return `${API_ORIGIN}${url.pathname}${url.search}${url.hash}`;
    }
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return raw;
  }
}

export { API_ORIGIN };

/** Public showcase clips must be local assets/uploads or Cloudinary HTTPS resources. */
export function allowedShowcaseVideo(value) {
 const raw=typeof value==='string'?value.trim():'';
 if(!raw||raw.startsWith('//'))return false;
 const resolved=mediaUrl(raw);
 if(/^\/(?:assets|media)\//.test(resolved))return true;
 try {
  const url=new URL(resolved);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return false;
  if(url.origin===API_ORIGIN&&/^\/uploads\//.test(url.pathname))return true;
  return url.protocol==='https:'&&url.hostname==='res.cloudinary.com';
 } catch { return false; }
}
