import { mediaUrl } from './media';
export const BRAND_LOGO = '/brand/coffeecodehub-wordmark-v37.png';
export const BRAND_MARK = '/brand/favicon-v37.png';
export const BRAND_STAMP = '/brand/coffeecodehub-stamp-v37.png';
const bundledLegacy = /(?:^|\/)coffeecodehub-wordmark(?:-v3[456])?\.(?:svg|png)(?:[?#]|$)/i;
const legacy = /(?:^|\/)(?:logo(?:-transparent)?|coffeecodehub-(?:logo(?:-new)?|brand-original)|certificate-wordmark)\.png(?:\?|$)/i;
export function brandLogo(value) { return value && !bundledLegacy.test(value) && !legacy.test(value) ? mediaUrl(value) : BRAND_LOGO; }
export function heroImage(value) { return value && !/\/media\/pic\d+\.(png|webp)(?:\?|$)/i.test(value) ? mediaUrl(value) : '/brand/digital-studio.svg'; }
