import Projects from '../../../src/Projects';
import { pageMetadata } from '../../../src/lib/metadata';
import { publicData } from '../../../src/lib/server-data';
export const metadata = pageMetadata("Projects & Case Studies", "Explore CoffeeCODEHub websites, software, mobile applications and product-design case studies.", '/projects');
export const revalidate = 5;
export default async function Page() { const result = await publicData('/projects'); return <Projects initialProjects={result.data}/>; }
