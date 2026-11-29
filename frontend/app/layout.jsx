import './globals.css';
import NavigationHistory from '../src/components/NavigationHistory';
import './certificate.css';
import './refinements.css';
import './service-motion.css';
import { SITE_URL, pageMetadata } from '../src/lib/metadata';
export const metadata = {
  metadataBase: new URL(SITE_URL),
  ...pageMetadata('CoffeeCODEHub — Web, Apps & Digital Experiences', 'CoffeeCODEHub designs and develops websites, custom software, mobile apps and digital experiences for growing businesses.'),
  icons: { icon: '/brand/favicon-v37.png', apple: '/brand/apple-touch-icon-v37.png' },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b1220' };
export default function RootLayout({ children }) { return <html lang="en"><body><NavigationHistory/>{children}</body></html>; }
