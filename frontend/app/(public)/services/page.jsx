import Services from '../../../src/Services';
import { pageMetadata } from '../../../src/lib/metadata';
import { publicData } from '../../../src/lib/server-data';
export const metadata = pageMetadata("Web, Apps & Software Services", "Explore web development, custom software, mobile apps, UI/UX design, e-commerce, branding and digital marketing services.", '/services');
export const revalidate = 5;
export default async function Page() { const result = await publicData('/services?active=true'); return <Services initialServices={result.data}/>; }
