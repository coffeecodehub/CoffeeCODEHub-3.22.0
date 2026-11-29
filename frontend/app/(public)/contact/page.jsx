import Contact from '../../../src/Contact';
import { pageMetadata } from '../../../src/lib/metadata';
export const metadata = pageMetadata("Contact CoffeeCODEHub", "Discuss your website, mobile app, software, branding or digital marketing project with CoffeeCODEHub.", '/contact');
export const revalidate = 5;
export default function Page() { return <Contact/>; }
