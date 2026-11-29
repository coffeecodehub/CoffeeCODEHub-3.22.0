import {replyRequestId} from './reply-requests.mjs';

export const EMPTY_SALES_GOAL = Object.freeze({
  goal:'', city:'', industry:'', serviceSlug:'', limit:'', maxProspects:'',
  cadence:'', minScore:'', language:'en', enrollmentMode:'review'
});

// Only fields the owner can review are submitted; a parsed model response is never an action.
export function salesGoalInput(form) {
  const input={goal:String(form.goal||'').trim()};
  if(input.goal.length<8)throw new Error('Describe the businesses and service you want to research.');
  if(input.goal.length>1200)throw new Error('Keep your goal under 1,200 characters.');
  for(const key of ['city','industry','serviceSlug','cadence','language','enrollmentMode']) {
    if(typeof form[key]==='string'&&form[key].trim())input[key]=form[key].trim();
  }
  for(const [key,min,max] of [['limit',1,20],['maxProspects',1,100],['minScore',0,100]]) {
    if(form[key]!==''&&form[key]!==undefined&&form[key]!==null) {
      const value=Number(form[key]);
      if(!Number.isInteger(value)||value<min||value>max)throw new Error(`${key==='limit'?'Businesses per batch':key==='maxProspects'?'Total businesses':'Minimum research score'} must be a whole number from ${min} to ${max}.`);
      input[key]=value;
    }
  }
  if(input.limit&&input.maxProspects&&input.limit>input.maxProspects)throw new Error('The batch size cannot exceed the total business limit.');
  if(input.enrollmentMode==='approved-template'&&input.language&&input.language!=='en')throw new Error('Automatic template enrollment currently supports English. Use message review for another draft language.');
  return input;
}

export function validCount(value) {
  return Number.isSafeInteger(value)&&value>=0?value:null;
}

export function countText(value) {
  const count=validCount(value);
  return count===null?'—':count.toLocaleString('en');
}

export function dateText(value) {
  if(!value)return 'Not recorded';
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date.toLocaleString():'Not recorded';
}

export function workerText(value) {
  if(value===true)return 'Configured';
  if(value===false)return 'Off';
  if(typeof value==='string'&&value.trim())return value.trim();
  if(value&&typeof value==='object')return String(value.status||value.mode||'Unknown');
  return 'Unknown';
}

export function missionTitle(mission) {
  return mission?.name||mission?.plan?.name||'Research mission';
}

// Next steps use observed backend state. No approval, delivery or progress is invented.
export function nextSalesStep(state) {
  if(!state)return {key:'loading',title:'Read your sales workspace',detail:'The agent status is being checked.',action:'refresh',label:'Refresh status'};
  const ready=state.readiness||{},missions=Array.isArray(state.missions)?state.missions:[],summary=state.summary||{};
  if(validCount(summary.needsAttention)>0||(Array.isArray(state.attention)&&state.attention.length))return {key:'attention',title:'Review items that need your decision',detail:'Check the reported exceptions before continuing the affected work.',action:'attention',label:'Review attention items'};
  if(ready.researchEnabled===false)return {key:'research-disabled',title:'Enable research on the backend',detail:'Public business research is currently disabled. Your saved plans can still be reviewed.',action:'setup',label:'Open setup checks'};
  if(!missions.length)return {key:'goal',title:'Give the agent a sales goal',detail:'Describe the businesses, location and CoffeeCODEHub service. You can review the plan before research starts.',action:'goal',label:'Write a goal'};
  if(missions.some(m=>m.status==='running')) {
    const configured=workerText(ready.researchWorker).toLowerCase();
    if(['off','disabled','false'].includes(configured))return {key:'worker-off',title:'Start the research worker',detail:'A mission is running, but the configured research worker is off. Open setup to finish the runtime configuration.',action:'setup',label:'Open setup checks'};
    return {key:'running',title:'Monitor the current research',detail:'Open a mission to see businesses, evidence, drafts and held contacts. Sending follows its own approved policy.',action:'missions',label:'View missions'};
  }
  if(validCount(summary.drafts)>0)return {key:'drafts',title:'Review the prepared outreach',detail:'Research scores describe the available evidence. Contact permission and message approval are checked separately.',action:'drafts',label:'Open draft review'};
  if(missions.some(m=>m.status==='paused'))return {key:'paused',title:'Continue a paused mission when ready',detail:'Open the mission, review its current state and choose Resume research.',action:'missions',label:'View paused missions'};
  return {key:'new-goal',title:'Review the results or plan another goal',detail:'Finished research stays available in your mission history.',action:'goal',label:'Plan another goal'};
}

export function outreachStatus(ready={}) {
  if(ready.mode==='simulation')return {label:'Simulation',detail:'Live sending is disabled in this mode.',tone:'neutral'};
  if(ready.mode!=='live')return {label:'Not verified',detail:'Live sending configuration has not been confirmed.',tone:'neutral'};
  if(ready.liveTransportAllowed!==true)return {label:'Transport locked',detail:'The backend has not enabled live sending.',tone:'neutral'};
  if(ready.googleConnected!==true)return {label:'Connect mailbox',detail:'No connected Google account is reported.',tone:'attention'};
  if(ready.paused===true)return {label:'Paused',detail:'Automated outreach is paused.',tone:'neutral'};
  if(ready.policyApproved!==true)return {label:'Review sending rules',detail:'The current global sending policy is not approved.',tone:'attention'};
  const worker=workerText(ready.mailWorker).toLowerCase();
  if(['off','disabled','false'].includes(worker))return {label:'Worker off',detail:'Approved outreach still needs a running worker or scheduled job.',tone:'attention'};
  return {label:'Policy approved',detail:'Eligible messages remain subject to campaign approval, sending hours and limits. Check Activity for actual outcomes.',tone:'ready'};
}

export function createReadSequence() {
  let sequence=0;
  return {begin:()=>++sequence,current:token=>token===sequence,invalidate:()=>{sequence++;}};
}

const REQUEST_STORE='cch_sales_mission_requests_v1';
export function createMissionRequests(storage,makeId=replyRequestId) {
  const requests=new Map();
  try {
    const saved=JSON.parse(storage?.getItem(REQUEST_STORE)||'[]');
    if(Array.isArray(saved))for(const entry of saved.slice(-20))if(Array.isArray(entry)&&typeof entry[0]==='string'&&entry[0].length<=160&&/^[A-Za-z0-9-]{16,100}$/.test(entry[1]))requests.set(entry[0],entry[1]);
  }catch{}
  function persist(){try{storage?.setItem(REQUEST_STORE,JSON.stringify([...requests].slice(-20)));}catch{}}
  return {
    get(fingerprint) {
      if(typeof fingerprint!=='string'||!fingerprint||fingerprint.length>160)throw new Error('Review a valid plan before starting.');
      if(!requests.has(fingerprint)){requests.set(fingerprint,makeId());persist();}
      return requests.get(fingerprint);
    },
    confirmed(fingerprint,requestId) {
      if(requests.get(fingerprint)===requestId){requests.delete(fingerprint);persist();}
    }
  };
}

export function optionLabel(options,key,value) {
  const list=Array.isArray(options?.[key])?options[key]:[];
  const item=list.find(option=>(option.key||option.slug)===value);
  return item?.label||item?.title||value||'Not selected';
}
