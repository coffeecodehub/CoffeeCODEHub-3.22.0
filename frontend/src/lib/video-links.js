/** Only known official embed URL shapes are accepted; never insert arbitrary HTML. */
export function videoEmbed(value){
 try{
  const u=new URL(String(value||''));if(u.protocol!=='https:')return '';
  const host=u.hostname.toLowerCase();
  if(['instagram.com','www.instagram.com'].includes(host)){
   const match=u.pathname.match(/^\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)\/?(?:embed\/?)?$/);return match?`https://www.instagram.com/p/${match[1]}/embed/`:'';
  }
  if(['linkedin.com','www.linkedin.com','pk.linkedin.com'].includes(host)){
   const urn=decodeURIComponent(u.pathname).match(/urn:li:(share|ugcPost|activity):(\d+)/);
   if(urn)return `https://www.linkedin.com/embed/feed/update/urn:li:${urn[1]}:${urn[2]}`;
   const activity=u.pathname.match(/[-_]activity-(\d+)(?:-|\/|$)/);return activity?`https://www.linkedin.com/embed/feed/update/urn:li:activity:${activity[1]}`:'';
  }
  return '';
 }catch{return '';}
}
export function socialProfile(value,platform,fallback=''){
 try{const u=new URL(value);if(u.protocol==='https:'&&(u.hostname===`${platform}.com`||u.hostname.endsWith(`.${platform}.com`)))return u.href;}catch{}return fallback;
}
