import { describe, expect, it } from 'vitest';

import { chunkId, chunkPage, indexed, MAX_CHARS, parsePage, slug, split } from '../src/chunk';

const page = (body: string) => `# Installing bots\n\n> Install and remove bots.\n\n${body}`;

describe('slug', () => {
  it('matches the ids Starlight gives headings', () => {
    expect(slug('From the command line')).toBe('from-the-command-line');
    expect(slug("The operator's ceiling")).toBe('the-operators-ceiling');
    expect(slug('`zaun-host bot` commands')).toBe('zaun-host-bot-commands');
    expect(slug('Storage, timers & HTTP')).toBe('storage-timers--http');
    expect(slug('[Links](/x/) and **bold**')).toBe('links-and-bold');
  });
});

describe('parsePage', () => {
  it('takes the title and description off the body', () => {
    const p = parsePage(page('Hello.'));
    expect(p).toEqual({ title: 'Installing bots', description: 'Install and remove bots.', body: 'Hello.' });
  });
});

describe('chunkPage', () => {
  it('cuts at ## and ### headings and keeps their anchors', () => {
    const long = 'word '.repeat(80).trim();
    const chunks = chunkPage({
      id: 'guide/bots/installing',
      markdown: page(`${long}\n\n## From the command line\n\n${long}\n\n### Granting less\n\n${long}\n\n## What members see\n\n${long}`),
    });
    expect(chunks.map((c) => [c.anchor, c.heading])).toEqual([
      ['', ''],
      ['from-the-command-line', 'From the command line'],
      ['granting-less', 'From the command line › Granting less'],
      ['what-members-see', 'What members see'],
    ]);
    expect(chunks[1].text.startsWith('Installing bots › From the command line\n\n')).toBe(true);
    expect(chunks[0].text).toContain('Install and remove bots.');
  });

  it('ignores headings inside code fences', () => {
    const chunks = chunkPage({ id: 'p', markdown: page('```sh\n## not a heading\n```\n\n' + 'x '.repeat(200)) });
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain('## not a heading');
  });

  it('merges a short section into the next', () => {
    const long = 'word '.repeat(80).trim();
    const chunks = chunkPage({ id: 'p', markdown: page(`Short intro.\n\n## Next\n\n${long}`) });
    expect(chunks).toHaveLength(1);
    expect(chunks[0].anchor).toBe('');
    expect(chunks[0].text).toContain('## Next');
  });

  it('numbers duplicate headings as the page does', () => {
    const long = 'word '.repeat(80).trim();
    const chunks = chunkPage({ id: 'p', markdown: page(`${long}\n\n## Rust\n\n${long}\n\n## Rust\n\n${long}`) });
    expect(chunks.map((c) => c.anchor)).toEqual(['', 'rust', 'rust-1']);
  });

  it('splits long sections, never inside a code fence', () => {
    const para = 'sentence '.repeat(60).trim();
    const fence = '```ts\n' + 'const a = 1;\n\nconst b = 2;\n'.repeat(20) + '```';
    const body = `${para}\n\n${para}\n\n${fence}\n\n${para}\n\n${para}\n\n${para}`;
    const parts = split(body, 1200);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect((p.match(/```/g) ?? []).length % 2).toBe(0);
    expect(parts.join('\n\n')).toBe(body);
  });

  it('keeps keys stable and distinct', async () => {
    const long = 'word '.repeat(400).trim();
    const chunks = chunkPage({ id: 'p', markdown: page(`## A\n\n${long}\n\n${long}`) });
    const keys = chunks.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys[0]).toBe('p#~0');
    for (const c of chunks) expect(c.text.length).toBeLessThan(MAX_CHARS + 100);
    expect(await chunkId('p#a~0')).toHaveLength(40);
    expect(await chunkId('p#a~0')).toBe(await chunkId('p#a~0'));
  });
});

describe('indexed', () => {
  it('leaves out the protocol crate item pages only', () => {
    expect(indexed('guide/bots/installing')).toBe(true);
    expect(indexed('reference/rust/zaun-bot/struct.Bot')).toBe(true);
    expect(indexed('reference/rust/zaun-community-protocol/')).toBe(false);
    expect(indexed('reference/rust/zaun-community-protocol/x')).toBe(false);
  });
});
