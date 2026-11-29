import Review from '../../../src/Review';
import { pageMetadata } from '../../../src/lib/metadata';
import { publicData } from '../../../src/lib/server-data';
export const metadata = pageMetadata("Client Reviews", "Read client experiences and share feedback about websites, apps and digital work delivered by CoffeeCODEHub.", '/review');
export const revalidate = 5;
export default async function Page() { const result = await publicData('/reviews'); return <Review initialReviews={result.data}/>; }
