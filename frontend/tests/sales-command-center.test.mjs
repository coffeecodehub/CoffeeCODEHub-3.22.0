import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY_SALES_GOAL,salesGoalInput,validCount,countText,workerText,nextSalesStep,outreachStatus,createReadSequence,createMissionRequests,optionLabel} from '../src/lib/sales-command-center.mjs';

function form(values={}){return {...EMPTY_SALES_GOAL,goal:'Research restaurant websites in Lahore',...values};}
function storageFixture(){const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};}
function requestIds(){let number=0;return ()=>`mission-request-${String(++number).padStart(8,'0')}`;}

test('goal entry leaves unselected targets absent so the planner can resolve them',()=>{
  const input=salesGoalInput(form());
  assert.equal(input.goal,'Research restaurant websites in Lahore');
  for(const key of ['city','industry','serviceSlug','limit','maxProspects','minScore'])assert.equal(key in input,false,key);
  assert.equal(input.enrollmentMode,'review');
  assert.equal('cadence' in input,false);
});

test('explicit refinements preserve zero score and normalize bounded numeric values',()=>{
  const input=salesGoalInput(form({city:'lahore',limit:'5',maxProspects:'20',minScore:'0',language:'roman-ur'}));
  assert.equal(input.city,'lahore');assert.equal(input.limit,5);assert.equal(input.maxProspects,20);assert.equal(input.minScore,0);assert.equal(input.language,'roman-ur');
});

test('invalid or contradictory research budgets are rejected before a request',()=>{
  for(const values of [{limit:0},{limit:21},{limit:1.2},{maxProspects:101},{minScore:-1},{minScore:101},{limit:10,maxProspects:5},{limit:'oops'}])assert.throws(()=>salesGoalInput(form(values)));
});

test('too short and oversized goals do not become requests',()=>{
  assert.throws(()=>salesGoalInput(form({goal:'hi'})));
  assert.throws(()=>salesGoalInput(form({goal:'x'.repeat(1201)})));
});

test('daily words in a goal are not silently replaced by a default once override',()=>{
  const input=salesGoalInput(form({goal:'Rozana Lahore restaurants research karo website development ke liye'}));
  assert.equal('cadence' in input,false);
  assert.equal(salesGoalInput(form({cadence:'once'})).cadence,'once');
  assert.equal(salesGoalInput(form({cadence:'daily'})).cadence,'daily');
});

test('AI draft languages cannot silently select the English automatic template policy',()=>{
  assert.throws(()=>salesGoalInput(form({language:'fr',enrollmentMode:'approved-template'})),/English/);
  assert.equal(salesGoalInput(form({language:'en',enrollmentMode:'approved-template'})).enrollmentMode,'approved-template');
});

test('unknown or malformed counts remain unknown while a genuine zero remains zero',()=>{
  for(const value of [undefined,null,'12',NaN,-1,1.5,Number.MAX_SAFE_INTEGER+1]){assert.equal(validCount(value),null);assert.equal(countText(value),'—');}
  assert.equal(countText(0),'0');assert.equal(countText(1234),'1,234');
});

test('a configured worker is not presented as a delivered message or live receipt',()=>{
  assert.equal(workerText(undefined),'Unknown');assert.equal(workerText(false),'Off');assert.equal(workerText('cron'),'cron');assert.equal(workerText({status:'stale'}),'stale');
  const state=outreachStatus({mode:'live',liveTransportAllowed:true,googleConnected:true,paused:false,policyApproved:true,mailWorker:'cron'});
  assert.equal(state.label,'Policy approved');assert.match(state.detail,/actual outcomes/);
});

test('outreach state distinguishes simulation, transport, connection, pause, approval and worker',()=>{
  const live={mode:'live',liveTransportAllowed:true,googleConnected:true,paused:false,policyApproved:true,mailWorker:'cron'};
  assert.equal(outreachStatus({}).label,'Not verified');
  assert.equal(outreachStatus({...live,mode:'simulation'}).label,'Simulation');
  assert.equal(outreachStatus({...live,liveTransportAllowed:false}).label,'Transport locked');
  assert.equal(outreachStatus({...live,googleConnected:false}).label,'Connect mailbox');
  assert.equal(outreachStatus({...live,paused:true}).label,'Paused');
  assert.equal(outreachStatus({...live,policyApproved:false}).label,'Review sending rules');
  assert.equal(outreachStatus({...live,mailWorker:'off'}).label,'Worker off');
});

