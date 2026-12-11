import { describe, expect, it } from 'vitest';

import { addressKey, allowedOrigin, checkQuestion, day, decide, MAX_QUESTION, minute, secondsToMidnight } from '../src/limits';

const limits = { perAddressDay: 60, perAddressMinute: 10, globalDay: 400 };
const noon = Date.UTC(2026, 11, 11, 12, 0, 0);

describe('decide', () => {
  it('lets a question through under both limits', () => {
    expect(decide(0, 0, limits, noon)).toEqual({ ok: true });
    expect(decide(59, 399, limits, noon)).toEqual({ ok: true });
  });

  it('refuses an address past its daily count until midnight UTC', () => {
    expect(decide(60, 10, limits, noon)).toEqual({ ok: false, reason: 'address', retryAfter: 12 * 3600 });
  });

  it('says busy for everyone once the global budget is spent, first', () => {
    expect(decide(0, 400, limits, noon)).toMatchObject({ ok: false, reason: 'busy' });
    expect(decide(60, 400, limits, noon)).toMatchObject({ ok: false, reason: 'busy' });
  });
});

describe('per minute', () => {
  it('refuses the eleventh question in a minute until the minute ends', () => {
    expect(decide(5, 5, limits, noon + 15_000, 9)).toEqual({ ok: true });
    expect(decide(5, 5, limits, noon + 15_000, 10)).toEqual({ ok: false, reason: 'minute', retryAfter: 45 });
    expect(minute(noon + 15_000)).toBe('2026-12-11T12:00');
  });
});

describe('days', () => {
  it('keys by UTC day and counts down to its end', () => {
    expect(day(noon)).toBe('2026-12-11');
    expect(day(Date.UTC(2026, 11, 11, 23, 59, 59))).toBe('2026-12-11');
    expect(secondsToMidnight(Date.UTC(2026, 11, 11, 23, 59, 59, 500))).toBe(1);
  });
});

describe('checkQuestion', () => {
  it('trims and accepts ordinary questions', () => {
    expect(checkQuestion('  how do I install a bot?  ')).toEqual({ ok: true, question: 'how do I install a bot?' });
  });
  it('refuses empty, short, long and non-string input', () => {
    expect(checkQuestion('   ')).toEqual({ ok: false, reason: 'empty' });
    expect(checkQuestion(42)).toEqual({ ok: false, reason: 'empty' });
    expect(checkQuestion('hi')).toEqual({ ok: false, reason: 'too_short' });
    expect(checkQuestion('a'.repeat(MAX_QUESTION + 1))).toEqual({ ok: false, reason: 'too_long' });
    expect(checkQuestion('a'.repeat(MAX_QUESTION)).ok).toBe(true);
  });
  it('counts characters, not UTF-16 units', () => {
    expect(checkQuestion('🙂'.repeat(MAX_QUESTION)).ok).toBe(true);
  });
});

describe('addressKey', () => {
  it('hides the address and changes every day', async () => {
    const a = await addressKey('203.0.113.7', 'salt', '2026-12-11');
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toContain('203');
    expect(await addressKey('203.0.113.7', 'salt', '2026-12-12')).not.toBe(a);
    expect(await addressKey('203.0.113.8', 'salt', '2026-12-11')).not.toBe(a);
    expect(await addressKey('203.0.113.7', 'salt', '2026-12-11')).toBe(a);
  });
});

describe('allowedOrigin', () => {
  const list = 'https://zaunchat.github.io, http://localhost:4321';
  it('accepts only exact origins from the list', () => {
    expect(allowedOrigin('https://zaunchat.github.io', list)).toBe('https://zaunchat.github.io');
    expect(allowedOrigin('http://localhost:4321', list)).toBe('http://localhost:4321');
    expect(allowedOrigin('https://zaunchat.github.io.evil.test', list)).toBeNull();
    expect(allowedOrigin('https://evil.github.io', list)).toBeNull();
    expect(allowedOrigin(null, list)).toBeNull();
  });
});
