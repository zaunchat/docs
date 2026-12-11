// Offline check of the built site: every internal href/src in dist/**/*.html (outside the
// generated rustdoc HTML) must name a file the build produced, and a `#fragment` on a link to a
// page must name an id on that page. External links are left to lychee in CI.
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

/**
 * A missing anchor is an error in hand-written pages; in generated reference pages (their
 * generators' output, not ours to edit) it is reported as a warning.
 */
function badAnchor(url, file) {
  const rel = `/${path.relative(dist, file).split(path.sep).join('/')}`;
  if (generatedRoot(rel) || rel.startsWith('/reference/wit/')) {
    anchorWarnings += 1;
    if (process.env.ZAUN_DOCS_VERBOSE) console.warn(`anchor not found (generated page): ${url} in ${rel.slice(1)}`);
    return;
  }
  broken += 1;
  console.error(`broken anchor: ${url} in ${rel.slice(1)}`);
}

/** The ids on a built page, read once. */
const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const text = readFileSync(file, 'utf8');
    idCache.set(file, new Set([...text.matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

/** The HTML file a site path names, if it is a page. */
function pageFile(rel) {
  const file = path.join(dist, rel);
  if (existsSync(file) && statSync(file).isFile()) return file.endsWith('.html') ? file : null;
  const index = path.join(file, 'index.html');
  return existsSync(index) ? index : null;
}

/** Whether a fragment names an id on the page (Starlight's `_top` and empty fragments always do). */
function hasFragment(file, fragment) {
  if (!fragment || fragment === '_top') return true;
  let id = fragment;
  try {
    id = decodeURIComponent(fragment);
  } catch {}
  return idsOf(file).has(id);
}

let broken = 0;
let anchorWarnings = 0;
let checked = 0;
const skipped = new Set();
for (const file of html(dist)) {
  const text = readFileSync(file, 'utf8');
  // The page's own URL path, for resolving relative links (`guide/intro/` on the home page).
  const page = `${base}/${path.relative(dist, file).replace(/index\.html$/, '').replace(/\.html$/, '/')}`;
  for (const m of text.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    let url = m[1].replaceAll('&amp;', '&');
    if (url.startsWith('#')) {
      // A link within the page.
      if (!hasFragment(file, url.slice(1))) badAnchor(url, file);
      continue;
    }
    if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) continue;
    const fragment = url.includes('#') ? url.slice(url.indexOf('#') + 1) : '';
    if (!url.startsWith('/')) url = new URL(url, `https://site${page}`).pathname;
    const rel = target(url);
    if (rel === null) {
      // A root link without the base works locally but 404s once deployed under it.
      broken += 1;
      console.error(`broken (missing base ${base}): ${url} in ${path.relative(dist, file)}`);
      continue;
    }
    checked += 1;
    if (exists(rel)) {
      const target = fragment && !rel.startsWith('/api/rust/') ? pageFile(rel) : null;
      if (target && !hasFragment(target, fragment)) badAnchor(url, file);
      continue;
    }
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
if (anchorWarnings) console.warn(`check-links: ${anchorWarnings} anchors missing in generated pages (ZAUN_DOCS_VERBOSE=1 lists them)`);
console.log(`check-links: ${checked} internal links, ${broken} broken`);
if (broken) process.exit(1);
