const variantFor = service => {
 const text=`${service?.title||''} ${service?.slug||''} ${service?.category||''}`.toLowerCase();
 if(/mobile|app development/.test(text))return 'mobile';
 if(/design|brand|ui|ux/.test(text))return 'design';
 if(/market|seo|analytic/.test(text))return 'growth';
 if(/ai|automation|iot/.test(text))return 'network';
 return 'code';
};
export default function ServiceMotion({service}){
 return <div className={`service-motion service-motion-${variantFor(service)}`} aria-hidden="true">{[0,1,2,3,4].map(i=><i key={i} style={{'--motion-index':i}}/>)}</div>;
}
