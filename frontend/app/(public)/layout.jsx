import SiteShell from '../../src/components/SiteShell';
import { publicData } from '../../src/lib/server-data';
export const revalidate = 5;
export default async function PublicLayout({ children }) {
  const [site, home] = await Promise.all([publicData('/settings'), publicData('/settings/homepage')]);
  return <SiteShell initialSite={site.data} initialHome={home.data}>{children}</SiteShell>;
}
