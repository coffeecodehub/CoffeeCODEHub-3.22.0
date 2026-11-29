import Blog from '../../../src/Blog';
import { pageMetadata } from '../../../src/lib/metadata';
import { publicData } from '../../../src/lib/server-data';
export const metadata = pageMetadata("Blog & Insights", "Practical ideas from CoffeeCODEHub about design, development, websites, apps and digital growth.", '/blog');
export const revalidate = 5;
export default async function Page() { const result = await publicData('/blogs?status=published'); return <Blog initialPosts={result.data}/>; }
