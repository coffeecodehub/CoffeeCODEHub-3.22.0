import Team from '../../../src/Team';
import { pageMetadata } from '../../../src/lib/metadata';
import { publicData } from '../../../src/lib/server-data';
export const metadata = pageMetadata("Meet Our Team", "Meet the people behind CoffeeCODEHub and apply to join our team as an employee or intern.", '/team');
export const revalidate = 5;
export default async function Page() { const result = await publicData('/team?active=true'); return <Team initialTeam={result.data}/>; }
