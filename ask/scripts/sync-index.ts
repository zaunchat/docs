// Brings the Ask index up to date with a built site: chunks every published Markdown page
// (`dist/**/*.md`), asks the Worker which chunks it has (ids and content hashes), then sends only
// new or changed chunks to be embedded and upserted, and deletes chunks that no longer exist.
//
//   ASK_INDEX_TOKEN=… node ask/scripts/sync-index.ts dist            # sync
//   node ask/scripts/sync-index.ts dist --dry-run                     # count only, no network
//
// ASK_API (default https://zaun-docs-ask.citizen6775.workers.dev) names the Worker.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { chunkId, chunkPage, indexed, sha256 } from '../src/chunk.ts';

const args = process.argv.slice(2);
const dist = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'dist');
const dry = args.includes('--dry-run');
const api = (process.env.ASK_API ?? 'https://zaun-docs-ask.citizen6775.workers.dev').replace(/\/$/, '');
const token = process.env.ASK_INDEX_TOKEN ?? '';
const BATCH = 32;
/** 2: chunks carry `kind` (guide or api), an indexed metadata field. */
const INDEX_FORMAT = 2;
const PARALLEL = 4;

function* markdownFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (path.relative(dist, p) === 'api' || name === '_astro' || name === 'pagefind') continue;
      yield* markdownFiles(p);
    } else if (name.endsWith('.md')) yield p;
  }
}

/** The ids a page's HTML gives its headings, to check each chunk's anchor exists. */
function htmlIds(id: string): Set<string> | null {
  const file = path.join(dist, id === 'index' ? 'index.html' : `${id}/index.html`);
  if (!existsSync(file)) return null;
  return new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
}

interface Out {
  id: string;
  hash: string;
  page: string;
  title: string;
  heading: string;
  anchor: string;
  text: string;
}

const chunks: Out[] = [];
let missingAnchors = 0;
for (const file of markdownFiles(dist)) {
  const id = path.relative(dist, file).replace(/\.md$/, '').split(path.sep).join('/');
  if (!indexed(id)) continue;
  const ids = htmlIds(id);
  if (!ids) continue; // not a page (a stray .md file)
  for (const c of chunkPage({ id, markdown: readFileSync(file, 'utf8') })) {
    let anchor = c.anchor;
    if (anchor && !ids.has(anchor)) {
      missingAnchors += 1;
      console.warn(`anchor not on the page, linking the page instead: ${id}#${anchor}`);
      anchor = '';
    }
    chunks.push({
      id: await chunkId(c.key),
      // INDEX_FORMAT is part of the hash: bump it when what the Worker stores per chunk changes,
      // and the next sync re-embeds everything.
      hash: (await sha256(`${INDEX_FORMAT}\n${c.page}\n${anchor}\n${c.text}`)).slice(0, 32),
      page: c.page,
      title: c.title,
      heading: c.heading,
      anchor,
      text: c.text,
    });
  }
}
const pages = new Set(chunks.map((c) => c.page)).size;
const chars = chunks.reduce((n, c) => n + c.text.length, 0);
console.log(`${chunks.length} chunks from ${pages} pages (${(chars / 1e6).toFixed(2)} M characters), ${missingAnchors} anchors not found`);
if (new Set(chunks.map((c) => c.id)).size !== chunks.length) throw new Error('duplicate chunk ids');
if (dry) process.exit(0);
if (!token) {
  console.error('ASK_INDEX_TOKEN is not set: nothing synced.');
  process.exit(1);
}

async function call(method: string, route: string, body?: unknown): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${api}${route}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (r.ok) return r.json();
    const text = await r.text();
    if (attempt >= 4 || r.status < 500) throw new Error(`${method} ${route}: ${r.status} ${text.slice(0, 200)}`);
    await new Promise((res) => setTimeout(res, 2000 * attempt));
  }
}

const { ids: have } = (await call('GET', '/admin/manifest')) as { ids: Record<string, string> };
const changed = chunks.filter((c) => have[c.id] !== c.hash);
const current = new Set(chunks.map((c) => c.id));
const removed = Object.keys(have).filter((id) => !current.has(id));
console.log(`index has ${Object.keys(have).length}; ${changed.length} new or changed, ${removed.length} removed`);

const batches: Out[][] = [];
for (let i = 0; i < changed.length; i += BATCH) batches.push(changed.slice(i, i + BATCH));
let done = 0;
async function worker(): Promise<void> {
  for (let b = batches.shift(); b; b = batches.shift()) {
    await call('POST', '/admin/upsert', { chunks: b });
    done += b.length;
    if (done % (BATCH * 10) < BATCH || done === changed.length) console.log(`upserted ${done}/${changed.length}`);
  }
}
await Promise.all(Array.from({ length: PARALLEL }, worker));
for (let i = 0; i < removed.length; i += 500) {
  await call('POST', '/admin/delete', { ids: removed.slice(i, i + 500) });
}
console.log(`done: ${changed.length} upserted, ${removed.length} deleted`);
