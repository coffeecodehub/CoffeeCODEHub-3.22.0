'use client';
import Link from './components/RouterLink';
import {FiArrowUpRight,FiMail,FiMapPin,FiPhone} from 'react-icons/fi';
import SocialLinks from './components/SocialLinks';
import {useSite} from './context/useSite';
import {brandLogo} from './lib/brand';
export default function Footer(){
 const {site}=useSite();
 const address=site.address||'Pakistan';
 const mapUrl=site.mapUrl||`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
 const links=[['About us','/about'],['What we do','/services'],['Our work','/projects'],['Blog & insights','/blog'],['Our team','/team'],...(site.featureFlags?.certificatePortalEnabled===true?[['Apply for certificate','/application']]:[]),['Client reviews','/review']];
 return <footer className="site-footer text-white"><div className="mx-auto max-w-7xl px-5 lg:px-8 pt-20 pb-12">
   <div className="grid lg:grid-cols-[1.35fr_.7fr_.8fr] gap-12 lg:gap-16">
    <div><Link to="/" className="footer-logo-wrap" aria-label="CoffeeCODEHub home"><img src={brandLogo(site.logo)} alt="CoffeeCODEHub" width="760" height="144" className="w-[225px] h-auto"/></Link><p className="mt-7 max-w-sm text-[#a9b8d6] leading-8">{site.footerDescription||'Modern websites, innovative software, mobile experiences and digital solutions that help businesses move forward.'}</p><SocialLinks socialLinks={site.socialLinks} className="mt-6" itemClassName="border-white/10 bg-white/5 text-[#d8e3fa] hover:text-white hover:border-[#6d7aff]"/></div>
    <div><h3 className="footer-title">Explore</h3><div className="mt-7 grid gap-3">{links.map(([name,href])=><Link key={href} to={href} className="footer-link">{name}</Link>)}</div></div>
    <div><h3 className="footer-title">Get in touch</h3><div className="mt-7 space-y-5"><a className="footer-contact" href={`mailto:${site.email||'coffeecodehub@gmail.com'}`}><FiMail className="mt-1 shrink-0 text-[#6daeff]"/><span className="break-all">{site.email||'coffeecodehub@gmail.com'}</span></a>{site.phone&&<a className="footer-contact" href={`tel:${site.phone.replace(/[^\d+]/g,'')}`}><FiPhone className="mt-1 shrink-0 text-[#6daeff]"/>{site.phone}</a>}<a href={mapUrl} target="_blank" rel="noreferrer" className="footer-contact"><FiMapPin className="mt-1 shrink-0 text-[#6daeff]"/>{address}</a></div><Link to="/contact" className="mt-8 inline-flex gap-2 items-center font-bold text-white">Start a conversation <FiArrowUpRight/></Link></div>
   </div>
   <div className="mt-16 pt-7 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#91a0c0]"><p>{site.copyrightText||`© ${new Date().getFullYear()} CoffeeCODEHub. All rights reserved.`}</p><p>Built with thought. Brewed with code.</p></div>
 </div></footer>;
}
