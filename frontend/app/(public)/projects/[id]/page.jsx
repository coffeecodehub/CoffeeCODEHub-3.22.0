import { permanentRedirect } from 'next/navigation';
export default async function Page({params}){const {id}=await params;permanentRedirect(`/project/${encodeURIComponent(id)}`);}
