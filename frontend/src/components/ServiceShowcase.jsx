"use client";
import {sceneFor} from './ServiceScene';
import LoopVideo from './LoopVideo';
/** Original rendered product-motion demos, not generated client case studies.
 * Visible loops run continuously; browser policy remains the final authority.
 * Owner requested no play/pause/source controls on decorative service covers. */
export default function ServiceShowcase({service,compact=false}){
 const type=sceneFor(service);
 return <div className={`cch-service-showcase cch-studio-showcase ${compact?'cch-service-showcase-compact':''}`}>
  <LoopVideo asset={{key:`studio-${type}`,localUrl:`/assets/videos/studio-v318/${type}.mp4`,poster:`/assets/videos/studio-v318/${type}.jpg`}} title={service?.title||'Service'}/>
  <span className="sr-only">Animated {service?.title||'service'} interface concept. Illustration, not a customer result.</span>
 </div>;
}
