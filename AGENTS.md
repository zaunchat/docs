# AGENTS.md: working on the Zaun docs

The Zaun documentation site: Astro + Starlight. Guides are hand-written; the API reference is
generated from the code repositories. Read `README.md` first.

## Map

| Path | What |
|---|---|
| `src/content/docs/guide/` | the guide: concepts, host, client, bots (hand-written) |
| `src/content/docs/examples/` | complete examples; bot examples are copied from zaun-bot's `examples/` |
| `src/content/docs/reference/*.md(x)` | hand-written reference landing pages, CLI, configuration, limits |
| `src/content/docs/reference/{rust/*/,js/zaun-bot/,js/zaun-client/,wit/*}` | **generated; never edit** (git-ignored) |
| `src/content/docs/resources/` | FAQ, glossary, coming soon, AI usage |
| `src/pages/` | machine-readable endpoints: `[...slug].md`, `llms.txt`, `llms-full.txt`, `api/index.json`, `robots.txt` |
| `src/lib/markdown.ts` | turns MDX components into plain Markdown for the `.md` and llms outputs |
| `src/plugins/remark-base.mjs` | prefixes the base path (`/docs`) to root-relative links |
| `scripts/` | fetching sources, generating the reference, the link check |
| `src/components/` | Starlight overrides: `PageTitle` (Markdown links), `Search` (search plus `Ask`) |
| `src/routeData.ts` | route middleware: no "Edit page" link on generated reference pages |
| `ask/` | the "Ask the docs" Cloudflare Worker (Workers AI + Vectorize) and its index sync; see `ask/README.md` |
| `astro.config.mjs` | site, base, sidebar, plugins |

## Commands

```sh
npm ci
npm run dev
npm run gen:fetch && npm run gen:wit && ZAUN_DOCS_SKIP_HEAVY=1 npm run gen:rust
npm run build        # astro build + scripts/check-links.mjs
```

A change is done when `npm run build` passes (0 broken links, 0 broken anchors). For `ask/`:
`cd ask && npm ci && npm test && npm run typecheck`.

## Writing rules

- **Accuracy first.** Every API, flag and config key must exist on the `main` branch of its
  repository. Check the code (`.cache/src/...` after `gen:fetch`) before documenting it. Features
  that are not on `main` go only in `resources/coming-soon.md`.
- **Don't publish private design documents.** zaun-community's `docs/` directory is not public;
  never copy from it or cite its section numbers. Explain in your own words.
- **Don't name or compare with other chat platforms.** Describe Zaun on its own terms. The only page
  that mentions porting from elsewhere is `guide/bots/porting-a-bot.md`, and it stays neutral.
- **Links** are root-relative without the base (`/guide/host/first-run/`), with a trailing slash.
- **Language tabs, TypeScript/JavaScript first.** Code in more than one language goes in
  `<Tabs syncKey="lang">`. Bot pages: `<TabItem label="TypeScript">` (`@zaun/bot`) **first**, then
  `<TabItem label="Rust">` (the `zaun-bot` crate); TypeScript is the default and every bot sample
  has both. Client pages: `<TabItem label="JavaScript">` first, then `<TabItem label="Rust">`.
  Both variants must be complete (the HTML holds all tabs; the `.md` copies list them in order).
  Bot examples in `examples/` are generated from zaun-bot's `examples/ts/*` and `examples/rust/*`. Only use Starlight components that `src/lib/markdown.ts`
  converts (Tabs, TabItem, Steps, Aside or `:::note`, Card, CardGrid, LinkCard, LinkButton,
  FileTree, Badge), so the Markdown versions stay complete.
- **Frontmatter:** `title` and `description` (quoted), and `sidebar.order` to place the page.
- Plain, short sentences; no secrets, keys, real invite links or personal data in examples.

## Never

- Edit generated files, or commit `.cache/`, `dist/` or `public/api/rust/`.
- Load remote scripts or fonts in the site (privacy); keep everything self-hosted.
- Add an unpinned dependency: versions in `package.json` are exact.
