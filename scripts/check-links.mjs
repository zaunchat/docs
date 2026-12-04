// Offline check of the built site: every internal href/src in dist/**/*.html (outside the
// generated rustdoc HTML) must name a file the build produced. External links are left to
// lychee in CI.
//
// A local preview may run without some generated reference (no `npm run gen`, or
// ZAUN_DOCS_SKIP_HEAVY): links into a generated section that is absent are reported as
// skipped, not broken. With ZAUN_DOCS_STRICT=1 (CI) they count as broken.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const base = (process.env.DOCS_BASE ?? '/docs').replace(/\/$/, '');
const strict = Boolean(process.env.ZAUN_DOCS_STRICT);

function* html(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (path.relative(dist, p) === 'api/rust') continue;
      yield* html(p);
    } else if (name.endsWith('.html')) yield p;
  }
}

/** The generated section a path belongs to (`api/rust/zaun-bot`, `reference/js/zaun-bot`), if any. */
function generatedRoot(rel) {
  const rust = rel.match(/^\/(api|reference)\/rust\/(zaun-[^/]+)\//);
  if (rust) return `${rust[1]}/rust/${rust[2]}`;
  const js = rel.match(/^\/reference\/js\/([^/]+)\//);
  if (js) return `reference/js/${js[1]}`;
  return null;
}

function target(url) {
  const clean = decodeURI(url.split('#')[0].split('?')[0]);
  if (!clean.startsWith(`${base}/`) && clean !== base) return null;
  return clean.slice(base.length) || '/';
}

function exists(rel) {
  const file = path.join(dist, rel);
  return existsSync(file) && (statSync(file).isFile() || existsSync(path.join(file, 'index.html')));
}

let broken = 0;
let checked = 0;
const skipped = new Set();
for (const file of html(dist)) {
  const text = readFileSync(file, 'utf8');
  // The page's own URL path, for resolving relative links (`guide/intro/` on the home page).
  const page = `${base}/${path.relative(dist, file).replace(/index\.html$/, '').replace(/\.html$/, '/')}`;
  for (const m of text.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    let url = m[1];
    if (/^(#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) continue;
    if (!url.startsWith('/')) url = new URL(url, `https://site${page}`).pathname;
    const rel = target(url);
    if (rel === null) {
      // A root link without the base works locally but 404s once deployed under it.
      broken += 1;
      console.error(`broken (missing base ${base}): ${url} in ${path.relative(dist, file)}`);
      continue;
    }
    checked += 1;
    if (exists(rel)) continue;
    const root = generatedRoot(rel);
    if (root && !existsSync(path.join(dist, root)) && !strict) {
      skipped.add(root);
      continue;
    }
    broken += 1;
    console.error(`broken: ${url} in ${path.relative(dist, file)}`);
  }
}
if (skipped.size) console.warn(`check-links: not generated in this build, links skipped: ${[...skipped].join(', ')}`);
console.log(`check-links: ${checked} internal links, ${broken} broken`);
if (broken) process.exit(1);
