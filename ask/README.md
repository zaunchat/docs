# Ask the docs

A Cloudflare Worker that answers a reader's question from these docs, with links to the pages it
used. The site's **Ask** button (`src/components/Ask.astro`, <kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>I</kbd>)
calls it; the rest of the site doesn't need it, or JavaScript.

Live at `https://zaun-docs-ask.citizen6775.workers.dev` (build the site with `PUBLIC_ASK_API` to
point it elsewhere, or `PUBLIC_ASK_API=` to leave the button out).

## How it works

```
question ─▶ Worker ─▶ checks (origin, length, burst limit, answer cache, daily counts)
                   ─▶ Workers AI embedding (@cf/qwen/qwen3-embedding-0.6b, "queries")
                   ─▶ Vectorize (zaun-docs, 1024 dims, cosine): best 12 chunks
                   ─▶ at most 6 excerpts, 3 a page, 8,000 characters, score ≥ 0.45
                   ─▶ Workers AI model (deepseek-v4.1-flash, gpt-oss-120b if it fails first),
                      fixed system prompt, excerpts and question as tagged data, ≤ 700 tokens out
                   ─▶ NDJSON stream to the page: sources, answer text, done
```

Nothing close enough in the index means "I don't know from the docs." without calling a model.
Sources shown to the reader come from the index, never from the model; the page renders the answer
from text nodes and links only `[n]` citations to those sources.

**Why Vectorize, not AI Search:** the index is built from the Markdown pages the site already
publishes, chunked by heading so every source links to its section; this keeps chunking, anchors,
the score floor, the prompt and the "I don't know" rule in our code and under test.

### The index

`scripts/sync-index.ts` chunks a built site (`dist/**/*.md`; `src/chunk.ts`: by `##`/`###`
heading, at most 1,800 characters, short sections merged), checks every anchor exists in the page's
HTML, then asks the Worker for its manifest (chunk id → content hash) and sends only new or changed
chunks to `/admin/upsert` (the Worker embeds them, 32 at a time) and removed ids to `/admin/delete`.
The Deploy workflow runs it after every deploy (`index` job, `ASK_INDEX_TOKEN` secret). The
protocol crate's thousand item pages are left out; everything else is indexed.

```sh
cd ask && npm ci
node scripts/sync-index.ts ../dist --dry-run            # count chunks
ASK_INDEX_TOKEN=… node scripts/sync-index.ts ../dist    # sync
```

### Limits

| Limit | Value | Where |
|---|---|---|
| Question length | 3 to 300 characters | `src/limits.ts` |
| Burst, per address | 10 a minute, cached answers included (approximate, per location) | `ASK_BURST` rate-limit binding |
| Per address, a minute | 10 questions sent to a model (exact) | Durable Object |
| Per address, a day (UTC) | 60 questions | `ADDRESS_DAILY`, Durable Object |
| Everyone, a day (UTC) | 400 questions answered by a model, then "busy" | `DAILY_BUDGET`, Durable Object |
| Answer cache | 1 hour, by normalised question (hash) | `CACHE_SECONDS`, Durable Object |
| Context / output | 8,000 characters of excerpts / 700 tokens | `src/prompt.ts`, `MAX_OUTPUT_TOKENS` |
| Origins | `https://zaunchat.github.io`, local dev | `ALLOWED_ORIGINS` |

Cached answers don't count against the daily limits. Addresses are counted as a hash of the
address, a secret salt (`IP_SALT`) and the day; question text is never logged or stored (the cache
key is a hash; the cached answer lives an hour). `/admin/stats` returns aggregate daily counts only.
There is no Turnstile: it would load a script from another site, which these docs don't do.

## Develop

```sh
cd ask
npm ci
npm test               # chunking, limits, prompt assembly, stream parsing
npm run typecheck
npx wrangler dev       # needs a Cloudflare login (Workers AI and Vectorize run remotely)
node scripts/eval.ts   # ~24 real questions against the deployed Worker; checks citations
```

## Deploy

```sh
npx wrangler vectorize create zaun-docs --dimensions=1024 --metric=cosine   # once
npx wrangler secret put ASK_INDEX_TOKEN    # once; the same value as the repository secret
npx wrangler secret put IP_SALT            # once; any random string
npx wrangler deploy
```

`.github/workflows/ask.yml` tests on every change and deploys from `main` when the repository has a
`CLOUDFLARE_API_TOKEN` secret: an API token for this account with **Workers Scripts: Edit**,
**Workers AI: Read** and **Vectorize: Edit** (account scope). Without it, deploy by hand.
