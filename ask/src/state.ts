// The Worker's one Durable Object (a single instance, "main"): today's counts (per hashed
// address, global, and aggregate counters), the short answer cache, and the index manifest (which
// chunk ids are in Vectorize, with their content hashes). SQLite-backed; one instance is plenty at
// this scale and makes every count exact.
import { DurableObject } from 'cloudflare:workers';

import { day, decide, minute, type Decision, type Limits } from './limits';

export class AskState extends DurableObject {
  private sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, key));
      CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, expires INTEGER NOT NULL, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS chunks (id TEXT PRIMARY KEY, hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  private count(dayKey: string, key: string): number {
    const row = this.sql.exec<{ n: number }>('SELECT n FROM counts WHERE day = ? AND key = ?', dayKey, key).toArray()[0];
    return row?.n ?? 0;
  }

  private bump(dayKey: string, key: string, by = 1): void {
    this.sql.exec(
      'INSERT INTO counts (day, key, n) VALUES (?, ?, ?) ON CONFLICT (day, key) DO UPDATE SET n = n + excluded.n',
      dayKey,
      key,
      by,
    );
  }

  /** Counts one question for an address and for everyone, if the limits allow it. */
  take(address: string, limits: Limits, now = Date.now()): Decision {
    const d = day(now);
    this.sql.exec('DELETE FROM counts WHERE day < ?', day(now - 7 * 86_400_000));
    // Address rows live one day only: they are hashes with the day in them, of no use later.
    this.sql.exec("DELETE FROM counts WHERE day < ? AND key LIKE 'a:%'", d);
    const m = `a:${address}@${minute(now)}`;
    this.sql.exec("DELETE FROM counts WHERE key LIKE 'a:%@%' AND key NOT LIKE ?", `%@${minute(now)}`);
    const decision = decide(this.count(d, `a:${address}`), this.count(d, 'global'), limits, now, this.count(d, m));
    if (decision.ok) {
      this.bump(d, `a:${address}`);
      this.bump(d, m);
      this.bump(d, 'global');
    } else this.bump(d, `limited:${decision.reason}`);
    return decision;
  }

  /** Whether today's global budget is spent. */
  busy(limits: Limits, now = Date.now()): boolean {
    return this.count(day(now), 'global') >= limits.globalDay;
  }

  /** Aggregate counters only (`cached`, `unknown`, `error`, …): never question text. */
  tally(key: string, now = Date.now()): void {
    this.bump(day(now), `t:${key}`);
  }

  stats(): Record<string, Record<string, number>> {
    const out: Record<string, Record<string, number>> = {};
    for (const r of this.sql.exec<{ day: string; key: string; n: number }>(
      "SELECT day, key, n FROM counts WHERE key NOT LIKE 'a:%' ORDER BY day",
    )) {
      (out[r.day] ??= {})[r.key] = r.n;
    }
    return out;
  }

  cacheGet(key: string, now = Date.now()): string | null {
    const row = this.sql.exec<{ body: string }>('SELECT body FROM cache WHERE key = ? AND expires > ?', key, now).toArray()[0];
    return row?.body ?? null;
  }

  cachePut(key: string, body: string, ttlMs: number, now = Date.now()): void {
    this.sql.exec('DELETE FROM cache WHERE expires <= ?', now);
    this.sql.exec('INSERT OR REPLACE INTO cache (key, expires, body) VALUES (?, ?, ?)', key, now + ttlMs, body);
  }

  /** The index generation: bumped by every sync that changed something, part of cache keys. */
  generation(): string {
    return this.sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'gen'").toArray()[0]?.value ?? '0';
  }

  manifest(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const r of this.sql.exec<{ id: string; hash: string }>('SELECT id, hash FROM chunks')) out[r.id] = r.hash;
    return out;
  }

  recordUpserts(rows: { id: string; hash: string }[]): void {
    for (const r of rows) this.sql.exec('INSERT OR REPLACE INTO chunks (id, hash) VALUES (?, ?)', r.id, r.hash);
    this.bumpGeneration();
  }

  recordDeletes(ids: string[]): void {
    for (const id of ids) this.sql.exec('DELETE FROM chunks WHERE id = ?', id);
    this.bumpGeneration();
  }

  private bumpGeneration(): void {
    this.sql.exec(
      "INSERT INTO meta (key, value) VALUES ('gen', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
      String(Date.now()),
    );
    this.sql.exec('DELETE FROM cache');
  }
}
