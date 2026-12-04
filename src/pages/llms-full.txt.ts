// /llms-full.txt: every page's Markdown in reading order, in one file.
import type { APIRoute } from 'astro';

import { pageMarkdown } from '../lib/markdown';
import { pagesBySection } from '../lib/pages';
import { absolute, pageUrl } from '../lib/urls';

export const GET: APIRoute = async ({ site }) => {
  const sections = await pagesBySection();
  const parts: string[] = [
    '# Zaun documentation (full text)',
    '',
    'All guide, example and reference pages of the Zaun docs, as Markdown. Each page starts with its URL.',
    '',
  ];
  for (const [title, pages] of sections) {
    parts.push(`\n\n<!-- section: ${title} -->\n`);
    for (const p of pages) {
      parts.push(`\n---\nurl: ${absolute(site, pageUrl(p.id))}\n---\n`);
      parts.push(pageMarkdown(p.data.title, p.data.description, p.body ?? ''));
    }
  }
  return new Response(parts.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
