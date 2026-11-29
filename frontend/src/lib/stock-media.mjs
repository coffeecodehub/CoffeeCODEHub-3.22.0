// Original service-specific UI motion studies, bundled H.264 MP4s with local posters.
// Not stock recordings or claims of delivered client work. No external source links/CDN requests.
const make=(key,description)=>({key,provider:'CoffeeCODEHub original UI motion study',description,
 remoteUrl:`/assets/videos/${key}.mp4?v=314`,localUrl:`/assets/videos/${key}.mp4?v=314`,poster:`/assets/videos/${key}.jpg?v=314`});
export const STOCK_MEDIA={
 web:make('web','Responsive website layout and mobile adaptation'),
 software:make('software','Application code and validation workflow'),
 mobile:make('mobile','Mobile app screens and navigation'),
 design:make('design','Wireframe to interface prototype'),
 wordpress:make('wordpress','Content editing and publishing workflow'),
 commerce:make('commerce','Product catalogue, cart and checkout flow'),
 marketing:make('marketing','Social content scheduling and campaign workflow'),
 branding:make('branding','Colour palette, typography and visual identity'),
 teamwork:make('teamwork','Collaborative delivery board and task movement'),
 seo:make('seo','Search preview, page metadata and technical checks'),
 video:make('video','Video editing timeline, transitions and audio tracks')
};
const serviceClip=(key,description)=>({key,provider:'CoffeeCODEHub local demonstration',description,localUrl:`/assets/videos/requested/${key}.mp4`,poster:`/assets/videos/requested/${key}.jpg`});
export const SERVICE_MEDIA={
 web:serviceClip('website','Responsive website journey'),
 mobile:serviceClip('app','Mobile application navigation'),
 marketing:serviceClip('social','Social content planning and reporting'),
 design:serviceClip('uiux','Wireframe to interface design'),
 video:serviceClip('editing','Video timeline and edit preview'),
 seo:serviceClip('seo','Search and page optimization preview')
};
export function serviceMediaFor(service={}){
 const text=`${service.slug||''} ${service.title||''}`.toLowerCase();
 if(/video|editing|reels?|animation/.test(text))return SERVICE_MEDIA.video;
 if(/\bseo\b|\bgeo\b|search.engine|generative.engine/.test(text))return SERVICE_MEDIA.seo;
 if(/social|marketing|advertising/.test(text))return SERVICE_MEDIA.marketing;
 if(/ui.?ux|ux.?ui|\bui\b|\bux\b|figma|wireframe/.test(text))return SERVICE_MEDIA.design;
 if(/mobile|android|ios|flutter|app-development|\bapp development\b/.test(text))return SERVICE_MEDIA.mobile;
 return SERVICE_MEDIA.web;
}
export function stockAssetForUrl(url){const value=String(url||'').split('?')[0];return [...Object.values(SERVICE_MEDIA),...Object.values(STOCK_MEDIA)].find(asset=>value===asset.localUrl.split('?')[0]||value===`/media/stock/${asset.key}.mp4`);}
export async function cachedVideoUrl(asset){return asset?.localUrl||'';}
