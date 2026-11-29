'use client';
import {useEffect,useState} from 'react';
import {FiArrowUpRight} from 'react-icons/fi';
import Link from './components/RouterLink';
import PageBanner from './components/PageBanner';
import SEO from './components/SEO';
import {api} from './lib/api';
import {mediaUrl} from './lib/media';
export default function Blog({initialPosts=null}){
 const [posts,setPosts]=useState(initialPosts);
  useEffect(()=>{if(initialPosts!==null)setPosts(initialPosts);},[initialPosts]);
 
 useEffect(()=>{if(initialPosts!==null){setPosts(initialPosts);return;}let active=true;api('/blogs?status=published').then(r=>{if(active)setPosts(Array.isArray(r.data)?r.data:[])}).catch(()=>{if(active)setPosts([])});return()=>{active=false}},[initialPosts]);
 return <><SEO title="Blog & Insights" description="Insights from CoffeeCODEHub about design, development, websites, apps, software and digital growth." path="/blog"/>
 <main className="pt-[82px] min-h-screen bg-[#f7f9fe]"><PageBanner label="OUR INSIGHTS" title={<>Ideas worth <span className="gradient-text">sharing.</span></>} description="Fresh thinking about the tools, trends and ideas shaping better digital experiences."/>
 <div className="mx-auto max-w-7xl px-5 lg:px-8 py-20 lg:py-24"><h2 className="text-3xl font-black mb-11 text-[#172140]">From the journal.</h2>
 {!posts?<p className="text-slate-500">Loading articles...</p>:posts.length?<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">{posts.map((post,i)=><Link to={`/blog/${post.slug}`} key={post._id||post.slug||i} className="group rounded-[25px] bg-white border border-[#e5ebf7] overflow-hidden hover:-translate-y-1 hover:shadow-xl"><div className="aspect-[16/10] bg-[#e9eff8] overflow-hidden">{post.coverImage?<img src={mediaUrl(post.coverImage)} alt={post.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-700"/>:<div className="h-full w-full bg-gradient-to-br from-[#c5dfff] via-[#dcd2ff] to-[#e1eafd]"/>}</div><div className="p-7"><p className="eyebrow"><span className="eyebrow-dot"/>{post.category||'INSIGHTS'}</p><h3 className="mt-5 text-2xl font-black tracking-tight text-[#162242]">{post.title}</h3><p className="mt-4 text-sm text-[#62708a] leading-7">{post.excerpt}</p><p className="mt-6 flex items-center justify-between text-sm font-bold text-[#5056d9]"><span>{post.readingTime||'5 min read'}</span><FiArrowUpRight/></p></div></Link>)}</div>:<div className="rounded-3xl border border-dashed border-[#d5dcef] bg-white p-12 text-center"><p className="text-lg font-bold">New stories are on the way.</p><p className="mt-2 text-slate-500">Published articles will appear here automatically through the CMS.</p></div>}
 </div></main></>;
}
