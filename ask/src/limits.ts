// The abuse limits' decisions, pure, so the tests can drive them. The Durable Object
// (`state.ts`) keeps the counts; the Workers rate-limit binding in front catches bursts early.

export interface Limits {
  /** Questions one address may ask a day (UTC). */
  perAddressDay: number;
  /**
   * Questions one address may send to a model a minute. Exact (counted in the Durable Object);
   * the rate-limit binding in front of it is approximate and also covers cached answers.
   */
  perAddressMinute: number;
  /** Questions answered by the model a day, for everyone: past it the feature says "busy". */
  globalDay: number;
}

export type Decision = { ok: true } | { ok: false; reason: 'minute' | 'address' | 'busy'; retryAfter: number };

/** Questions longer than this are refused before anything runs. */
export const MAX_QUESTION = 300;
export const MIN_QUESTION = 3;

/** The UTC day a time falls in, as the counts are keyed: `2026-12-11`. */
export function day(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Seconds until the next UTC midnight (at least 1). */
export function secondsToMidnight(now: number): number {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return Math.max(1, Math.ceil((next.getTime() - now) / 1000));
}

/**
 * Whether one more question may go to the model, given today's counts before it. The global
 * budget is checked first: when it is spent, everyone gets "busy", whatever their own count.
 */
export function decide(addressCount: number, globalCount: number, limits: Limits, now: number, minuteCount = 0): Decision {
  if (globalCount >= limits.globalDay) return { ok: false, reason: 'busy', retryAfter: secondsToMidnight(now) };
  if (addressCount >= limits.perAddressDay) return { ok: false, reason: 'address', retryAfter: secondsToMidnight(now) };
  if (minuteCount >= limits.perAddressMinute) return { ok: false, reason: 'minute', retryAfter: 60 - (Math.floor(now / 1000) % 60) };
  return { ok: true };
}

/** The UTC minute a time falls in, for the per-minute count: `2026-12-11T12:00`. */
export function minute(now: number): string {
  return new Date(now).toISOString().slice(0, 16);
}

export type QuestionCheck = { ok: true; question: string } | { ok: false; reason: 'empty' | 'too_short' | 'too_long' };

/** A question as received: trimmed, and refused when empty, too short or too long. */
export function checkQuestion(raw: unknown): QuestionCheck {
  if (typeof raw !== 'string') return { ok: false, reason: 'empty' };
  const question = raw.trim();
  if (!question) return { ok: false, reason: 'empty' };
  if ([...question].length < MIN_QUESTION) return { ok: false, reason: 'too_short' };
  if ([...question].length > MAX_QUESTION) return { ok: false, reason: 'too_long' };
  return { ok: true, question };
}

/**
 * The key an address is counted under: a hash of the address with a secret salt and the day, so
 * the store never holds an address and yesterday's keys can't be linked to today's.
 */
export async function addressKey(ip: string, salt: string, dayKey: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}\n${dayKey}\n${ip}`));
  return [...new Uint8Array(d)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Which origins may call the API: an exact match against the configured list. */
export function allowedOrigin(origin: string | null, allowed: string): string | null {
  if (!origin) return null;
  const list = allowed.split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes(origin) ? origin : null;
}
