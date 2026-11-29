'use client';
import BackButton from './BackButton';
export default function PageBanner({label, title, description}) {return (
  <section className="page-banner relative overflow-hidden bg-[#081433] text-white">
    <div className="page-glow page-glow-one"/><div className="page-glow page-glow-two"/>
    <div className="relative z-10 max-w-7xl mx-auto px-5 lg:px-8 py-16 lg:py-24">
      <div className="page-banner-toolbar"><BackButton light className="page-banner-back"/><p className="eyebrow eyebrow-on-dark"><span className="eyebrow-dot"/>{label}</p></div>
      <h1 className="mt-5 max-w-4xl text-4xl md:text-6xl lg:text-7xl font-black tracking-[-.055em] leading-[1.06]">{title}</h1>
      {description && <p className="mt-6 max-w-2xl text-lg leading-8 text-[#c4cee8]">{description}</p>}
    </div>
  </section>);
}
