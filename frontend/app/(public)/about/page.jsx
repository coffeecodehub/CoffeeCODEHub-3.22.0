import About from '../../../src/About';
import { pageMetadata } from '../../../src/lib/metadata';
import {publicData} from '../../../src/lib/server-data';
export const revalidate=5;
export async function generateMetadata(){
 const {data}=await publicData('/settings/homepage');
 const about=data?.about||{};
 return pageMetadata(about.seoTitle||'About CoffeeCODEHub',about.seoDescription||'Meet CoffeeCODEHub: a creative technology partner for web development, software, UI/UX, mobile applications and responsible product handover.','/about');
}
export default function Page() { return <About/>; }
