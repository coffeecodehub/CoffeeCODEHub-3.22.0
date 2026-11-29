export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://coffeecodehub.com').replace(/\/+$/, '');
export function pageMetadata(title, description, path = '/', image = '/brand/social-card-v37.png', type = 'website') {
  const fullTitle = title.includes('CoffeeCODEHub') ? title : `${title} | CoffeeCODEHub`;
  return { title: { absolute: fullTitle }, description, alternates: { canonical: path },
    openGraph: { title: fullTitle, description, url: path, type, siteName: 'CoffeeCODEHub', images: [{ url: image || '/brand/social-card-v37.png' }] },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [image || '/brand/social-card-v37.png'] } };
}
export function safeJsonLd(data) { return JSON.stringify(data).replace(/</g, '\\u003c'); }
