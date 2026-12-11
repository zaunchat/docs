// An "Ask the docs" answer as DOM nodes: a small Markdown subset (paragraphs, lists, fenced code,
// `code`, **bold**, *italic*) and citations ([1]) linked to their sources. Built from text nodes
// only, never HTML, so nothing a model writes can become markup; the only links are the sources'
// own URLs, which come from the index, not the model.

export interface AskSource {
  n: number;
  title: string;
  heading: string;
  url: string;
}

type Block = { kind: 'p'; text: string } | { kind: 'ul' | 'ol'; items: string[] } | { kind: 'code'; lang: string; text: string };

/** Splits an answer into blocks. An unclosed fence (still streaming) is a code block so far. */
export function blocks(md: string): Block[] {
  const out: Block[] = [];
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*```\s*([\w+-]*)/);
    if (fence) {
      flush();
      const body: string[] = [];
      for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i++) body.push(lines[i]);
      out.push({ kind: 'code', lang: fence[1], text: body.join('\n') });
      continue;
    }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flush();
      const kind = ul ? 'ul' : 'ol';
      const last = out[out.length - 1];
      const item = (ul ?? ol)![1];
      if (last && last.kind === kind) last.items.push(item);
      else out.push({ kind, items: [item] });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    // A continuation line of a list item.
    const last = out[out.length - 1];
    if (!para.length && last && (last.kind === 'ul' || last.kind === 'ol') && /^\s{2,}/.test(line)) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    para.push(line.trim().replace(/^#{1,6}\s+/, ''));
  }
  flush();
  return out;
}

/** Inline Markdown as nodes: `code`, **bold**, *italic*, [n] citations. */
export function inline(text: string, sources: AskSource[], doc: Document = document): Node[] {
  const out: Node[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|(?<![\w*])\*([^*\s][^*]*)\*(?!\w)|\[(\d{1,2})\]/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push(doc.createTextNode(text.slice(at, m.index)));
    at = m.index + m[0].length;
    if (m[1] !== undefined) {
      const c = doc.createElement('code');
      c.textContent = m[1];
      out.push(c);
    } else if (m[2] !== undefined) {
      const b = doc.createElement('strong');
      b.append(...inline(m[2], sources, doc));
      out.push(b);
    } else if (m[3] !== undefined) {
      const em = doc.createElement('em');
      em.append(...inline(m[3], sources, doc));
      out.push(em);
    } else {
      const n = Number(m[4]);
      const s = sources.find((x) => x.n === n);
      if (s) {
        const a = doc.createElement('a');
        a.href = s.url;
        a.className = 'zaun-ask-cite';
        a.textContent = `[${n}]`;
        a.title = s.heading ? `${s.title} › ${s.heading}` : s.title;
        out.push(a);
      }
      // A number the model made up is dropped, never shown as a citation.
    }
  }
  if (at < text.length) out.push(doc.createTextNode(text.slice(at)));
  return out;
}

export function renderAnswer(md: string, sources: AskSource[], doc: Document = document): DocumentFragment {
  const frag = doc.createDocumentFragment();
  for (const b of blocks(md)) {
    if (b.kind === 'p') {
      const p = doc.createElement('p');
      p.append(...inline(b.text, sources, doc));
      frag.append(p);
    } else if (b.kind === 'code') {
      const pre = doc.createElement('pre');
      const code = doc.createElement('code');
      if (b.lang) code.dataset.lang = b.lang;
      code.textContent = b.text;
      pre.append(code);
      frag.append(pre);
    } else {
      const list = doc.createElement(b.kind);
      for (const item of b.items) {
        const li = doc.createElement('li');
        li.append(...inline(item, sources, doc));
        list.append(li);
      }
      frag.append(list);
    }
  }
  return frag;
}
