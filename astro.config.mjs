// The Zaun docs site: Astro + Starlight. Guides are hand-written in src/content/docs; the API
// reference is generated (scripts/ for Rust and WIT, starlight-typedoc for JavaScript).
import { existsSync } from 'node:fs';

import { unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightTypeDoc, { typeDocSidebarGroup } from 'starlight-typedoc';

import remarkBase from './src/plugins/remark-base.mjs';

// Served at https://zaunchat.github.io/docs/ by default; set DOCS_SITE / DOCS_BASE for a
// custom domain (for example DOCS_SITE=https://docs.example.org DOCS_BASE=/).
const site = process.env.DOCS_SITE ?? 'https://zaunchat.github.io';
const base = (process.env.DOCS_BASE ?? '/docs').replace(/\/$/, '') || '/';

// zaun-client's TypeScript types, fetched by `npm run gen:fetch` (CI always fetches).
const jsEntry = '.cache/src/zaun-client/zaun/js/index.d.ts';
const hasJs = existsSync(jsEntry);

// Generated Rust crate overviews present in this build (`npm run gen:rust`).
const rustCrates = ['zaun-client', 'zaun-bot', 'zaun-community-protocol'].filter((c) =>
  existsSync(`src/content/docs/reference/rust/${c}/index.md`),
);

const plugins = hasJs
  ? [
      starlightTypeDoc({
        entryPoints: [jsEntry],
        tsconfig: '.cache/typedoc.tsconfig.json',
        output: 'reference/js',
        sidebar: { label: 'JavaScript API', collapsed: true },
        typeDoc: {
          excludeExternals: true,
          excludePrivate: true,
          skipErrorChecking: true,
          basePath: '.cache/src/zaun-client',
          gitRevision: process.env.ZAUN_CLIENT_REF || 'main',
          sourceLinkTemplate: 'https://github.com/zaunchat/zaun-client/blob/{gitRevision}/{path}#L{line}',
        },
      }),
    ]
  : [];

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  markdown: { processor: unified({ remarkPlugins: [[remarkBase, { base }]] }) },
  integrations: [
    starlight({
      title: 'Zaun',
      description:
        'Documentation for Zaun: private, self-hosted communities over SimpleX. Run a host, build apps with zaun-client, and write bots that run inside your own host.',
      logo: { src: './src/assets/zaun.svg', alt: 'Zaun' },
      favicon: '/favicon.svg',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/zaunchat' }],
      editLink: { baseUrl: 'https://github.com/zaunchat/docs/edit/main/' },
      lastUpdated: false,
      customCss: ['./src/styles/custom.css'],
      components: { PageTitle: './src/components/PageTitle.astro' },
      head: [
        { tag: 'link', attrs: { rel: 'alternate', type: 'text/plain', title: 'llms.txt', href: `${base === '/' ? '' : base}/llms.txt` } },
      ],
      plugins,
      sidebar: [
        {
          label: 'Start here',
          items: ['guide/introduction', 'guide/what-is-zaun', 'guide/quick-start'],
        },
        { label: 'Concepts', items: [{ autogenerate: { directory: 'guide/concepts' } }] },
        { label: 'Running a host', items: [{ autogenerate: { directory: 'guide/host' } }] },
        { label: 'Building a client', items: [{ autogenerate: { directory: 'guide/client' } }] },
        { label: 'Bots', items: [{ autogenerate: { directory: 'guide/bots' } }] },
        { label: 'Examples', items: [{ autogenerate: { directory: 'examples' } }] },
        {
          label: 'Reference',
          items: [
            'reference',
            'reference/zaun-host-cli',
            'reference/configuration',
            'reference/limits',
            {
              label: 'Rust API',
              collapsed: true,
              // Only each crate's overview: its tables link every item page (a thousand entries
              // in every page's sidebar would bloat the site). Search finds the items too.
              items: ['reference/rust', ...rustCrates.map((c) => `reference/rust/${c}`)],
            },
            'reference/javascript',
            ...(hasJs ? [typeDocSidebarGroup] : []),
            { label: 'Bot WIT interface', collapsed: true, items: [{ autogenerate: { directory: 'reference/wit' } }] },
          ],
        },
        { label: 'Resources', items: [{ autogenerate: { directory: 'resources' } }] },
      ],
    }),
  ],
});
