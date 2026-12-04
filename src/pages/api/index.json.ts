// /api/index.json: every page with its title, section, description and URLs, for agents and
// tools that want a machine-readable map of the site.
import type { APIRoute } from 'astro';

import { pagesBySection } from '../../lib/pages';
import { absolute, mdUrl, pageUrl } from '../../lib/urls';

export const GET: APIRoute = async ({ site }) => {
  const sections = await pagesBySection();
  const pages = [...sections].flatMap(([section, list]) =>
    list.map((p) => ({
      id: p.id,
      title: p.data.title,
      section,
      description: p.data.description ?? null,
      url: absolute(site, pageUrl(p.id)),
      markdown: absolute(site, mdUrl(p.id)),
    })),
  );
  const body = {
    name: 'Zaun documentation',
    llms: absolute(site, mdUrl('llms', '.txt')),
    llms_full: absolute(site, mdUrl('llms-full', '.txt')),
    rust_api_html: absolute(site, mdUrl('api/rust/', '')),
    pages,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
