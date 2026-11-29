import BlogDetail from '../../../../src/BlogDetail';
import { publicData } from '../../../../src/lib/server-data';
import { pageMetadata, safeJsonLd, SITE_URL } from '../../../../src/lib/metadata';
import { mediaUrl } from '../../../../src/lib/media';
import { notFound } from 'next/navigation';
export const revalidate=5;
async function getEntry(value){const result=await publicData(`/blogs/${encodeURIComponent(value)}`);if(result.missing)notFound();return result.data;}
export async function generateMetadata({params}){const {slug}=await params;const item=await getEntry(slug);if(!item)return {title:'Content temporarily unavailable',robots:{index:false,follow:true}};return pageMetadata(item.seoTitle||item.title,item.metaDescription||item.shortDescription||item.excerpt||'Read this CoffeeCODEHub article.',`/blog/${item.slug || slug}`,mediaUrl(item.coverImage||item.image)||'/brand/social-card.png', 'article');}
export default async function Page({params}){const {slug}=await params;const item=await getEntry(slug);const schema=item?{'@context':'https://schema.org','@type':'Article',name:item.title,description:item.metaDescription||item.shortDescription||item.excerpt||'',url:`${SITE_URL}/blog/${item.slug||slug}`,headline:item.title,datePublished:item.publishedAt,dateModified:item.updatedAt,author:{'@type':'Organization',name:item.author||'CoffeeCODEHub'}}:null;return <>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(schema)}}/>}<BlogDetail key={slug} initialPost={item || null}/></>;}
