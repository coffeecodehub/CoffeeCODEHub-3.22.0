import { publicData } from '../../src/lib/server-data.js';
import { SITE_URL } from '../../src/lib/metadata.js';
import { sitemapResponse } from '../../src/lib/seo-routes.mjs';

// Keep the same public URL and hourly revalidation without the special
// metadata loader, which mishandles apostrophes in absolute folder names.
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function GET() {
  return sitemapResponse(SITE_URL, publicData);
}
