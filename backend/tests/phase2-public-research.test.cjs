const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {publicAddress,normalizePublicUrl,checkedAddresses,robotsDecision,requestPublic}=require('../services/publicResearchHttp');
const {parsePage,analyzePages,researchWebsite,discoverBusinesses,discoveryQuery,buildDraft}=require('../services/salesResearch');
for(const ip of ['127.0.0.1','10.0.0.1','192.168.1.1','169.254.169.254','172.16.0.1','100.64.0.1','0.0.0.0','224.1.2.3','198.18.0.1','192.0.2.1','203.0.113.4','198.51.100.1','::1','fe80::1','fc00::1','::ffff:127.0.0.1','2001:db8::1','2002:7f00:1::'])test(`public web rejects non-global IP ${ip}`,()=>assert.equal(publicAddress(ip),false));
for(const ip of ['8.8.8.8','1.1.1.1','2606:4700:4700::1111'])test(`global address permitted for DNS pinning ${ip}`,()=>assert.equal(publicAddress(ip),true));
for(const url of ['http://127.0.0.1','http://2130706433','http://0x7f000001','http://[::1]','ftp://company.com','https://user:pass@company.com','http://company.com:5000','https://company.local','https://company.com/?token=abc'])test(`research URL validation refuses ${url}`,()=>assert.throws(()=>normalizePublicUrl(url)));
test('domain input is normalised to HTTPS and fragments removed',()=>assert.equal(normalizePublicUrl('business.example.org/#contact').href,'https://business.example.org/'));
test('DNS mixed public and private answers are rejected before connecting',async()=>{await assert.rejects(checkedAddresses('host.example.org',async()=>[{address:'1.1.1.1',family:4},{address:'127.0.0.1',family:4}]),/private/);});
test('robots applies longest allow/disallow and matching user agent',()=>{
 const r='User-agent: *\nDisallow: /private\nAllow: /private/public\nCrawl-delay: 2';assert.equal(robotsDecision(r,'/private/x').allowed,false);assert.equal(robotsDecision(r,'/private/public/x').allowed,true);assert.equal(robotsDecision(r,'/').delaySeconds,2);
 assert.equal(robotsDecision('User-agent: CoffeeCODEHubResearch\nDisallow: /\nUser-agent: *\nAllow: /','/').allowed,false);
});
test('robots supports wildcard and exact-end paths',()=>{const r='User-agent: *\nDisallow: /*.pdf$';assert.equal(robotsDecision(r,'/x.pdf').allowed,false);assert.equal(robotsDecision(r,'/x.pdf/extra').allowed,true);});
test('script comments and hidden templates do not manufacture contact records',()=>{
 const page=parsePage('<title>Example</title><script>mail="private@company.com"</script><!--hidden@company.com--><template>bad@company.com</template><p>hello@company.com</p><a href="mailto:info@company.com">Contact</a>','https://company.com/');
 assert.deepEqual(page.emails.sort(),['hello@company.com','info@company.com']);assert.doesNotMatch(page.text,/private@|hidden@|bad@/);
});
test('found contact has no invented deliverability or permission',()=>{const r=analyzePages([parsePage('<h1>Company</h1><p>hello@company.com</p>','https://company.com/')]);assert.equal(r.contacts[0].status,'public-unverified');assert.equal(r.contacts[0].permission,'not-assessed');assert.equal(r.contacts[0].sourceUrl,'https://company.com/');});
test('no booking link does not become a claim that the business has no booking system',()=>{const r=analyzePages([parsePage('<h1>Example clinic</h1>','https://company.com/')]);assert.equal(r.observations.some(x=>x.kind==='booking'),false);assert.ok(r.warnings.some(x=>/missing features may exist/i.test(x)));});
test('website research checks robots and at most three same-site pages',async()=>{
 const calls=[];const reader=async url=>{calls.push(url);return {url,status:200,headers:{'content-type':'text/html'},text:url.endsWith('robots.txt')?'User-agent: *\nAllow: /':'<h1>Fictional Company</h1><a href="/about">About</a><a href="/contact">Contact</a><a href="https://other.com/about">Other</a><p>hello@company.com</p>'};};
 const r=await researchWebsite('https://company.com/',{reader,sleep:async()=>{}});assert.equal(r.checkedPages.length,3);assert.equal(calls.length,4);assert.ok(calls.every(x=>x.startsWith('https://company.com/')));
});
test('robots denial stops the first page fetch',async()=>{let calls=0;await assert.rejects(researchWebsite('https://company.com/',{reader:async()=>{calls++;return {status:200,text:'User-agent: *\nDisallow: /'};},sleep:async()=>{}}),/robots/);assert.equal(calls,1);});
test('robots uncertainty fails closed rather than crawling anyway',async()=>{await assert.rejects(researchWebsite('https://company.com/',{reader:async()=>({status:503}),sleep:async()=>{}}),/robots/);});
test('discovery has an allowlisted query and hard record bound',()=>{assert.match(discoveryQuery({city:'london',industry:'salons',limit:10}),/around:5000/);assert.match(discoveryQuery({city:'london',industry:'salons',limit:10}),/out tags 10;/);assert.throws(()=>discoveryQuery({city:'london',industry:'\"];out;'}));assert.throws(()=>discoveryQuery({city:'london',industry:'salons',limit:1000}));});
test('zero discovery results stays empty; provider errors are not demo data',async()=>{
 const input={city:'london',industry:'salons',limit:10};assert.equal((await discoverBusinesses(input,{reader:async()=>({status:200,text:'{"elements":[]}'})})).companies.length,0);
 await assert.rejects(discoverBusinesses(input,{reader:async()=>({status:429,text:''})}),/429/);await assert.rejects(discoverBusinesses(input,{reader:async()=>({status:200,text:'{"remark":"timeout","elements":[]}'})}),/incomplete/);
});
test('discovery records retain attribution and reject private website URLs',async()=>{
 const data={elements:[{type:'node',id:23,tags:{name:'Fictional',website:'https://company.com'}},{type:'way',id:24,tags:{name:'Not public',website:'http://127.0.0.1'}}]};
 const r=await discoverBusinesses({city:'london',industry:'salons',limit:2},{reader:async()=>({status:200,text:JSON.stringify(data)})});assert.equal(r.companies.length,1);assert.match(r.companies[0].attribution,/OpenStreetMap/);assert.equal(r.companies[0].discoverySource,'https://www.openstreetmap.org/node/23');
});
test('draft is grounded in the selected service and one recorded observation',()=>{
 const c={name:'Fictional',status:'researched',research:{checkedPages:[{}],observations:[{id:'obs1',kind:'contact',sourceUrl:'https://company.com/contact',text:'Contact route'}]}};
 const draft=buildDraft(c,{slug:'website-development',title:'Website Development',shortDescription:'We build responsive websites.'});assert.match(draft.body,/inquiry\/contact/);assert.match(draft.body,/responsive websites/);assert.equal(draft.sendingEnabled,false);assert.equal(draft.generationMode,'evidence-template');assert.deepEqual(draft.evidenceIds,['obs1']);assert.throws(()=>buildDraft({...c,status:'do-not-contact'},{}),/do-not-contact/);
});
test('unresearched companies cannot generate a made-up personalised draft',()=>assert.throws(()=>buildDraft({status:'new'},{}),/Research/));
test('bounded reader executes a real local HTTP roundtrip through a test-only transport adapter',async t=>{
 const seen=[];const server=http.createServer((req,res)=>{seen.push(req.headers);res.writeHead(200,{'content-type':'text/html'});res.end('<h1>Local fictional fixture</h1>');});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const requester=(_url,opts,callback)=>{assert.ok(typeof opts.lookup==='function');return http.request(`http://127.0.0.1:${server.address().port}`,{method:opts.method,headers:opts.headers},callback);};
 const r=await requestPublic('https://company.com/',{lookup:async()=>[{address:'1.1.1.1',family:4}],requester});assert.match(r.text,/fixture/);assert.equal(seen[0].authorization,undefined);assert.equal(seen[0].cookie,undefined);assert.match(seen[0]['user-agent'],/CoffeeCODEHubResearch/);
});
test('bounded reader refuses oversized responses',async t=>{
 const server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html','content-length':'200'});res.end('x'.repeat(200));});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 await assert.rejects(requestPublic('https://company.com/',{maxBytes:100,lookup:async()=>[{address:'1.1.1.1',family:4}],requester:(_u,o,cb)=>http.request(`http://127.0.0.1:${server.address().port}`,cb)}),/large/);
});
test('IPv6 reserved ranges remain blocked despite alternate text formatting',()=>{for(const address of ['2001:0000:0000:0000:0000:0000:0000:0001','2001:db8::1','2002:7f00:1::1','3fff::1'])assert.equal(require('../services/publicResearchHttp').publicAddress(address),false,address);assert.equal(require('../services/publicResearchHttp').publicAddress('2606:4700:4700::1111'),true);});
