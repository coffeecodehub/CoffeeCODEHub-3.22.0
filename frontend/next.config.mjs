/** @type {import('next').NextConfig} */
const nextConfig={
 reactStrictMode:true,poweredByHeader:false,devIndicators:false,
 async headers(){return [
  {source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Frame-Options',value:'SAMEORIGIN'}]},
  {source:'/application/:path*',headers:[{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Cache-Control',value:'private, no-store'}]},
  {source:'/assets/videos/:path*',headers:[{key:'Cache-Control',value:'public, max-age=3600, must-revalidate'}]},
  {source:'/brand/:path*',headers:[{key:'Cache-Control',value:'public, max-age=86400'}]},
 ];}
};
export default nextConfig;
