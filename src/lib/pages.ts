// Every documentation page, in the order the site is meant to be read, for llms.txt,
// llms-full.txt and api/index.json.
import { getCollection, type CollectionEntry } from 'astro:content';

export type Page = CollectionEntry<'docs'>;

/** Sections in reading order; a page belongs to the first whose prefix matches its id. */
export const SECTIONS: { title: string; prefix: string }[] = [
  { title: 'Start here', prefix: 'guide/introduction' },
  { title: 'Start here', prefix: 'guide/what-is-zaun' },
  { title: 'Start here', prefix: 'guide/quick-start' },
  { title: 'Start here', prefix: 'guide/web-app' },
  { title: 'Concepts', prefix: 'guide/concepts/' },
  { title: 'Running a host', prefix: 'guide/host/' },
  { title: 'Building a client (zaun-client)', prefix: 'guide/client/' },
  { title: 'Bots (zaun-bot: TypeScript and Rust)', prefix: 'guide/bots/' },
  { title: 'Examples', prefix: 'examples' },
  { title: 'Reference: TypeScript bot API (@zaun/bot)', prefix: 'reference/js/zaun-bot' },
  { title: 'Reference: JavaScript client API (zaun-client)', prefix: 'reference/js/' },
  { title: 'Reference: Rust API', prefix: 'reference/rust' },
  { title: 'Reference: bot WIT interface', prefix: 'reference/wit' },
  { title: 'Reference', prefix: 'reference' },
  { title: 'Resources', prefix: 'resources/' },
  { title: 'Home', prefix: 'index' },
];

export function sectionOf(id: string): string {
  return SECTIONS.find((s) => id === s.prefix || id.startsWith(s.prefix))?.title ?? 'Other';
}

/** All pages grouped by section, sections in [`SECTIONS`] order, pages by id. */
export async function pagesBySection(): Promise<Map<string, Page[]>> {
  const order = (p: Page) => p.data.sidebar?.order ?? 1_000;
  const pages = (await getCollection('docs')).sort((a, b) => {
    const dir = (id: string) => id.split('/').slice(0, -1).join('/');
    return dir(a.id).localeCompare(dir(b.id)) || order(a) - order(b) || a.id.localeCompare(b.id);
  });
  const out = new Map<string, Page[]>();
  for (const s of SECTIONS) if (!out.has(s.title)) out.set(s.title, []);
  for (const p of pages) {
    const key = sectionOf(p.id);
    if (!out.has(key)) out.set(key, []);
    out.get(key)?.push(p);
  }
  for (const [k, v] of out) if (v.length === 0) out.delete(k);
  return out;
}
