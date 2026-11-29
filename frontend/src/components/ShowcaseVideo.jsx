'use client';
// Compatibility wrapper for uploaded media; all current galleries use the same looping player.
import LoopVideo from './LoopVideo';
export default function ShowcaseVideo({src,poster,title}){return <LoopVideo src={src} poster={poster} title={title}/>;}
