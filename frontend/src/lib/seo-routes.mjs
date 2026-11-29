/**
 * Explicit robots.txt / sitemap.xml responses.
 *
 * Next 15's special metadata loader interpolates the absolute Windows path
 * into a single-quoted diagnostic. An apostrophe in a directory name can
 * therefore break compilation before the original handler is executed.
 * Ordinary route.js handlers avoid that code-generation path entirely.
 *
 * These helpers are dependency-free and tested without calling the real API.
 */
const BASE_PATHS = Object.freeze([
  '/', '/about', '/services', '/projects', '/blog', '/team', '/review', '/contact',
]);
export const SITEMAP_SOURCES = Object.freeze([
  '/services?active=true', '/projects', '/blogs?status=published',
]);
const DETAIL_PREFIXES = Object.freeze(['services', 'project', 'blog']);
const CRAWL_DISALLOW = Object.freeze(['/admin', '/login', '/application/', '/api/']);
const CACHE_CONTROL = 'public, max-age=0, must-revalidate';

function baseUrl(siteUrl) {
  const base = String(siteUrl ?? '').trim().replace(/\/+$/, '');
  const parsed = new URL(base);
  if (!['https:', 'http:'].includes(parsed.protocol) ||
      parsed.username || parsed.password || parsed.search || parsed.hash ||
      /[\r\n]/.test(base)) {
    throw new TypeError('NEXT_PUBLIC_SITE_URL must be a public http(s) site URL without credentials, query or fragment.');
  }
  return base;
}

export function escapeXml(value) {
  // XML 1.0 excludes these control characters.
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function robotsText(siteUrl) {
  const base = baseUrl(siteUrl);
  return [
    'User-Agent: *',
    'Allow: /',
    ...CRAWL_DISALLOW.map((pathname) => `Disallow: ${pathname}`),
    '',
    `Sitemap: ${base}/sitemap.xml`,
    `Host: ${base}`,
    '',
  ].join('\n');
}

export function robotsResponse(siteUrl) {
  return new Response(robotsText(siteUrl), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function isoDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

export function sitemapEntries(siteUrl, groups = []) {
  const base = baseUrl(siteUrl);
  const entries = BASE_PATHS.map((pathname) => ({
    url: `${base}${pathname}`,
    changeFrequency: 'weekly',
    priority: pathname === '/' ? 1 : 0.7,
  }));
  const seen = new Set(entries.map((entry) => entry.url));
  DETAIL_PREFIXES.forEach((prefix, index) => {
    const records = Array.isArray(groups[index]?.data) ? groups[index].data : [];
    for (const item of records) {
      if (!item || typeof item !== 'object' ||
          typeof item.slug !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(item.slug)) continue;
      const url = `${base}/${prefix}/${item.slug}`;
      if (seen.has(url)) continue;
      seen.add(url);
      const lastModified = isoDate(item.updatedAt);
      entries.push({
        url,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'monthly',
        priority: 0.6,
      });
    }
  });
  return entries;
}

export function sitemapXml(entries) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const entry of entries) {
    lines.push('  <url>', `    <loc>${escapeXml(entry.url)}</loc>`);
    if (entry.lastModified) lines.push(`    <lastmod>${escapeXml(entry.lastModified)}</lastmod>`);
    lines.push(
      `    <changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`,
      `    <priority>${escapeXml(entry.priority)}</priority>`,
      '  </url>',
    );
  }
  lines.push('</urlset>', '');
  return lines.join('\n');
}

export async function sitemapResponse(siteUrl, publicData) {
  if (typeof publicData !== 'function') throw new TypeError('A public-data reader is required.');
  // Same public endpoints and outage fallback as the original sitemap handler.
  // publicData already bounds requests and returns { unavailable: true } on outage.
  const groups = await Promise.all(SITEMAP_SOURCES.map((endpoint) => publicData(endpoint)));
  return new Response(sitemapXml(sitemapEntries(siteUrl, groups)), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
