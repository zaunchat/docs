// "Ask the docs": a Worker that answers a reader's question from the Zaun docs.
//
//   POST /ask            { question }  → NDJSON stream: sources, answer text, done
//   GET  /health                       → { ok, busy }
//   GET  /admin/manifest               → { ids: { id: hash } }       (bearer ASK_INDEX_TOKEN)
//   POST /admin/upsert   { chunks }    → embeds and upserts            (bearer)
//   POST /admin/delete   { ids }       → removes from the index        (bearer)
//   GET  /admin/stats                  → aggregate daily counts        (bearer)
//
// Retrieval: the question is embedded (Workers AI) and matched in Vectorize; the best excerpts go
// to a Workers AI instruction model with a fixed system prompt. Limits: a per-address burst
// limit (rate-limit binding), a per-address daily count and a global daily budget (the Durable
// Object), a length cap, CORS locked to the docs' origins, a short answer cache. Question text is
// never logged or stored, except as the key of the cached answer (a hash) for an hour.
import { focusQuery } from './prompt';
import { addressKey, allowedOrigin, checkQuestion, day, type Limits } from './limits';
import {
  generated,
  messages,
  MIN_SCORE,
  normalizeQuestion,
  selectContext,
  sources,
  UNKNOWN,
  type Retrieved,
  type Source,
} from './prompt';
import { AskState } from './state';
import { sseText } from './stream';

export { AskState };

export interface Env {
  AI: Ai;
  VECTORIZE: Vectorize;
  STATE: DurableObjectNamespace<AskState>;
  ASK_BURST: RateLimit;
  ALLOWED_ORIGINS: string;
  DOCS_BASE: string;
  MODELS: string;
  EMBED_MODEL: string;
  DAILY_BUDGET: string;
  ADDRESS_DAILY: string;
  MAX_OUTPUT_TOKENS: string;
  CACHE_SECONDS: string;
  ASK_INDEX_TOKEN?: string;
  IP_SALT?: string;
}

interface IndexedChunk {
  id: string;
  hash: string;
  page: string;
  title: string;
  heading: string;
  anchor: string;
  text: string;
}

/** Nearest chunks fetched for the reranker (Vectorize returns metadata for at most 20). */
const TOP_K = 20;
const RERANK_MODEL = '@cf/baai/bge-reranker-base';
/** Chunks given to the reranker, from both queries. */
const RERANK_MAX = 36;
/** Wall-clock cap on one answer's generation. */
const GENERATION_MS = 45_000;

function state(env: Env) {
  return env.STATE.get(env.STATE.idFromName('main'));
}

function limits(env: Env): Limits {
  return { perAddressDay: Number(env.ADDRESS_DAILY) || 60, perAddressMinute: 10, globalDay: Number(env.DAILY_BUDGET) || 400 };
}

