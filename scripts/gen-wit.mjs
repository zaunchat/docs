// Renders zaun-bot's WIT package (wit/*.wit) into Markdown reference pages under
// src/content/docs/reference/wit/: one page per interface and per world. A small line-based
// parser: `///` doc comments attach to the next item; records, variants, enums and flags list
// their members; functions show their signature.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const src = path.resolve('.cache/src/zaun-bot/wit');
const out = path.resolve('src/content/docs/reference/wit');
if (!existsSync(src)) {
  console.log('gen-wit: no .cache/src/zaun-bot/wit (run npm run gen:fetch); skipped');
  process.exit(0);
}

/** Parses one file into package name and containers (interfaces and worlds). */
function parse(text) {
  const lines = text.split('\n');
  const containers = [];
  let pkg = null;
  let docs = [];
  let current = null;
  let item = null; // a record/variant/enum/flags being read
  let pending = ''; // a function or type alias spanning lines
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('///')) {
      docs.push(line.replace(/^\/\/\/\s?/, ''));
      continue;
    }
    if (line === '' || line.startsWith('//')) continue;
    const pk = line.match(/^package\s+([^;]+);/);
    if (pk) {
      pkg = pk[1];
      docs = [];
      continue;
    }
    const open = line.match(/^(interface|world)\s+([\w-]+)\s*\{/);
    if (open && !current) {
      current = { kind: open[1], name: open[2], docs, items: [] };
      containers.push(current);
      docs = [];
      continue;
    }
    if (!current) continue;
    if (item) {
      if (line.startsWith('}')) {
        current.items.push(item);
        item = null;
      } else {
        item.members.push({ text: line.replace(/,$/, ''), docs });
      }
      docs = [];
      continue;
    }
    if (line === '}') {
      current = null;
      docs = [];
      continue;
    }
    const block = line.match(/^(record|variant|enum|flags|resource)\s+([\w-]+)\s*\{(.*)$/);
    if (block) {
      item = { kind: block[1], name: block[2], docs, members: [] };
      docs = [];
      const rest = block[3].trim();
      if (rest.endsWith('}')) {
        for (const m of rest.slice(0, -1).split(',').map((s) => s.trim()).filter(Boolean)) {
          item.members.push({ text: m, docs: [] });
        }
        current.items.push(item);
        item = null;
      }
      continue;
    }
    pending = pending ? `${pending} ${line}` : line;
    if (!pending.endsWith(';')) continue;
    const stmt = pending.slice(0, -1);
    pending = '';
    const fn = stmt.match(/^(?:(import|export)\s+)?([\w-]+)\s*:\s*func(.*)$/);
    const alias = stmt.match(/^type\s+([\w-]+)\s*=\s*(.+)$/);
    const use = stmt.match(/^(use|import|export|include)\s+(.+)$/);
    if (fn) current.items.push({ kind: fn[1] ? `${fn[1]} func` : 'func', name: fn[2], sig: `func${fn[3]}`, docs });
    else if (alias) current.items.push({ kind: 'type', name: alias[1], sig: alias[2], docs });
    else if (use) current.items.push({ kind: use[1], name: use[2], docs });
    docs = [];
  }
  return { pkg, containers };
}

/** Drops references to the unpublished specification's sections (`(§8.14)`, `§9.2`). */
function clean(text) {
  const refs = /§[\d.]+(?:(?:,\s*|\s+and\s+)§[\d.]+)*/g;
  return text
    .replace(/\s*\((?:the\s+)?(?:Zaun\s+)?(?:specification\s+)?§[^)]*\)/g, '')
    .replace(/(?:the\s+)?(?:Zaun\s+)?specification\s+§[\d.]+(?:(?:,\s*|\s+and\s+)§[\d.]+)*/g, 'the protocol')
    .replace(refs, 'the protocol')
    .replace(/,?\s*which\s+follows?\s+Discord's\s+interaction\s+model/g, '')
    .replace(/Discord's\s+values/g, 'the standard values')
    .replace(/Discord's\s+/g, 'the usual ')
    .replace(/Discord/g, 'other platforms');
}

function render(pkg, c) {
  const title = `${c.kind} ${c.name}`;
  const desc = c.docs.join(' ').replace(/"/g, "'").slice(0, 200) || `The ${c.name} ${c.kind} of ${pkg}.`;
  const md = [
    '---',
    `title: '${c.kind === 'world' ? 'World' : 'Interface'}: ${c.name}'`,
    `description: "${desc}"`,
    'editUrl: false',
    '---',
    '',
    `Generated from \`${pkg}\` (\`wit/\` in [zaun-bot](https://github.com/zaunchat/zaun-bot)). Do not edit.`,
    '',
    ...(c.docs.length ? [c.docs.join('\n'), ''] : []),
  ];
  const uses = c.items.filter((i) => ['use', 'import', 'export', 'include'].includes(i.kind));
  if (uses.length) {
    md.push('## Uses', '');
    for (const u of uses) md.push(`- \`${u.kind} ${u.name}\`${u.docs.length ? `: ${u.docs.join(' ')}` : ''}`);
    md.push('');
  }
  const fns = c.items.filter((i) => i.kind.endsWith('func'));
  if (fns.length) {
    md.push('## Functions', '');
    for (const f of fns) {
      md.push(`### \`${f.name}\``, '', '```wit', `${f.kind === 'func' ? '' : `${f.kind.split(' ')[0]} `}${f.name}: ${f.sig};`, '```', '');
      if (f.docs.length) md.push(f.docs.join('\n'), '');
    }
  }
  const types = c.items.filter((i) => !i.kind.endsWith('func') && !['use', 'import', 'export', 'include'].includes(i.kind));
  if (types.length) {
    md.push('## Types', '');
    for (const t of types) {
      md.push(`### \`${t.name}\``, '', `*${t.kind}*`, '');
      if (t.docs.length) md.push(t.docs.join('\n'), '');
      if (t.sig) md.push('```wit', `type ${t.name} = ${t.sig};`, '```', '');
      if (t.members?.length) {
        md.push('| Member | Description |', '|---|---|');
        for (const m of t.members) md.push(`| \`${m.text.replace(/\|/g, '\\|')}\` | ${m.docs.join(' ').replace(/\|/g, '\\|')} |`);
        md.push('');
      }
    }
  }
  return clean(`${md.join('\n').trimEnd()}\n`);
}

mkdirSync(out, { recursive: true });
const written = [];
let pkgName = 'zaun:bot';  // index.md is hand-written and committed; the sidebar lists the pages
for (const file of readdirSync(src).filter((f) => f.endsWith('.wit')).sort()) {
  const { pkg, containers } = parse(readFileSync(path.join(src, file), 'utf8'));
  if (pkg) pkgName = pkg;
  for (const c of containers) {
    const name = `${c.kind}-${c.name}.md`;
    writeFileSync(path.join(out, name), render(pkg ?? pkgName, c));
    written.push({ name, c });
  }
}
console.log(`gen-wit: ${written.length} pages from ${pkgName}`);
