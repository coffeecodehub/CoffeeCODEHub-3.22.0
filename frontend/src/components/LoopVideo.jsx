'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {stockAssetForUrl} from '../lib/stock-media.mjs';

/** Decorative service footage. Muted + playsInline are required for normal autoplay.
 * The owner explicitly wants these loops to autoplay, including when the OS has
 * prefers-reduced-motion set. No play button, source link, or native controls.
 * Browsers still have the final say: retry on a real user gesture, otherwise keep
 * the local poster. Public media is not protected from downloading by this UI.
 */
export default function LoopVideo({asset,src,poster,title}){
 const resolved=asset||stockAssetForUrl(src);
 const source=resolved?.localUrl||src||'';
 const [attached,setAttached]=useState(false);
 const shell=useRef(null),ref=useRef(null),visible=useRef(false),active=useRef(false);
 const epoch=useRef(0),pending=useRef(null),reloads=useRef(0),retryAt=useRef(0);
 const play=useCallback(()=>{
  const video=ref.current;
  if(!active.current||!video||!visible.current||document.hidden||!video.getAttribute('src'))return;
  video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=true;
  if(video.error){
   if(reloads.current>=2||Date.now()<retryAt.current)return;
   reloads.current++;retryAt.current=Date.now()+10000;pending.current=null;
   video.load();return;
  }
  if(!video.paused)return;
  if(pending.current&&Date.now()-pending.current.at<10000)return;
  const attempt={at:Date.now(),epoch:epoch.current};pending.current=attempt;
  Promise.resolve(video.play()).then(()=>{
   if(active.current&&attempt.epoch===epoch.current&&shell.current)shell.current.dataset.playback='playing';
  }).catch(error=>{
   if(active.current&&attempt.epoch===epoch.current&&shell.current)shell.current.dataset.playback=error?.name==='NotAllowedError'?'blocked':'waiting';
  }).finally(()=>{if(pending.current===attempt)pending.current=null;});
 },[]);
 useEffect(()=>{
  const video=ref.current,element=shell.current;
  active.current=true;epoch.current++;pending.current=null;reloads.current=0;retryAt.current=0;
  if(element)element.dataset.playback='loading';
  const check=()=>{
   if(!element)return;
   const box=element.getBoundingClientRect();
   visible.current=box.width>0&&box.height>0&&box.bottom>0&&box.top<window.innerHeight;
   if(visible.current){setAttached(true);play();}else video?.pause();
  };
  check();
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
   visible.current=entries[0]?.isIntersecting===true;
   if(visible.current){setAttached(true);play();}else video?.pause();
  },{threshold:0.01}):null;
  if(observer&&element)observer.observe(element);
  else window.addEventListener('scroll',check,{passive:true});
  const visibility=()=>{if(document.hidden)video?.pause();else{check();play();}};
  const gesture=()=>{retryAt.current=0;play();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pageshow',visibility);
  window.addEventListener('pointerdown',gesture,{passive:true});
  window.addEventListener('keydown',gesture);
  const watch=window.setInterval(play,2500);
  return()=>{
   active.current=false;epoch.current++;visible.current=false;pending.current=null;
   observer?.disconnect();window.removeEventListener('scroll',check);
   document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pageshow',visibility);
   window.removeEventListener('pointerdown',gesture);window.removeEventListener('keydown',gesture);
   window.clearInterval(watch);video?.pause();
  };
 },[source,play]);
 useEffect(()=>{pending.current=null;play();},[source,attached,play]);
 const failed=()=>{pending.current=null;retryAt.current=Date.now()+10000;if(shell.current)shell.current.dataset.playback='poster';};
 return <div ref={shell} className="loop-video-shell" data-stock-key={resolved?.key||undefined} onContextMenu={e=>e.preventDefault()}>
  <video key={source} ref={ref} src={attached?source:undefined} poster={poster||resolved?.poster||undefined} autoPlay muted loop playsInline preload="auto" aria-hidden="true" controlsList="nodownload nofullscreen noremoteplayback" disableRemotePlayback disablePictureInPicture tabIndex={-1} style={{pointerEvents:'none'}}
   onLoadedMetadata={play} onLoadedData={play} onCanPlay={play} onPause={play} onEnded={play} onError={failed}/>
 </div>;
}
