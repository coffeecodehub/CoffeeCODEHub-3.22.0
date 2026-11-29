// Safe to run without installing dependencies: npm run check
// Catches missing files, wrong-case imports and duplicate component names on Windows.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const required = [
  'app/layout.jsx',
  'app/robots.txt/route.js',
  'app/sitemap.xml/route.js',
  'src/lib/seo-routes.mjs',
  'app/globals.css',
  'app/(public)/page.jsx',
  'app/admin/page.jsx',
  'src/Home.jsx',
  'src/Navbar.jsx',
  'src/Footer.jsx',
  'src/features/admin/Admin.jsx',
  'src/components/SiteShell.jsx',
  'src/context/SiteProvider.jsx',
  'src/context/SiteStateContext.js',
  'src/context/useSite.js',
  'public/brand/coffeecodehub-wordmark.svg',
  'public/brand/coffeecodehub-wordmark-v37.png',
  'public/brand/coffeecodehub-stamp-v37.png',
  'public/media/bg-video.mp4',
  'public/favicon.ico',
  'public/brand/support-agent-v38.webp',
  'src/components/LoopVideo.jsx',
  'src/lib/stock-media.mjs',
  'app/refinements.css',
  'public/media/stock/manifest.json',
];
const failures = [];
// Legacy special metadata routes would restore the Windows path quoting bug
// and can conflict with the explicit /robots.txt and /sitemap.xml handlers.
for (const file of ['robots.js', 'robots.ts', 'sitemap.js', 'sitemap.ts', 'robots.txt', 'sitemap.xml']) {
  const candidate = path.join(root, 'app', file);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    failures.push(`Obsolete metadata file app/${file}: use the explicit route.js directory from this release.`);
  }
}

for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`Missing required file: ${file}`);
}
const sourceExtensions = new Set(['.js', '.jsx', '.mjs', '.ts', '.tsx']);
const source = [];
function collect(folder) {
  if (!fs.existsSync(folder)) return;
  for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
    const candidate = path.join(folder, entry.name);
    if (entry.isDirectory()) collect(candidate);
    else if (sourceExtensions.has(path.extname(entry.name))) source.push(candidate);
  }
}
collect(path.join(root, 'app'));
collect(path.join(root, 'src'));

// Windows is case insensitive. siteContext.js / SiteContext.jsx look like distinct
// files on Linux but an extensionless import of SiteContext resolves .js FIRST.
const stems = new Map();
for (const file of source) {
  const parent = path.dirname(file);
  const key = `${parent.toLowerCase()}|${path.parse(file).name.toLowerCase()}`;
  if (stems.has(key) && stems.get(key) !== file) {
    failures.push(`Case-insensitive module collision: ${path.relative(root, stems.get(key))} and ${path.relative(root, file)}`);
  }
  stems.set(key, file);
}
const candidates = (base) => [
  base,
  ...[...sourceExtensions].map(ext => `${base}${ext}`),
  ...[...sourceExtensions].map(ext => path.join(base, `index${ext}`)),
];
let checkedImports = 0;
for (const file of source) {
  const text = fs.readFileSync(file, 'utf8');
  const dependencies = [
    ...text.matchAll(/\bfrom\s*['"](\.[^'"]+)['"]/g),
    ...text.matchAll(/\bimport\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g),
    ...text.matchAll(/\bimport\s*['"](\.[^'"]+)['"]/g),
  ].map(match => match[1]);
  for (const dep of dependencies) {
    checkedImports++;
    const base = path.resolve(path.dirname(file), dep);
    if (!candidates(base).some(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile())) {
      failures.push(`Unresolved import: ${path.relative(root, file)} -> ${dep}`);
    }
  }
}
const shell = path.join(root,'src/components/SiteShell.jsx');
const provider = path.join(root,'src/context/SiteProvider.jsx');
if (fs.existsSync(shell) && !fs.readFileSync(shell,'utf8').includes("from '../context/SiteProvider'")) {
  failures.push('SiteShell must import from SiteProvider, not the old ambiguous SiteContext path.');
}
if (fs.existsSync(provider) && !/export\s+function\s+SiteProvider\b/.test(fs.readFileSync(provider,'utf8'))) {
  failures.push('The SiteProvider component must be exported by src/context/SiteProvider.jsx.');
}
if (failures.length) {
  console.error('CoffeeCODEHub Next.js CHECK FAILED:\n' + failures.map(x => ` - ${x}`).join('\n'));
  process.exit(1);
}
console.log(`CoffeeCODEHub Next.js check PASS (${required.length} critical files, ${source.length} source files, ${checkedImports} local imports; Windows casing check OK)`);
