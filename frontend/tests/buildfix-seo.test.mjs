import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { robotsText, robotsResponse, sitemapEntries, sitemapXml, sitemapResponse, escapeXml, SITEMAP_SOURCES } from '../src/lib/seo-routes.mjs';

const root = path.resolve(import.meta.dirname, '..');
const site = 'https://coffeecodehub.example';
const originalPages = ['/', '/about', '/services', '/projects', '/blog', '/team', '/review', '/contact'];
const sample = [
  { data: [{ slug: 'website-development', updatedAt: '2026-11-12T12:30:00Z', privateNote: 'DO NOT PUBLISH' }] },
  { data: [{ slug: 'my-project' }] },
  { data: [{ slug: 'my-blog', updatedAt: 'not-a-date' }] },
];

// Reproduce the faulty generated diagnostic shown in the owner's build log.
// This is a reproduction of the string-generation defect, not a Next build.
function legacyDiagnostic(filePath) {
  return `if (typeof handler !== 'function') { throw new Error('Default export is missing in ${JSON.stringify(filePath)}'); }`;
}

test('buildfix: the reported legacy Windows-path diagnostic fails with an apostrophe', () => {
  const normal = 'C:\\Users\\Programmer\\frontend\\app\\robots.js';
  const quoted = "C:\\Users\\it's_me_Programmer\\frontend\\app\\robots.js";
  assert.doesNotThrow(() => new vm.Script(legacyDiagnostic(normal)));
  assert.throws(() => new vm.Script(legacyDiagnostic(quoted)), SyntaxError);
});

test('buildfix: both original special metadata entrypoints are removed, not duplicated', async () => {
  for (const file of ['robots.js', 'robots.ts', 'sitemap.js', 'sitemap.ts']) {
    await assert.rejects(fs.access(path.join(root, 'app', file)), { code: 'ENOENT' });
  }
  for (const file of ['robots.txt/route.js', 'sitemap.xml/route.js']) {
    const source = await fs.readFile(path.join(root, 'app', file), 'utf8');
    assert.match(source, /export (async )?function GET\(/);
    assert.doesNotMatch(source, /export default/);
    assert.doesNotMatch(source, /next-metadata-route-loader/);
  }
});

test('buildfix: robots preserves public crawling, private path exclusions and sitemap location', () => {
  const body = robotsText(site);
  assert.match(body, /^User-Agent: \*\nAllow: \/\n/);
  for (const prefix of ['/admin', '/login', '/application/', '/api/']) assert.ok(body.includes(`Disallow: ${prefix}\n`));
  assert.ok(body.includes(`Sitemap: ${site}/sitemap.xml\n`));
  assert.ok(body.includes(`Host: ${site}\n`));
});

test('buildfix: trailing slash does not create doubled sitemap URLs', () => {
  assert.equal(robotsText(`${site}///`), robotsText(site));
  assert.deepEqual(sitemapEntries(`${site}/`), sitemapEntries(site));
});

test('buildfix: localhost configuration remains supported without a hard-coded production host', () => {
  assert.ok(robotsText('http://localhost:3000').includes('Sitemap: http://localhost:3000/sitemap.xml'));
  assert.equal(sitemapEntries('http://localhost:3000')[0].url, 'http://localhost:3000/');
});

for (const invalid of ['javascript:alert(1)', 'https://user:pass@example.com', 'https://example.com?x=1', 'https://example.com/#private', 'https://example.com/\r\nDisallow: /']) {
  test(`buildfix: malformed site configuration is rejected (${JSON.stringify(invalid)})`, () => {
    assert.throws(() => robotsText(invalid));
  });
}

test('buildfix: robots HTTP response has the correct text content type and conservative cache header', async () => {
  const response = robotsResponse(site);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'text/plain; charset=utf-8');
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(await response.text(), robotsText(site));
});

test('buildfix: sitemap retains all eight public pages with their original priorities', () => {
  const entries = sitemapEntries(site);
  assert.equal(entries.length, 8);
  assert.deepEqual(entries.map(x => x.url), originalPages.map(x => site+x));
  assert.equal(entries[0].priority, 1);
  assert.ok(entries.slice(1).every(x => x.priority === 0.7 && x.changeFrequency === 'weekly'));
  assert.ok(entries.every(x => !('lastModified' in x)));
});

