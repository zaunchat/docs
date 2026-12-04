// Every page as raw Markdown at `<page>.md` (for example `/guide/introduction.md`).
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';

import { pageMarkdown } from '../lib/markdown';

export const getStaticPaths: GetStaticPaths = async () => {
  const pages = await getCollection('docs');
  return pages.map((page) => ({ params: { slug: page.id }, props: { page } }));
};

export const GET: APIRoute = ({ props }) => {
  const { page } = props as { page: Awaited<ReturnType<typeof getCollection<'docs'>>>[number] };
  const md = pageMarkdown(page.data.title, page.data.description, page.body ?? '');
  return new Response(md, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