function cors(origin: string | null): Record<string, string> {
  return origin
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

/** Constant-time comparison of the admin bearer token. */
function authorized(request: Request, env: Env): boolean {
  const want = env.ASK_INDEX_TOKEN;
  const got = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!want || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

async function embed(env: Env, field: 'queries' | 'documents', texts: string[]): Promise<number[][]> {
  const out = (await env.AI.run(env.EMBED_MODEL as never, { [field]: texts } as never)) as { data?: number[][] };
  if (!out.data || out.data.length !== texts.length) throw new Error('embedding failed');
  return out.data;
}

/**
 * The chunks most likely to answer a question: the nearest vectors above the score floor, then
 * reordered by a cross-encoder (bge-reranker), which reads question and chunk together and finds
 * the section that answers better than vector distance alone. Each result keeps its vector score
 * (the floor) and gets its rerank score as `rank` (the order).
 */
async function retrieve(env: Env, question: string): Promise<Retrieved[]> {
  // Product names ("with zaun-client") pull every page about that product close; a second
  // query without them finds the section about the task itself. Both go to the reranker.
  const queries = [...new Set([question, focusQuery(question)])].filter((q) => q.length >= 3);
  const vectors = await embed(env, 'queries', queries);
  // And the question against hand-written pages only (guides, examples, the CLI and config
  // reference): thousands of generated API items must not crowd out the page that explains.
  const results = await Promise.all([
    ...vectors.map((v) => env.VECTORIZE.query(v, { topK: TOP_K, returnMetadata: 'all' })),
    env.VECTORIZE.query(vectors[0], { topK: 10, returnMetadata: 'all', filter: { kind: 'guide' } }),
  ]);
  const best = new Map<string, VectorizeMatch>();
  for (const m of results.flatMap((r) => r.matches)) {
    if (m.score >= MIN_SCORE && (best.get(m.id)?.score ?? -1) < m.score) best.set(m.id, m);
  }
  const chunks: Retrieved[] = [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, RERANK_MAX)
    .map((m) => {
      const md = (m.metadata ?? {}) as Record<string, string>;
      return {
        page: md.page ?? '',
        title: md.title ?? '',
        heading: md.heading ?? '',
        anchor: md.anchor ?? '',
        text: md.text ?? '',
        score: m.score,
      };
    })
    .filter((c) => c.text);
  if (!chunks.length) return [];
  try {
    const ranked = (await env.AI.run(RERANK_MODEL as never, {
      query: question,
      contexts: chunks.map((c) => ({ text: c.text.slice(0, 1500) })),
    } as never)) as { response?: { id: number; score: number }[] };
    for (const r of ranked.response ?? []) if (chunks[r.id]) chunks[r.id].rank = r.score;
  } catch (e) {
    // Without the reranker, vector order stands.
    console.warn('rerank failed:', e instanceof Error ? e.message : 'unknown error');
  }
  return chunks;
}

/** Runs the models in order until one starts answering; yields the answer's text. */
async function* generate(env: Env, question: string, picked: Retrieved[]): AsyncGenerator<string> {
  const models = env.MODELS.split(',').map((m) => m.trim()).filter(Boolean);
  const msgs = messages(question, picked);
  const maxTokens = Number(env.MAX_OUTPUT_TOKENS) || 700;
  let lastError: unknown;
  for (const model of models) {
    let any = false;
    try {
      const stream = (await env.AI.run(model as never, {
        messages: msgs,
        stream: true,
        max_completion_tokens: maxTokens,
        max_tokens: maxTokens,
        temperature: 0.2,
        reasoning_effort: model.includes('deepseek') ? 'none' : 'low',
      } as never)) as unknown as ReadableStream<Uint8Array>;
      for await (const raw of sseText(stream)) {
        // Some models cite as 【1】 or 【1†source】: the reader's page links [1].
        const piece = raw.replace(/【(\d{1,2})(?:†[^】]*)?】/g, '[$1]');
        any = true;
        yield piece;
      }
      if (any) return;
    } catch (e) {
      // Once text has gone to the reader, a failure ends this answer; another model can't
      // continue it.
      if (any) throw e;
      lastError = e;
    }
  }
  throw lastError ?? new Error('no model answered');
}

const enc = new TextEncoder();
const line = (o: unknown) => enc.encode(`${JSON.stringify(o)}\n`);

function ndjson(headers: Record<string, string>): { response: Response; writer: WritableStreamDefaultWriter<Uint8Array> } {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const response = new Response(readable, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
  return { response, writer: writable.getWriter() };
}

async function ask(request: Request, env: Env, ctx: ExecutionContext, origin: string): Promise<Response> {
  const h = cors(origin);
  if (Number(request.headers.get('Content-Length') ?? '0') > 4096) return json({ error: 'too_long' }, 413, h);
  let body: { question?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, h);
  }
  const check = checkQuestion(body.question);
  if (!check.ok) return json({ error: check.reason }, 400, h);
  const question = check.question;

  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  // The eval (scripts/eval.ts) sends the index token: it skips the per-address limits.
  const admin = authorized(request, env);
  const burst = admin ? { success: true } : await env.ASK_BURST.limit({ key: ip });
  if (!burst.success) return json({ error: 'limit', retryAfter: 60 }, 429, { ...h, 'Retry-After': '60' });

  const st = state(env);
  const gen = await st.generation();
  const cacheKey = `${gen}:${await sha256(normalizeQuestion(question))}`;
  const cached = admin ? null : await st.cacheGet(cacheKey);
  if (cached) {
    ctx.waitUntil(st.tally('cached'));
    const { sources: src, answer } = JSON.parse(cached) as { sources: Source[]; answer: string };
    const { response, writer } = ndjson(h);
    ctx.waitUntil(
      (async () => {
        await writer.write(line({ t: 'sources', sources: src }));
        await writer.write(line({ t: 'delta', text: answer }));
        await writer.write(line({ t: 'done', cached: true }));
        await writer.close();
      })(),
    );
    return response;
  }

  const now = Date.now();
  const decision = admin
    ? ({ ok: true } as const)
    : await st.take(await addressKey(ip, env.IP_SALT ?? 'zaun-docs-ask', day(now)), limits(env), now);
  if (!decision.ok) {
    const status = decision.reason === 'busy' ? 503 : 429;
    const error = { busy: 'busy', address: 'limit_day', minute: 'limit' }[decision.reason];
    return json({ error, retryAfter: decision.retryAfter }, status, {
      ...h,
      'Retry-After': String(decision.retryAfter),
    });
  }

  const { response, writer } = ndjson(h);
  ctx.waitUntil(
    (async () => {
      let answer = '';
      let src: Source[] = [];
      try {
        const picked = selectContext(await retrieve(env, question));
        src = sources(env.DOCS_BASE, picked);
        await writer.write(line({ t: 'sources', sources: src }));
        if (picked.length === 0) {
          // Nothing in the docs is close: say so without asking a model.
          answer = UNKNOWN;
          await writer.write(line({ t: 'delta', text: answer }));
          ctx.waitUntil(st.tally('unknown'));
        } else {
          const deadline = Date.now() + GENERATION_MS;
          for await (const piece of generate(env, question, picked)) {
            answer += piece;
            await writer.write(line({ t: 'delta', text: piece }));
            if (Date.now() > deadline) break;
          }
          ctx.waitUntil(st.tally(answer.startsWith(UNKNOWN) ? 'unknown' : 'answered'));
        }
        await writer.write(line({ t: 'done', cached: false }));
        // An empty retrieval isn't cached: it may be an index still catching up.
        if (answer.trim() && src.length) ctx.waitUntil(st.cachePut(cacheKey, JSON.stringify({ sources: src, answer }), (Number(env.CACHE_SECONDS) || 3600) * 1000));
      } catch (e) {
        console.error('ask failed:', e instanceof Error ? e.message : 'unknown error');
        ctx.waitUntil(st.tally('error'));
        await writer.write(line({ t: 'error', error: 'failed' })).catch(() => {});
      } finally {
        await writer.close().catch(() => {});
      }
    })(),
  );
  return response;
}

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Embeds a batch of chunks (at most 32, the embedding model's batch) and upserts them. */
async function upsert(env: Env, chunks: IndexedChunk[]): Promise<number> {
  if (chunks.length > 32) throw new Error('at most 32 chunks a batch');
  const vectors = await embed(env, 'documents', chunks.map((c) => c.text));
  await env.VECTORIZE.upsert(
    chunks.map((c, i) => ({
      id: c.id,
      values: vectors[i],
      metadata: {
        page: c.page,
        kind: generated(c.page) ? 'api' : 'guide',
        title: c.title,
        heading: c.heading,
        anchor: c.anchor,
        text: c.text.slice(0, 6000),
        hash: c.hash,
      },
    })),
  );
  await state(env).recordUpserts(chunks.map((c) => ({ id: c.id, hash: c.hash })));
  return chunks.length;
}

async function admin(request: Request, env: Env, path: string): Promise<Response> {
  if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);
  const st = state(env);
  if (path === '/admin/manifest' && request.method === 'GET') return json({ ids: await st.manifest() }, 200);
  if (path === '/admin/stats' && request.method === 'GET') return json({ days: await st.stats() }, 200);
  if (path === '/admin/search' && request.method === 'POST') {
    // Retrieval only, with scores: for tuning and the eval. No model runs, nothing is counted.
    const { question } = (await request.json()) as { question: string };
    const matches = await retrieve(env, question);
    return json({ matches: matches.map(({ text, ...m }) => ({ ...m, chars: text.length })), picked: selectContext(matches).map((p) => `${p.page}#${p.anchor}`) }, 200);
  }
  if (path === '/admin/upsert' && request.method === 'POST') {
    const { chunks } = (await request.json()) as { chunks: IndexedChunk[] };
    return json({ upserted: await upsert(env, chunks) }, 200);
  }
  if (path === '/admin/delete' && request.method === 'POST') {
    const { ids } = (await request.json()) as { ids: string[] };
    if (ids.length > 500) return json({ error: 'at most 500 ids a batch' }, 400);
    if (ids.length) await env.VECTORIZE.deleteByIds(ids);
    await st.recordDeletes(ids);
    return json({ deleted: ids.length }, 200);
  }
  return json({ error: 'not_found' }, 404);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const origin = allowedOrigin(request.headers.get('Origin'), env.ALLOWED_ORIGINS);
    if (url.pathname.startsWith('/admin/')) return admin(request, env, url.pathname);
    if (url.pathname === '/ask' || url.pathname === '/health') {
      if (request.method === 'OPTIONS') return new Response(null, { status: origin ? 204 : 403, headers: cors(origin) });
      // Browsers on other sites are refused (no CORS headers either). Scripts can fake an
      // Origin; the limits are what stop them.
      if (!origin) return json({ error: 'origin' }, 403, cors(null));
      if (url.pathname === '/health' && request.method === 'GET') {
        return json({ ok: true, busy: await state(env).busy(limits(env)) }, 200, cors(origin));
      }
      if (url.pathname === '/ask' && request.method === 'POST') return ask(request, env, ctx, origin);
      return json({ error: 'method' }, 405, cors(origin));
    }
    return new Response('Ask the Zaun docs: https://zaunchat.github.io/docs/\n', {
      status: url.pathname === '/' ? 200 : 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  },
} satisfies ExportedHandler<Env>;
