import Home from '../../src/Home';
import { publicData } from '../../src/lib/server-data';
import { pageMetadata, SITE_URL, safeJsonLd } from '../../src/lib/metadata';
export async function generateMetadata(){const {data}=await publicData('/settings');return pageMetadata(data?.defaultSeoTitle||'CoffeeCODEHub — Web, Apps & Digital Experiences',data?.defaultSeoDescription||'Websites, mobile apps, custom software and thoughtful digital design. Build your next business experience with CoffeeCODEHub.','/',data?.defaultOgImage||'/brand/social-card.png');}
export const revalidate = 5;
export default async function Page() {
 const [services, projects, reviews] = await Promise.all([publicData('/services?active=true'), publicData('/projects?featured=true'), publicData('/reviews?limit=3')]);
 const schema = {'@context':'https://schema.org','@type':'Organization',name:'CoffeeCODEHub',url:SITE_URL,logo:`${SITE_URL}/brand/coffeecodehub-wordmark-v37.png`,description:'Web development, custom software, mobile applications, UI/UX design and digital marketing services.'};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(schema)}}/><Home initialServices={services.data} initialProjects={projects.data} initialReviews={reviews.data}/></>;
}
