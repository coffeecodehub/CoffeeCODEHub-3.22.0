// Central API helper for both local development and production.
// NEXT_PUBLIC_API_URL may be either:
//   https://example.onrender.com
// or
//   https://example.onrender.com/api

const RAW_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:5000/api'
)
  .trim()
  .replace(/\/+$/, '');

export const API = RAW_URL.endsWith('/api')
  ? RAW_URL
  : `${RAW_URL}/api`;

function getStoredToken() {
  try {
    return localStorage.getItem('cch_admin_token') || '';
  } catch {
    return '';
  }
}

function buildHeaders(options = {}) {
  const token = options.auth===false ? '' : getStoredToken();

  const headers = {
    ...(options.body instanceof FormData
      ? {}
      : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function clearAdminSession() {
  try {
    localStorage.removeItem('cch_admin_token');
    localStorage.removeItem('cch_admin_user');
  } catch {
    // Ignore storage errors.
  }
}

function cleanPath(path = '') {
  return path.startsWith('/') ? path : `/${path}`;
}

export async function api(path, options = {}) {
  const clean = cleanPath(path);
  const method = String(options.method || 'GET').toUpperCase();

  const forceFresh = clean === '/projects' || clean.startsWith('/projects/') || clean === '/blogs' || clean.startsWith('/blogs/') || clean.includes('/admin') || method !== 'GET';
  const {auth: _auth, ...fetchOptions}=options;
  let response;
  try { response = await fetch(`${API}${clean}`, {
    ...fetchOptions,
    signal: options.signal || AbortSignal.timeout(method === 'GET' ? 7000 : 15000),
    headers: buildHeaders(options),
    cache: options.cache || (forceFresh ? 'no-store' : (method === 'GET' ? 'default' : undefined)),
  }); } catch(e) {throw new Error(e.name==='TimeoutError'||e.name==='AbortError'?'The request timed out. Check the backend connection and try again.':'Cannot reach the API. Check that the backend is running and NEXT_PUBLIC_API_URL is correct.');}

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && clean !== '/auth/login' && options.auth!==false) {
      clearAdminSession();
    }

    const error=new Error(data.message || `Request failed (${response.status})`);error.status=response.status;error.response=data;throw error;
  }

  if(method!=='GET'&&response.ok&&/^\/(settings|team|projects|services|blogs|reviews)(\/|$)/.test(clean)&&typeof window!=='undefined'){
    window.dispatchEvent(new Event('cch:content-updated'));
    try{localStorage.setItem('cch_content_updated_at',String(Date.now()));}catch{}
  }
  return data;
}

// Use this for endpoints that return files instead of JSON.
export async function apiBlob(path, options = {}) {
  const clean = cleanPath(path);
  const method = String(options.method || 'GET').toUpperCase();

  const forceFresh = clean === '/projects' || clean.startsWith('/projects/') || clean === '/blogs' || clean.startsWith('/blogs/') || clean.includes('/admin') || method !== 'GET';
  const {auth: _auth, ...fetchOptions}=options;
  let response;
  try { response = await fetch(`${API}${clean}`, {
    ...fetchOptions,
    signal: options.signal || AbortSignal.timeout(method === 'GET' ? 7000 : 15000),
    headers: buildHeaders(options),
    cache: options.cache || (forceFresh ? 'no-store' : (method === 'GET' ? 'default' : undefined)),
  }); } catch(e) {throw new Error('The download could not reach the API. Check the backend and try again.');}

  if (!response.ok) {
    let message = `Request failed (${response.status})`;

    try {
      const data = await response.json();
      message = data.message || message;
    } catch {
      // The response may be a non-JSON error page.
    }

    if (response.status === 401 && clean !== '/auth/login' && options.auth!==false) {
      clearAdminSession();
    }

    throw new Error(message);
  }

  return response.blob();
}

export { getStoredToken };