test('buildfix: dynamic service/project/blog URLs and timestamps are retained', () => {
  const entries = sitemapEntries(site, sample);
  assert.equal(entries.length, 11);
  assert.equal(entries[8].url, `${site}/services/website-development`);
  assert.equal(entries[8].lastModified, '2026-11-12T12:30:00.000Z');
  assert.equal(entries[9].url, `${site}/project/my-project`);
  assert.equal(entries[10].url, `${site}/blog/my-blog`);
  assert.ok(entries.slice(8).every(x => x.priority === 0.6 && x.changeFrequency === 'monthly'));
});

test('buildfix: invalid dates are omitted instead of breaking the sitemap/build', () => {
  const entries = sitemapEntries(site, [{data:[{slug:'valid-page', updatedAt:'bad date'}]}]);
  assert.equal(entries.length, 9);
  assert.ok(!('lastModified' in entries[8]));
  assert.doesNotMatch(sitemapXml(entries), /Invalid Date|NaN/);
});

test('buildfix: unsafe slugs and malformed rows cannot inject sitemap URLs', () => {
  const rows = [null, 'not a record', {}, {slug:123}, {slug:'../../admin'}, {slug:'https://evil.test'}, {slug:'x?secret=a'}, {slug:'x</loc>'}, {slug:'good_slug-1'}];
  const entries = sitemapEntries(site, [{data:rows}]);
  assert.equal(entries.length, 9);
  assert.equal(entries.at(-1).url, `${site}/services/good_slug-1`);
});

test('buildfix: duplicate URLs are not emitted twice', () => {
  const entries = sitemapEntries(site, [{data:[{slug:'duplicate'},{slug:'duplicate'}]}]);
  assert.equal(entries.length, 9);
  assert.equal(new Set(entries.map(x => x.url)).size, entries.length);
});

test('buildfix: API outage and non-list data keep valid base pages without fixture businesses', () => {
  for (const groups of [[{unavailable:true},{missing:true},{data:null}], [{data:{}},{data:'wrong'},{data:99}], []]) {
    assert.deepEqual(sitemapEntries(site, groups).map(x=>x.url), originalPages.map(x=>site+x));
  }
});

test('buildfix: only intended public fields enter XML', () => {
  const xml = sitemapXml(sitemapEntries(site, sample));
  assert.doesNotMatch(xml, /DO NOT PUBLISH|privateNote|updatedAt|slug/);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.equal((xml.match(/<url>/g)||[]).length, 11);
});

test('buildfix: XML characters and disallowed control characters are safely serialized', () => {
  assert.equal(escapeXml(`a&b<"'>\u0001`), 'a&amp;b&lt;&quot;&apos;&gt;');
  const xml = sitemapXml([{url:'https://example.com/?a=1&b=2',changeFrequency:'weekly',priority:0.7}]);
  assert.ok(xml.includes('?a=1&amp;b=2'));
  assert.ok(!xml.includes('?a=1&b=2'));
});

test('buildfix: response calls exactly the same three public APIs; no admin token/source', async () => {
  const calls = [];
  const response = await sitemapResponse(site, async (endpoint) => {
    calls.push(endpoint);
    return sample[SITEMAP_SOURCES.indexOf(endpoint)];
  });
  assert.deepEqual(calls, ['/services?active=true','/projects','/blogs?status=published']);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'application/xml; charset=utf-8');
  assert.equal(response.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assert.equal((await response.text()).match(/<url>/g).length, 11);
});

test('buildfix: a programmer error is not silently reported as a successful sitemap', async () => {
  await assert.rejects(sitemapResponse(site, null), /public-data reader/);
  await assert.rejects(sitemapResponse(site, async()=>{throw new Error('fixture programmer error');}), /fixture programmer error/);
});

