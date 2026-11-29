'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {mediaUrl} from '../lib/media';
const BUNDLED='/media/hero-loop-v36.mp4';
const WEBM='/media/hero-loop-v36.webm';
function resolveVideo(input){
 const raw=mediaUrl(input);
 if(!raw||/(?:^|\/)(?:src\/assets\/)?(?:bg-video|background-video)\.mp4(?:\?|$)/i.test(raw))return BUNDLED;
 return raw;
}
/** Decorative background: no pause button, timers or scroll observers that stop it.
 * Browsers still control autoplay (e.g. iOS Low Power Mode). A gesture retries it.
 * Never repeatedly reload a broken source or start an unbounded network retry loop.
 */
export default function HeroBackground({poster,src='/media/bg-video.mp4'}){
 const videoRef=useRef(null),attempting=useRef(null),failedSources=useRef(new Set());
 const [source,setSource]=useState(()=>resolveVideo(src)),[failed,setFailed]=useState(false);
 const play=useCallback(()=>{
  const video=videoRef.current;
  if(!video||document.hidden||attempting.current===video)return;
  video.defaultMuted=true;video.muted=true;video.playsInline=true;video.loop=true;
  if(!video.paused)return;
  attempting.current=video;
  Promise.resolve(video.play()).catch(()=>{/* Retry on canplay/pageshow/gesture; retain poster. */})
   .finally(()=>{if(attempting.current===video)attempting.current=null;});
 },[]);
 useEffect(()=>{failedSources.current.clear();setSource(resolveVideo(src));setFailed(false);},[src]);
 useEffect(()=>{
  const visibility=()=>{if(!document.hidden)play();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pageshow',play);
  window.addEventListener('pointerdown',play,{passive:true});
  window.addEventListener('keydown',play);
  const watchdog=window.setInterval(play,4000);
  play();
  return()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pageshow',play);window.removeEventListener('pointerdown',play);window.removeEventListener('keydown',play);window.clearInterval(watchdog);};
 },[play]);
 useEffect(()=>{attempting.current=null;play();},[source,failed,play]);
 function handleError(){
  failedSources.current.add(source);
  const next=[BUNDLED,WEBM].find(item=>!failedSources.current.has(item));
  if(next)setSource(next);else setFailed(true);
 }
 return failed?<img className="hero-background" src={poster} alt="" aria-hidden="true"/>:
  <video key={source} ref={videoRef} className="hero-background" src={source} autoPlay loop muted playsInline
   preload="auto" poster={poster} aria-hidden="true" tabIndex={-1} disablePictureInPicture
   onLoadedMetadata={play} onLoadedData={play} onCanPlay={play} onPause={play} onEnded={play} onError={handleError}/>;
}
