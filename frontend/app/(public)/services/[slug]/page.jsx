import ServiceDetail from '../../../../src/ServiceDetail';
import { publicData } from '../../../../src/lib/server-data';
import { pageMetadata, safeJsonLd, SITE_URL } from '../../../../src/lib/metadata';
import { mediaUrl } from '../../../../src/lib/media';
import { notFound } from 'next/navigation';
import { serviceDefinition,completeService } from '../../../../src/lib/service-content';
export const revalidate=5;
async function getEntry(value){
 const result=await publicData(`/services/${encodeURIComponent(value)}`);
 // A real 404 (including an admin-unpublished service) stays a 404.
 // The backend provides catalog defaults for known, not-yet-created services.
 if(result.missing)notFound();
 if(result.data)return completeService(result.data);
 const fallback=serviceDefinition(value);
 if(result.unavailable&&fallback)return completeService(fallback);
 return null;
}
export async function generateMetadata({params}){const {slug}=await params;const item=await getEntry(slug);if(!item)return {title:'Content temporarily unavailable',robots:{index:false,follow:true}};return pageMetadata(item.seoTitle||item.title,item.metaDescription||item.shortDescription||item.excerpt||'Explore this CoffeeCODEHub service.',`/services/${item.slug || slug}`,mediaUrl(item.coverImage||item.image)||'/brand/social-card.png');}
export default async function Page({params}){const {slug}=await params;const item=await getEntry(slug);const breadcrumb=item?{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{ '@type':'ListItem',position:1,name:'Home',item:SITE_URL},{'@type':'ListItem',position:2,name:'Services',item:`${SITE_URL}/services`},{'@type':'ListItem',position:3,name:item.title,item:`${SITE_URL}/services/${item.slug||slug}`}]}:null;const schema=item?{'@context':'https://schema.org','@type':'Service',name:item.title,description:item.metaDescription||item.shortDescription||item.excerpt||'',url:`${SITE_URL}/services/${item.slug||slug}`,provider:{'@type':'Organization',name:'CoffeeCODEHub',url:SITE_URL}}:null;return <>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(schema)}}/>}{breadcrumb&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(breadcrumb)}}/>}<ServiceDetail key={slug} initialService={item || null}/></>;}
