import ProjectDetail from '../../../../src/ProjectDetail';
import { publicData } from '../../../../src/lib/server-data';
import { pageMetadata, safeJsonLd, SITE_URL } from '../../../../src/lib/metadata';
import { mediaUrl } from '../../../../src/lib/media';
import { notFound } from 'next/navigation';
import { fallbackProjects } from '../../../../src/lib/data';
export const revalidate=5;
async function getEntry(value){const result=await publicData(`/projects/${encodeURIComponent(value)}`);if(result.missing)notFound();return result.data || (result.unavailable ? fallbackProjects.find(x=>x.slug===value || x._id===value) : null);}
export async function generateMetadata({params}){const {id}=await params;const item=await getEntry(id);if(!item)return {title:'Content temporarily unavailable',robots:{index:false,follow:true}};return pageMetadata(item.seoTitle||item.title,item.metaDescription||item.shortDescription||item.excerpt||'Explore this CoffeeCODEHub project.',`/project/${item.slug || id}`,mediaUrl(item.coverImage||item.image)||'/brand/social-card.png');}
export default async function Page({params}){const {id}=await params;const item=await getEntry(id);const schema=item?{'@context':'https://schema.org','@type':'CreativeWork',name:item.title,description:item.metaDescription||item.shortDescription||item.excerpt||'',url:`${SITE_URL}/project/${item.slug||id}`,creator:{'@type':'Organization',name:'CoffeeCODEHub'}}:null;return <>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(schema)}}/>}<ProjectDetail key={id} initialProject={item || null}/></>;}
