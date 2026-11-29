export const ABOUT_DEFAULTS={
 heading:'A creative technology partner. From first idea to everyday use.',
 description:'CoffeeCODEHub brings product thinking, design and development together to help businesses build clear, useful digital experiences.',
 story:'CoffeeCODEHub is a technology and creative team based in Pakistan. We work on websites, web platforms, mobile experiences and custom software, with the same starting point for every project: understanding the problem before choosing the technology. A good product should help a customer complete a task, help a team work more clearly, or make a business easier to run.',
 storySecondary:'Our approach connects the visible experience with the system behind it. That means considering navigation, content and visual identity alongside data, integrations, admin controls and handover. Instead of adding features for the sake of it, we help define a practical first version, agree on priorities and improve the product through focused feedback.',
 mission:'Our purpose is to make useful technology more approachable. We translate business needs into a clear scope, understandable decisions and digital experiences that people can use with confidence. The goal is not simply to put something online, but to give it a meaningful role in the business.',
 delivery:'We build responsive websites, e-commerce experiences, mobile interfaces and business applications. UI/UX design, branding and content can support the same project where needed. Each engagement begins with an agreed scope, so the deliverables, responsibilities and boundaries are clear before development starts.',
 collaboration:'Clients should understand what is happening without needing to read the code. We agree on priorities and review points, share work in progress and raise questions early. Feedback is recorded against the agreed scope, while new ideas are discussed openly rather than becoming unexpected changes at the end.',
 support:'Launch is a handover, not a mystery. We agree on the source files, access, training and documentation that are part of the project. Maintenance, hosting, third-party fees and future enhancements are discussed separately, so both sides know what support includes and what needs a new agreement.',
 approachTitle:'A clear path from idea to launch.',
 approachDescription:'Every project is different, but the working process should stay understandable. We organize delivery around decisions, reviews and practical milestones rather than leaving everything until the final reveal.',
 valuesIntro:'We value clarity, care and ownership. Those principles guide how we communicate, how we design and how we handle the work that is easy to overlook.',
 handoverIntro:'Deliverables are agreed for each project. Depending on the scope, your handover can include:',
 process:[
  {title:'Understand & define',description:'We discuss your audience, current challenges, goals and constraints. Together we define the essential features, content responsibilities and a practical delivery plan.'},
  {title:'Design & validate',description:'We turn the brief into flows, layouts and a visual direction. Reviewing the experience before implementation helps surface questions while changes are still easier to make.'},
  {title:'Build & review',description:'We implement the agreed experience and supporting functionality, then review the work in manageable stages. Usability, responsiveness and error handling remain part of the discussion.'},
  {title:'Launch & hand over',description:'We check the agreed journeys, prepare deployment and document access and ownership. Any ongoing maintenance or next-phase work is scoped clearly with you.'}
 ],
 deliverables:['Responsive screens and approved interface designs','The agreed frontend, backend and admin functionality','Project source code and repository handover as agreed','Deployment guidance and environment configuration notes','A practical walkthrough of content and admin tools','An agreed issue list, support scope and next-step recommendations'],
 faqs:[
  {question:'Can you improve an existing website without changing its design?',answer:'Yes. We can review the current experience and focus the scope on performance, usability, functionality or content. Any visual changes should be discussed and approved rather than introduced unexpectedly.'},
  {question:'Do we need a complete specification before getting in touch?',answer:'No. Start with the business problem, the people who will use the product and the outcome you need. We can help turn an early idea into a practical brief, while identifying decisions that still need your input.'},
  {question:'How are timelines and budgets agreed?',answer:'They depend on the scope, integrations, content readiness and review process. We define milestones and responsibilities before making a commitment, and discuss changes when the agreed scope changes.'},
  {question:'What happens after launch?',answer:'The handover and support arrangements are agreed as part of the project. Further features, hosting, ongoing maintenance and third-party services are considered explicitly; they are not assumed to be included indefinitely.'}
 ]
};
export function aboutContent(input={}){const result={...ABOUT_DEFAULTS};for(const [key,value] of Object.entries(input||{})){if(typeof value==='string'&&value.trim())result[key]=value;else if(Array.isArray(value))result[key]=value;}return result;}
// Compatibility export for the existing media editor. Default clips are bundled decorative motion previews, not client footage.
export const BUNDLED_MEDIA=[
  {
    "title": "Design in practice",
    "description": "Digital tools supporting a clear visual direction.",
    "type": "video",
    "url": "/assets/videos/design.mp4",
    "poster": "/assets/videos/design.jpg",
    "assetKey": "design",
    "placement": "about",
    "isPublished": true,
    "isStock": false
  },
  {
    "title": "Engineering in focus",
    "description": "The development work behind a useful digital product.",
    "type": "video",
    "url": "/assets/videos/software.mp4",
    "poster": "/assets/videos/software.jpg",
    "assetKey": "software",
    "placement": "about",
    "isPublished": true,
    "isStock": false
  },
  {
    "title": "Working together",
    "description": "Reviewing ideas, discussing trade-offs and solving problems together.",
    "type": "video",
    "url": "/assets/videos/teamwork.mp4",
    "poster": "/assets/videos/teamwork.jpg",
    "assetKey": "teamwork",
    "placement": "about",
    "isPublished": true,
    "isStock": false
  }
];
export const MEDIA_DEFAULTS={heading:'A closer look at the work behind a product.',description:'Design, engineering and collaboration in motion.',instagramUrl:'',linkedinUrl:'',showDefaultVideos:true,items:[]};
export function showcaseItems(data={},placement='about'){
 const configured=Array.isArray(data.items)?data.items:[];
 // Explicit unpublished/custom items are respected. Default media is hosted locally.
 const legacy=/\/(?:studio-process|commerce-preview|mobile-preview)-v38\.mp4(?:\?|$)/;
 // Replace only the rejected illustrative defaults; never overwrite custom or unpublished content.
 const oldIds={'16328807':'design','13522186':'software','8632606':'teamwork'};
 const adjusted=configured.map((item,i)=>{
  if(legacy.test(item.url||''))return {...BUNDLED_MEDIA[i%BUNDLED_MEDIA.length],isPublished:item.isPublished,placement:item.placement||'about'};
  const id=Object.keys(oldIds).find(id=>(item.url||'').includes(`/video-files/${id}/`));
  return id?{...item,type:'video',url:`/assets/videos/${oldIds[id]}.mp4`,poster:`/assets/videos/${oldIds[id]}.jpg`}:item;
 });
 const source=adjusted.length?adjusted:data.showDefaultVideos===false?[]:BUNDLED_MEDIA;
 return source.filter(x=>x.isPublished!==false&&(x.placement==='both'||!x.placement||x.placement===placement)&&x.url);
}

