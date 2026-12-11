// The docs' Markdown pages (`dist/<page>.md`, as the site publishes them) cut into chunks for the
// index: one chunk per section (by `##`/`###` heading), long sections split on paragraph
// boundaries outside code fences, short ones merged into the next. Pure: the index script and
// the tests use it; the Worker never chunks.

export interface Page {
  /** Content id, as `api/index.json` names it: `guide/bots/installing`, `index`. */
  id: string;
  /** The page's Markdown, as `<page>.md` serves it (`# Title`, `> description`, body). */
  markdown: string;
}

export interface Chunk {
  /** Stable for a page and section: `<page id>#<anchor>~<n>`, hashed to fit Vectorize's 64 bytes. */
  key: string;
  page: string;
  title: string;
  /** The section's heading path below the page title (`From the command line`), or "". */
  heading: string;
  /** The heading's HTML id on the page, or "" for the top of the page. */
  anchor: string;
  /** What is embedded and given to the model: the page title, the heading path, the text. */
  text: string;
}

export const MAX_CHARS = 1800;
export const MIN_CHARS = 300;

/** The HTML id Starlight (github-slugger) gives a heading. */
export function slug(heading: string): string {
  return plainHeading(heading)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

/** A Markdown heading's text as the page shows it: no code ticks, emphasis or link targets. */
export function plainHeading(heading: string): string {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(^|\W)[*_](\S.*?)[*_](?=\W|$)/g, '$1$2')
    .trim();
}

interface Section {
  path: string[];
  anchor: string;
  lines: string[];
}

/** Splits a body into sections at `##` and `###` headings, ignoring `#` inside code fences. */
function sections(body: string): Section[] {
  const out: Section[] = [{ path: [], anchor: '', lines: [] }];
  const seen = new Map<string, number>();
  let fence: string | null = null;
  let h2 = '';
  for (const line of body.split('\n')) {
    const f = line.match(/^\s*(```+|~~~+)/);
    if (f) {
      if (fence === null) fence = f[1];
      else if (line.trim().startsWith(fence)) fence = null;
    }
    const h = fence === null && !f ? line.match(/^(#{2,6})\s+(.+?)\s*#*\s*$/) : null;
    if (h) {
      const text = plainHeading(h[2]);
      // Every heading gets an id (duplicates numbered as github-slugger does), even the deeper
      // ones that don't start a chunk.
      let id = slug(h[2]);
      const n = seen.get(id);
      seen.set(id, (n ?? -1) + 1);
      if (n !== undefined) id = `${id}-${n + 1}`;
      if (h[1].length <= 3) {
        if (h[1].length === 2) h2 = text;
        const path = h[1].length === 2 ? [text] : h2 ? [h2, text] : [text];
        out.push({ path, anchor: id, lines: [] });
        continue;
      }
    }
    out[out.length - 1].lines.push(line);
  }
  return out;
}

/** Cuts text longer than `max` at blank lines outside code fences (a fence too long stays whole). */
export function split(text: string, max = MAX_CHARS): string[] {
  if (text.length <= max) return [text];
  const blocks: string[] = [];
  let cur: string[] = [];
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (!fence && line.trim() === '' && cur.length) {
      blocks.push(cur.join('\n'));
      cur = [];
      continue;
    }
    cur.push(line);
  }
  if (cur.length) blocks.push(cur.join('\n'));
  const out: string[] = [];
  const pieces = blocks.flatMap((b) => (b.length > max && !/^\s*(```|~~~)/.test(b) ? cut(b, max) : [b]));
  let acc = '';
  for (const b of pieces) {
    if (acc && acc.length + b.length + 2 > max) {
      out.push(acc);
      acc = b;
    } else acc = acc ? `${acc}\n\n${b}` : b;
  }
  if (acc) out.push(acc);
  return out;
}

/** A paragraph longer than `max`, cut at the last line break or space before it. */
function cut(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let at = rest.lastIndexOf('\n', max);
    if (at < max / 2) at = rest.lastIndexOf(' ', max);
    if (at < max / 2) at = max;
    out.push(rest.slice(0, at).trimEnd());
    rest = rest.slice(at).trimStart();
  }
  if (rest) out.push(rest);
  return out;
}

/** The page's title (`# Title`) and body without the title and description lines. */
export function parsePage(markdown: string): { title: string; description: string; body: string } {
  const m = markdown.match(/^#\s+(.+)\n+(?:>\s?(.*)\n+)?/);
  if (!m) return { title: '', description: '', body: markdown };
  return { title: m[1].trim(), description: (m[2] ?? '').trim(), body: markdown.slice(m[0].length) };
}

/** A page's chunks, in page order. */
export function chunkPage(page: Page): Chunk[] {
  const { title, description, body } = parsePage(page.markdown);
  const secs = sections(body)
    .map((s) => ({ ...s, text: s.lines.join('\n').trim() }))
    .filter((s, i) => s.text || i === 0);
  if (secs.length && description) secs[0].text = `${description}\n\n${secs[0].text}`.trim();

  // Merge a short section into the next one of the page (the first keeps its anchor), so a
  // heading with two lines under it doesn't become a chunk of its own.
  const merged: { path: string[]; anchor: string; text: string }[] = [];
  for (const s of secs) {
    const prev = merged[merged.length - 1];
    if (prev && prev.text.length < MIN_CHARS && prev.text.length + s.text.length < MAX_CHARS) {
      const head = s.path.length ? `${'#'.repeat(s.path.length + 1)} ${s.path[s.path.length - 1]}\n\n` : '';
      prev.text = `${prev.text}\n\n${head}${s.text}`.trim();
      continue;
    }
    if (!s.text) continue;
    merged.push({ path: s.path, anchor: s.anchor, text: s.text });
  }

  const out: Chunk[] = [];
  for (const s of merged) {
    const heading = s.path.join(' › ');
    split(s.text).forEach((part, n) => {
      out.push({
        key: `${page.id}#${s.anchor}~${n}`,
        page: page.id,
        title,
        heading,
        anchor: s.anchor,
        text: `${title}${heading ? ` › ${heading}` : ''}\n\n${part}`,
      });
    });
  }
  return out;
}

/** Which pages are indexed: everything but the protocol crate's thousand item pages. */
export function indexed(id: string): boolean {
  return !id.startsWith('reference/rust/zaun-community-protocol/');
}

/** A short, stable id for a chunk key (Vectorize ids are at most 64 bytes). */
export async function chunkId(key: string): Promise<string> {
  return (await sha256(key)).slice(0, 40);
}

export async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
