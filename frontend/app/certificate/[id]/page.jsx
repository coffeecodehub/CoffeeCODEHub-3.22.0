import CertificatePage from '../../../src/CertificatePage';
export const metadata = { title: 'Certificate verification | CoffeeCODEHub', robots: { index:false, follow:false } };
export default async function Page({params}) { const {id} = await params; return <CertificatePage id={id}/>; }
