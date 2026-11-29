import { SITE_URL } from '../../src/lib/metadata.js';
import { robotsResponse } from '../../src/lib/seo-routes.mjs';

// Regular route handler: intentionally not app/robots.js.
// Avoids Next 15 metadata-loader path quoting on Windows.
export const dynamic = 'force-static';

export function GET() {
  return robotsResponse(SITE_URL);
}
