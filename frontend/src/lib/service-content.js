import catalog from './service-catalog.json';
// Helpful starting copy for unchanged legacy services; not a claim of completed client work.
// Admin-authored sections take precedence. Each entry describes scope that can be discussed,
// not a guaranteed deliverable or ranking claim.
const details={
 'web-development':[
  ['Websites that explain your value','A business site needs clear navigation, readable content and pages that help visitors complete their next step. We can plan service pages, contact journeys, and mobile-friendly interactions around real customer questions.'],
  ['Performance, accessibility and handover','Page structure, image optimization, semantic markup and search-friendly metadata matter alongside visual quality. Scope reviews cover responsive behavior, forms and the way your team will update content after launch.']],
 'software-development':[
  ['Software around your workflows','Custom portals and dashboards can help manage records, approvals, team roles and recurring tasks. We discuss users, permissions, reporting needs and existing systems before defining the first release.'],
  ['Reliable data and integrations','We consider database structure, API contracts, error handling, authentication and documentation. Integrations and long-term maintenance are defined explicitly in the project scope.']],
 'mobile-app-development':[
  ['An app people can navigate','Mobile products benefit from short task flows, clear feedback, accessible controls and a consistent experience across common device sizes. The right platform depends on device needs and your release goals.'],
  ['Connected services and release planning','We can discuss secure sign-in, notifications, backend APIs and administration features. Testing and store-submission preparation are planned alongside development rather than left until the final day.']],
 'ui-ux-design':[
  ['Research, journeys and prototypes','Good product design begins by understanding the user task. Wireframes, user flows and clickable prototypes help assess information architecture before development.'],
  ['A consistent design system','Typography, spacing, color, accessible states and reusable components create a coherent experience. Handover can include annotated designs and interaction guidance as agreed.']],
 'wordpress-development':[
  ['Publishing without friction','A WordPress website can help a business manage pages, articles and basic site content. Planning covers page templates, editor roles, content ownership and reasonable plugin choices.'],
  ['Performance and responsible maintenance','Updates, backups, access controls and compatibility checks should be part of the operating plan. Hosting, paid plugins and future support are agreed separately.']],
 'ecommerce-development':[
  ['From product discovery to checkout','Online stores need understandable categories, accurate product details, sensible filtering and a transparent purchase flow. We discuss customer journeys, payments and order handling before implementation.'],
  ['Inventory, operations and growth','Store administration, shipping workflows, returns information and analytics should reflect the business process. Third-party charges and fulfillment commitments are confirmed during scoping.']],
 'digital-marketing':[
  ['Reach people looking for your services','Relevant campaigns begin with the audience, offer, landing pages and measurement goals. Content planning and search-intent research help connect visitor questions with useful information.'],
  ['Measure and refine','Analytics, campaign reporting and testing can guide changes. Advertising spend and rankings vary; responsible marketing avoids guaranteed leads or placement claims.']],
 'branding-strategy':[
  ['A consistent, recognizable identity','A clear brand direction connects purpose, audience, tone of voice, visual elements and real usage contexts. The goal is clarity and recognition, not decoration alone.'],
  ['Practical brand handover','Logo usage, typography, colors, templates and concise guidelines help teams apply an identity consistently across a website, social posts and documents.']]
};
export function defaultServiceSections(service={}){
 const slug=String(service.slug||'');
 const entries=details[slug]||[
  ['Your goals shape the solution','We first explore your business goals, users and required capabilities so the scope stays practical and measurable.'],
  ['A clear delivery approach','Work can be planned around milestones, review points, accessible interfaces and a documented handover appropriate to the agreed scope.']
 ];
 return entries.map(([title,description],displayOrder)=>({title,description,displayOrder,layout:displayOrder%2?'image-left':'image-right',isPublished:true}));
}

const serviceKey=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function serviceDefinition(value={}) {
 const x=typeof value==='string'?{slug:value}:value;
 return catalog.find(s=>[s.slug,s.key,...s.aliases,serviceKey(s.title)].some(a=>a===serviceKey(x.slug)||a===serviceKey(x.title)||a===serviceKey(x.key)));
}
export function completeService(service={}) {
 const base=serviceDefinition(service);if(!base)return service;
 const out={...base,...service,title:base.title,iconIdentifier:base.iconIdentifier};
 for(const k of ['shortDescription','fullDescription','timeline','timelineNote'])if(!String(out[k]||'').trim())out[k]=base[k];
 for(const k of ['keyFeatures','technologies','process','deliverables','faq'])if(!Array.isArray(out[k])||!out[k].length)out[k]=base[k];
 return out;
}
export function completeServiceList(rows=null) {
 const source=Array.isArray(rows)?rows:catalog;
 return source.filter(row=>row&&row.isActive!==false).map(completeService);
}
export function serviceSelectionKey(service={}) {
 return String(service._id||service.slug||service.key||'');
}