test('next step prioritizes recorded exceptions over launching another task',()=>{
  const state={readiness:{researchEnabled:true},missions:[{status:'running'}],summary:{needsAttention:2,drafts:6}};
  assert.equal(nextSalesStep(state).action,'attention');
  assert.equal(nextSalesStep({...state,summary:{},attention:[{detail:'Needs review'}]}).action,'attention');
});

test('research prerequisites, running work, drafts and paused missions produce concrete next steps',()=>{
  assert.equal(nextSalesStep(null).action,'refresh');
  assert.equal(nextSalesStep({readiness:{researchEnabled:false}}).action,'setup');
  assert.equal(nextSalesStep({readiness:{researchEnabled:true},missions:[]}).action,'goal');
  assert.equal(nextSalesStep({readiness:{researchWorker:'off'},missions:[{status:'running'}]}).key,'worker-off');
  assert.equal(nextSalesStep({readiness:{researchWorker:'cron'},missions:[{status:'running'}]}).action,'missions');
  assert.equal(nextSalesStep({missions:[{status:'completed'}],summary:{drafts:1}}).action,'drafts');
  assert.equal(nextSalesStep({missions:[{status:'paused'}],summary:{drafts:0}}).key,'paused');
  assert.equal(nextSalesStep({missions:[{status:'completed'}],summary:{drafts:0}}).action,'goal');
});

test('stale reads are excluded after a newer request or a local mutation',()=>{
  const reads=createReadSequence(),first=reads.begin(),second=reads.begin();
  assert.equal(reads.current(first),false);assert.equal(reads.current(second),true);
  reads.invalidate();assert.equal(reads.current(second),false);
  const third=reads.begin();assert.equal(reads.current(third),true);
});

test('an unknown mission start result reuses its reviewed-plan request ID',()=>{
  const requests=createMissionRequests(undefined,requestIds());
  const first=requests.get('plan-a');
  assert.equal(requests.get('plan-a'),first);
  assert.notEqual(requests.get('plan-b'),first);
  assert.equal(requests.get('plan-a'),first);
});

test('retry identity survives leaving the command center or refreshing the browser tab',()=>{
  const storage=storageFixture(),ids=requestIds(),first=createMissionRequests(storage,ids),id=first.get('plan-a');
  const restored=createMissionRequests(storage,ids);
  assert.equal(restored.get('plan-a'),id);
  assert.notEqual(restored.get('plan-b'),id);
});

test('only a confirmed matching request may release the retry identity',()=>{
  const requests=createMissionRequests(storageFixture(),requestIds()),id=requests.get('plan-a');
  requests.confirmed('plan-a','another-request');assert.equal(requests.get('plan-a'),id);
  requests.confirmed('plan-b',id);assert.equal(requests.get('plan-a'),id);
  requests.confirmed('plan-a',id);assert.notEqual(requests.get('plan-a'),id);
});

test('invalid local storage does not break the workflow or create an invalid request ID',()=>{
  const storage={getItem:()=>'{bad-json',setItem:()=>{throw new Error('Unavailable');}};
  const requests=createMissionRequests(storage,requestIds());assert.match(requests.get('plan-a'),/^[A-Za-z0-9-]{16,100}$/);
  assert.throws(()=>requests.get(''));assert.throws(()=>requests.get('a'.repeat(161)));
});

test('plan labels use the actual supported options and never replace unknown targets',()=>{
  const options={cities:[{key:'lahore',label:'Lahore, Pakistan'}],services:[{slug:'web-development',title:'Website Development'}]};
  assert.equal(optionLabel(options,'cities','lahore'),'Lahore, Pakistan');
  assert.equal(optionLabel(options,'cities','unknown-city'),'unknown-city');
  assert.equal(optionLabel(options,'services','web-development'),'Website Development');
  assert.equal(optionLabel(options,'cities',''),'Not selected');
});
