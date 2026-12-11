// The Zaun docs site: Astro + Starlight. Guides are hand-written in src/content/docs; the API
// reference is generated (scripts/ for Rust and WIT, starlight-typedoc for JavaScript).
import { existsSync } from 'node:fs';

import { unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { createStarlightTypeDocPlugin } from 'starlight-typedoc';

import remarkBase from './src/plugins/remark-base.mjs';

// Served at https://zaunchat.github.io/docs/ by default; set DOCS_SITE / DOCS_BASE for a
// custom domain (for example DOCS_SITE=https://docs.example.org DOCS_BASE=/).
const site = process.env.DOCS_SITE ?? 'https://zaunchat.github.io';
const base = (process.env.DOCS_BASE ?? '/docs').replace(/\/$/, '') || '/';

// zaun-client's TypeScript types and the @zaun/bot SDK's sources, fetched by `npm run gen:fetch`
// (CI always fetches). Each gets its own generated section under reference/js/.
const clientEntry = '.cache/src/zaun-client/zaun/js/index.d.ts';
const botEntry = '.cache/src/zaun-bot/sdk/js/src/index.ts';
const hasClient = existsSync(clientEntry);
const hasBot = existsSync(botEntry);

// Generated Rust crate overviews present in this build (`npm run gen:rust`).
const rustCrates = ['zaun-client', 'zaun-bot', 'zaun-community-protocol'].filter((c) =>
  existsSync(`src/content/docs/reference/rust/${c}/index.md`),
);

const [clientTypeDoc, clientSidebar] = createStarlightTypeDocPlugin();
const [botTypeDoc, botSidebar] = createStarlightTypeDocPlugin();
const typeDocCommon = {
  excludeExternals: true,
  excludePrivate: true,
  skipErrorChecking: true,
  // Describe Zaun on its own terms (see scripts/typedoc-neutral.mjs).
  plugin: ['./scripts/typedoc-neutral.mjs'],
};

const plugins = [
  ...(hasBot
    ? [
        botTypeDoc({
          entryPoints: [botEntry],
          tsconfig: '.cache/typedoc-bot.tsconfig.json',
          output: 'reference/js/zaun-bot',
          sidebar: { label: '@zaun/bot (TypeScript bots)', collapsed: true },
          typeDoc: {
            ...typeDocCommon,
            basePath: '.cache/src/zaun-bot',
            // The WIT bindings' module declarations (`zaun:bot/...`) are an implementation detail;
            // the SDK's own types document them.
            exclude: ['**/src/generated/**'],
            gitRevision: process.env.ZAUN_BOT_REF || 'main',
            sourceLinkTemplate: 'https://github.com/zaunchat/zaun-bot/blob/{gitRevision}/{path}#L{line}',
          },
        }),
      ]
    : []),
  ...(hasClient
    ? [
        clientTypeDoc({
          entryPoints: [clientEntry],
          tsconfig: '.cache/typedoc.tsconfig.json',
          output: 'reference/js/zaun-client',
          sidebar: { label: 'zaun-client (JavaScript)', collapsed: true },
          typeDoc: {
            ...typeDocCommon,
            basePath: '.cache/src/zaun-client',
            gitRevision: process.env.ZAUN_CLIENT_REF || 'main',
            sourceLinkTemplate: 'https://github.com/zaunchat/zaun-client/blob/{gitRevision}/{path}#L{line}',
          },
        }),
      ]
    : []),
];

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
      // Code: GitHub's soft themes, on the page's own code surface; the copy button stays visible.
      expressiveCode: {
        themes: ['github-dark-dimmed', 'github-light'],
        useStarlightUiThemeColors: true,
        styleOverrides: {
          borderRadius: '0.5rem',
          borderColor: 'var(--sl-color-hairline-light)',
          codeBackground: 'var(--zaun-code-bg)',
          codeFontSize: '0.875rem',
          codeLineHeight: '1.6',
          frames: {
            frameBoxShadowCssValue: 'none',
            editorActiveTabIndicatorTopColor: 'transparent',
            terminalBackground: 'var(--zaun-code-bg)',
            terminalTitlebarBackground: 'var(--zaun-code-bg)',
            terminalTitlebarBorderBottomColor: 'var(--sl-color-hairline-light)',
            editorTabBarBackground: 'var(--zaun-code-bg)',
            editorActiveTabBackground: 'var(--zaun-code-bg)',
            editorTabBarBorderBottomColor: 'var(--sl-color-hairline-light)',
            inlineButtonForeground: 'var(--sl-color-gray-2)',
            inlineButtonBorder: 'var(--sl-color-gray-4)',
            inlineButtonBorderOpacity: '0.6',
            inlineButtonBackground: 'var(--sl-color-gray-6)',
            inlineButtonBackgroundIdleOpacity: '1',
            inlineButtonBackgroundHoverOrFocusOpacity: '1',
          },
        },
      },
      components: { PageTitle: './src/components/PageTitle.astro', Search: './src/components/Search.astro' },
      routeMiddleware: './src/routeData.ts',
      head: [
        { tag: 'link', attrs: { rel: 'alternate', type: 'text/plain', title: 'llms.txt', href: `${base === '/' ? '' : base}/llms.txt` } },
      ],
      plugins,
      // The guide's sections stay open; Examples, Reference and Resources open on their own pages.
      sidebar: [
        {
          label: 'Start here',
          items: ['guide/introduction', 'guide/what-is-zaun', 'guide/quick-start', 'guide/web-app'],
        },
        { label: 'Concepts', items: [{ autogenerate: { directory: 'guide/concepts' } }] },
        { label: 'Running a host', items: [{ autogenerate: { directory: 'guide/host' } }] },
        { label: 'Building a client', items: [{ autogenerate: { directory: 'guide/client' } }] },
        { label: 'Bots', items: [{ autogenerate: { directory: 'guide/bots' } }] },
        { label: 'Examples', collapsed: true, items: [{ autogenerate: { directory: 'examples' } }] },
        {
          label: 'Reference',
          collapsed: true,
          items: [
            'reference',
            'reference/zaun-host-cli',
            'reference/configuration',
            'reference/limits',
            'reference/typescript-bots',
            ...(hasBot ? [botSidebar] : []),
            'reference/javascript',
            ...(hasClient ? [clientSidebar] : []),
            {
              label: 'Rust API',
              collapsed: true,
              // Only each crate's overview: its tables link every item page (a thousand entries
              // in every page's sidebar would bloat the site). Search finds the items too.
              items: ['reference/rust', ...rustCrates.map((c) => `reference/rust/${c}`)],
            },
            { label: 'Bot WIT interface', collapsed: true, items: [{ autogenerate: { directory: 'reference/wit' } }] },
          ],
        },
        { label: 'Resources', collapsed: true, items: [{ autogenerate: { directory: 'resources' } }] },
      ],
    }),
  ],
});
