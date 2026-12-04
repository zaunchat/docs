// /robots.txt: everyone, AI crawlers included, may read the docs.
import type { APIRoute } from 'astro';

import { absolute, mdUrl } from '../lib/urls';

const AGENTS = [
  '*',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'anthropic-ai',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
];

export const GET: APIRoute = ({ site }) => {
  const rules = AGENTS.map((a) => `User-agent: ${a}\nAllow: /`).join('\n\n');
  const text = `${rules}\n\nSitemap: ${absolute(site, mdUrl('sitemap-index', '.xml'))}\n# Plain-text guide for language models: ${absolute(site, mdUrl('llms', '.txt'))}\n`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