async function routeFixture() {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'cch-seo-buildfix-'));
  const app = path.join(tmp, "it's_me_Programmer", 'CoffeeCODEHub test folder');
  const copyPaths = ['app/robots.txt/route.js', 'app/sitemap.xml/route.js', 'src/lib/seo-routes.mjs'];
  await fs.mkdir(app, {recursive:true});
  await fs.writeFile(path.join(app, 'package.json'), '{"type":"module"}\n');
  for (const relative of copyPaths) {
    await fs.mkdir(path.dirname(path.join(app,relative)),{recursive:true});
    await fs.copyFile(path.join(root,relative),path.join(app,relative));
  }
  // Only the CMS reader and environment constant are fixtures. Route/serializer
  // source is byte-for-byte the production source; no real database/network.
  await fs.writeFile(path.join(app,'src/lib/metadata.js'),`export const SITE_URL = ${JSON.stringify(site)};\n`);
  await fs.writeFile(path.join(app,'src/lib/server-data.js'),`export const calls=[]; export async function publicData(endpoint){calls.push(endpoint); return {data:[{slug:'fixture-'+calls.length,updatedAt:'2026-11-12T00:00:00Z'}]};}\n`);
  const robots = await import(pathToFileURL(path.join(app,'app/robots.txt/route.js')).href);
  const sitemap = await import(pathToFileURL(path.join(app,'app/sitemap.xml/route.js')).href);
  const data = await import(pathToFileURL(path.join(app,'src/lib/server-data.js')).href);
  return {tmp, app, robots, sitemap, data};
}

test('buildfix: actual GET handlers load and execute from an apostrophe-and-spaces directory', async () => {
  const fixture = await routeFixture();
  try {
    assert.ok(fixture.app.includes("it's_me_Programmer"));
    assert.equal(fixture.robots.dynamic, 'force-static');
    assert.equal(fixture.sitemap.dynamic, 'force-static');
    assert.equal(fixture.sitemap.revalidate, 3600);
    assert.match(await fixture.robots.GET().text(), /User-Agent: \*/);
    const response = await fixture.sitemap.GET();
    assert.equal(response.status,200);
    assert.deepEqual(fixture.data.calls, [...SITEMAP_SOURCES]);
    assert.equal((await response.text()).match(/<url>/g).length,11);
  } finally { await fs.rm(fixture.tmp,{recursive:true,force:true}); }
});

test('buildfix: actual handlers return robots.txt and sitemap.xml over local HTTP', async () => {
  const fixture = await routeFixture();
  const server = http.createServer(async(req,res)=>{
    try {
      const handler = req.url==='/robots.txt' ? fixture.robots.GET : req.url==='/sitemap.xml' ? fixture.sitemap.GET : null;
      if(!handler){res.writeHead(404);res.end();return;}
      const response=await handler();
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch(e) { res.writeHead(500); res.end('fixture route failed'); }
  });
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const origin=`http://127.0.0.1:${server.address().port}`;
    const robots=await fetch(origin+'/robots.txt');
    assert.equal(robots.status,200);
    assert.match(robots.headers.get('content-type'),/^text\/plain/);
    assert.ok((await robots.text()).includes(`Sitemap: ${site}/sitemap.xml`));
    const sitemap=await fetch(origin+'/sitemap.xml');
    assert.equal(sitemap.status,200);
    assert.match(sitemap.headers.get('content-type'),/^application\/xml/);
    assert.ok((await sitemap.text()).includes(`${site}/services/fixture-1`));
  } finally {
    await new Promise(resolve=>server.close(resolve));
    await fs.rm(fixture.tmp,{recursive:true,force:true});
  }
});

test('buildfix: prebuild guard runs and refuses accidentally restored legacy metadata entries', async () => {
  const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
  assert.equal(pkg.scripts.build,'next build');
  assert.equal(pkg.scripts.prebuild,'node scripts/check-project.mjs');
  const check=await fs.readFile(path.join(root,'scripts/check-project.mjs'),'utf8');
  assert.match(check,/Obsolete metadata file/);
  assert.ok(check.includes('app/robots.txt/route.js'));
  assert.ok(check.includes('app/sitemap.xml/route.js'));
});
