// /llms.txt (https://llmstxt.org): what Zaun is, and every page as a Markdown link.
import type { APIRoute } from 'astro';

import { pagesBySection } from '../lib/pages';
import { absolute, mdUrl } from '../lib/urls';

export const GET: APIRoute = async ({ site }) => {
  const sections = await pagesBySection();
  const lines = [
    '# Zaun',
    '',
    '> Zaun is a private, self-hosted community platform (channels, roles, voice, bots) that runs over SimpleX: a community lives on a small host its owner runs (`zaun-host`), apps and bots talk to it with `zaun-client` (Rust, and JavaScript/WebAssembly), and bots written with `zaun-bot` (TypeScript with `@zaun/bot`, the default, or Rust) run as sandboxed WebAssembly inside the host itself. Bot examples are given in TypeScript first, then Rust.',
    '',
    'Every page below is plain Markdown. Also available: the whole site in one file at ' +
      `${absolute(site, mdUrl('llms-full', '.txt'))}, and a JSON index of pages at ${absolute(site, mdUrl('api/index', '.json'))}.`,
    '',
    'Code repositories: https://github.com/zaunchat/zaun-community (host), https://github.com/zaunchat/zaun-client (client library), https://github.com/zaunchat/zaun-bot (bot SDKs: `@zaun/bot` for TypeScript in sdk/js, the `zaun-bot` crate for Rust).',
    '',
  ];
  for (const [title, pages] of sections) {
    const optional = title.startsWith('Reference:');
    lines.push(`## ${optional ? `Optional: ${title}` : title}`, '');
    for (const p of pages) {
      const desc = p.data.description ? `: ${p.data.description}` : '';
      lines.push(`- [${p.data.title}](${absolute(site, mdUrl(p.id))})${desc}`);
    }
    lines.push('');
  }
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
