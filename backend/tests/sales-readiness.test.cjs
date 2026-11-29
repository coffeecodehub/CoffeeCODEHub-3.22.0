'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../services/autopilot/simulation');
const {createEngine}=require('../services/autopilot/engine');
const {model}=require('../services/autopilot/memoryFixture');

test('owner handback restores a cancelled, unsent first message once',async()=>{
 const f=await fixture();await f.engine.prepare(f.thread,f.db.Settings.rows[0]);
 await f.engine.handoff(f.thread,'Owner checks the first email.');
 assert.equal(f.db.Message.rows[0].state,'cancelled');
 const resumed=await f.engine.resume(f.thread);assert.equal(resumed.restoredMessages,1);
 await f.engine.tick();await f.engine.tick();assert.equal(f.sent.length,1);
 assert.equal(f.db.Message.rows[0].state,'sent');
});
test('owner handback restores the latest unanswered queued response',async()=>{
 const f=await fixture();await f.engine.tick();f.db.Settings.rows[0].minGapMinutes=60;
 f.inbound('What website services do you provide?');await f.engine.tick();
 await f.engine.handoff(f.thread,'Owner review.');
 assert.equal(f.db.Message.rows.find(m=>m.purpose==='answer').state,'cancelled');
 await f.engine.resume(f.thread);f.db.Settings.rows[0].minGapMinutes=2;f.advance();
 await f.engine.tick();assert.equal(f.sent.length,2);
 assert.equal(f.db.Message.rows.find(m=>m.purpose==='answer').state,'sent');
});
test('returning to AI after a mailbox-side human answer does not send a second answer',async()=>{
 const f=await fixture();await f.engine.tick();f.db.Settings.rows[0].minGapMinutes=60;
 f.inbound('What website services do you provide?');await f.engine.tick();
 await f.engine.handoff(f.thread,'Owner review.');
 f.inbound('The team has answered your question.',{from:'sender@fixture.test'});
 const result=await f.engine.resume(f.thread);assert.equal(result.restoredMessages,0);
 f.db.Settings.rows[0].minGapMinutes=2;f.advance();await f.engine.tick();
 assert.equal(f.sent.length,1);assert.equal(f.db.Thread.rows[0].mode,'auto');
});
test('owner handback regenerates expired unsent meeting choices',async()=>{
 const f=await fixture();await f.engine.tick();f.db.Settings.rows[0].minGapMinutes=60;
 f.inbound('Can we schedule a meeting?');await f.engine.tick();
 const old=f.db.Thread.rows[0].slots[0].start;
 await f.engine.handoff(f.thread,'Owner review.');f.advance(25*3600000);
 const result=await f.engine.resume(f.thread);assert.equal(result.restoredMessages,1);
 f.db.Settings.rows[0].minGapMinutes=2;await f.engine.tick();
 assert.equal(f.sent.length,2);assert.notEqual(f.db.Thread.rows[0].slots[0].start,old);
 assert.ok(+new Date(f.db.Thread.rows[0].slots[0].start)>+f.now());
 assert.equal(f.db.Message.rows.filter(m=>m.purpose==='slots').length,1);
});
test('owner handback checks the mailbox for a newly received opt-out',async()=>{
 const f=await fixture();await f.engine.tick();await f.engine.handoff(f.thread,'Owner review.');
 f.inbound('STOP');await assert.rejects(f.engine.resume(f.thread),/Stopped/);
 assert.equal(f.db.Thread.rows[0].mode,'stopped');assert.equal(f.sent.length,1);
});
test('owner handback restores an unsent follow-up without duplicating an intro',async()=>{
 const f=await fixture();await f.engine.tick();f.advance(5*86400000);
 await f.engine.prepare(f.db.Thread.rows[0],f.db.Settings.rows[0]);
 await f.engine.handoff(f.thread,'Owner review.');await f.engine.resume(f.thread);
 await f.engine.tick();assert.equal(f.sent.length,2);
 assert.equal(f.db.Message.rows.filter(m=>m.purpose==='intro').length,1);
 assert.equal(f.db.Thread.rows[0].followups,1);
});
test('a reduced follow-up policy cancels an already queued follow-up',async()=>{
 const f=await fixture();await f.engine.tick();f.advance(5*86400000);
 await f.engine.prepare(f.db.Thread.rows[0],f.db.Settings.rows[0]);f.db.Settings.rows[0].maxFollowups=0;
 await f.engine.tick();assert.equal(f.sent.length,1);
 assert.equal(f.db.Message.rows.find(m=>m.purpose==='followup').state,'cancelled');
});
test('minimum send spacing continues across team-local midnight',async()=>{
 const f=await fixture();f.db.Contact.rows[0].timezone='America/Los_Angeles';
 f.db.Settings.rows[0].minGapMinutes=10;
 f.advance(+new Date('2026-11-11T23:59:00Z')-+f.now());await f.engine.tick();
 assert.equal(f.sent.length,1);f.inbound('What services do you offer?');await f.engine.tick();
 assert.equal(f.sent.length,1);assert.equal(f.db.Message.rows.find(m=>m.purpose==='answer').state,'queued');
 f.advance(8*60000);await f.engine.tick();assert.equal(f.sent.length,2);
});
async function discoveryFixture({discover,research}={}){
 const f=await fixture(),ResearchJob=model({status:'queued'});
 f.env.CCH_RESEARCH_ENABLED='true';Object.assign(f.db.Campaign.rows[0],{discoveryEnabled:true,city:'london',industry:'salons',discoveryLimit:5});
 const engine=createEngine({models:f.db,Company:f.Company,ResearchJob,provider:f.provider,env:f.env,now:f.now,discover,research,
  services:async()=>[{slug:'web-development',title:'Website Development',shortDescription:'Business websites.'}],
  draft:()=>({subject:'Fixture question',body:'Fixture outreach.',evidenceIds:[]})});
 return {...f,engine,ResearchJob};
}
test('throttled discovery retries in a minute instead of skipping a full day',async()=>{
 let calls=0,f;f=await discoveryFixture({discover:async()=>{if(++calls===1)throw Object.assign(new Error('Discovery busy'),{status:429});return f.ResearchJob.create({});}});
 await f.engine.tick();assert.equal(calls,1);
 assert.ok(+new Date(f.db.Campaign.rows[0].nextDiscoveryAt)-+f.now()<=60000);
 f.advance(120000);await f.engine.tick();assert.equal(calls,2);assert.ok(f.db.Campaign.rows[0].discoveryJob);
});
test('an unfinished discovery job is not overwritten when its daily schedule is overdue',async()=>{
 let calls=0;const f=await discoveryFixture({discover:async()=>{calls++;return {_id:'replacement'};}});
 const pending=await f.ResearchJob.create({status:'running'});
 Object.assign(f.db.Campaign.rows[0],{discoveryJob:pending._id,nextDiscoveryAt:new Date(0)});
 await f.engine.tick();assert.equal(calls,0);assert.equal(f.db.Campaign.rows[0].discoveryJob,pending._id);
});
test('completed discovery results are consumed before the next job is recorded',async()=>{
 let f;f=await discoveryFixture({discover:async()=>f.ResearchJob.create({}),research:async()=>{}});
 const completed=await f.ResearchJob.create({status:'completed',result:{companyIds:[f.company._id]}});
 Object.assign(f.db.Campaign.rows[0],{discoveryJob:completed._id,nextDiscoveryAt:new Date(0)});
 await f.engine.tick();assert.deepEqual(f.db.Campaign.rows[0].prospectIds,[f.company._id]);
 assert.ok(f.db.Campaign.rows[0].discoveryJob);assert.notEqual(f.db.Campaign.rows[0].discoveryJob,completed._id);
});
test('a failed discovery job is cleared and scheduled for a bounded retry',async()=>{
 let calls=0;const f=await discoveryFixture({discover:async()=>{calls++;return {_id:'replacement'};}});
 const failed=await f.ResearchJob.create({status:'failed',error:'Provider unavailable.'});
 Object.assign(f.db.Campaign.rows[0],{discoveryJob:failed._id,nextDiscoveryAt:new Date(0)});
 await f.engine.tick();assert.equal(calls,0);assert.equal(f.db.Campaign.rows[0].discoveryJob,undefined);
 assert.equal(+new Date(f.db.Campaign.rows[0].nextDiscoveryAt)-+f.now(),15*60000);
});
