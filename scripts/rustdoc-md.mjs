// rustdoc JSON (nightly `--output-format json`) → one Markdown page per public item: a page per
// struct, enum, trait, function or type, with its signature, its
// documentation, and its fields, variants and methods. Unknown item kinds are skipped, so a new
// rustdoc JSON version degrades gracefully instead of failing.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const KINDS = { struct: 'Struct', enum: 'Enum', trait: 'Trait', function: 'Function', type_alias: 'Type alias', constant: 'Constant', macro: 'Macro', static: 'Static' };

/** A rustdoc JSON type as Rust source text. */
function ty(t) {
  if (t == null) return '()';
  if (typeof t === 'string') return t;
  const [k, v] = Object.entries(t)[0] ?? [];
  switch (k) {
    case 'resolved_path': return `${(v.path ?? v.name ?? '').split('::').pop()}${args(v.args)}`;
    case 'generic': case 'primitive': return v;
    case 'tuple': return `(${v.map(ty).join(', ')})`;
    case 'slice': return `[${ty(v)}]`;
    case 'array': return `[${ty(v.type)}; ${v.len}]`;
    case 'borrowed_ref': return `&${v.lifetime ? `${v.lifetime} ` : ''}${v.is_mutable ?? v.mutable ? 'mut ' : ''}${ty(v.type)}`;
    case 'raw_pointer': return `*${v.is_mutable ?? v.mutable ? 'mut' : 'const'} ${ty(v.type)}`;
    case 'impl_trait': return `impl ${v.map(bound).join(' + ')}`;
    case 'dyn_trait': return `dyn ${v.traits.map((p) => path_(p.trait)).join(' + ')}${v.lifetime ? ` + ${v.lifetime}` : ''}`;
    case 'qualified_path': return `<${ty(v.self_type)}${v.trait ? ` as ${path_(v.trait)}` : ''}>::${v.name}`;
    case 'function_pointer': return 'fn(…)';
    case 'infer': return '_';
    default: return '…';
  }
}
function path_(p) { return p ? `${(p.path ?? p.name ?? '').split('::').pop()}${args(p.args)}` : ''; }
function bound(b) {
  if (b.trait_bound) return path_(b.trait_bound.trait);
  if (b.outlives) return b.outlives;
  return '…';
}
function args(a) {
  if (!a) return '';
  if (a.angle_bracketed) {
    const list = [...(a.angle_bracketed.args ?? []).map((x) => (x.type ? ty(x.type) : x.lifetime ?? (x.const ? x.const.expr : '…'))),
      ...(a.angle_bracketed.constraints ?? a.angle_bracketed.bindings ?? []).map((c) => `${c.name} = ${c.binding?.equality?.type ? ty(c.binding.equality.type) : '…'}`)];
    return list.length ? `<${list.join(', ')}>` : '';
  }
  if (a.parenthesized) return `(${a.parenthesized.inputs.map(ty).join(', ')})${a.parenthesized.output ? ` -> ${ty(a.parenthesized.output)}` : ''}`;
  return '';
}
function generics(g) {
  const ps = (g?.params ?? []).filter((p) => !(p.kind?.lifetime && p.name === "'_")).map((p) => p.name);
  return ps.length ? `<${ps.join(', ')}>` : '';
}
function fnSig(name, f) {
  const sig = f.sig ?? f.decl ?? {};
  const inputs = (sig.inputs ?? []).map(([n, t]) => {
    if (n === 'self') {
      const r = t.borrowed_ref;
      if (r && r.type?.generic === 'Self') return `&${r.is_mutable ?? r.mutable ? 'mut ' : ''}self`;
      if (t.generic === 'Self') return 'self';
    }
    return `${n}: ${ty(t)}`;
  });
  const out = sig.output ? ` -> ${ty(sig.output)}` : '';
  const h = f.header ?? {};
  return `pub ${h.is_const || h.const ? 'const ' : ''}${h.is_async || h.async ? 'async ' : ''}fn ${name}${generics(f.generics)}(${inputs.join(', ')})${out}`;
}

/** Rustdoc intra-doc links (`[x](Self::x)`, `[`Foo`]`) as plain text: they only resolve in rustdoc.
 * Also drops citations of the specification's section numbers (it is not published). */
function plainLinks(text) {
  return text
    .replace(/\s*\((?:the\s+)?(?:specification\s+)?§[^)]*\)/g, '')
    .replace(/(?:the\s+)?specification\s+§[\d.]+(?:(?:,\s*|\s+and\s+)§[\d.]+)*/g, 'the protocol')
    .replace(/§[\d.]+(?:(?:,\s*|\s+and\s+)§[\d.]+)*/g, 'the protocol')
    .replace(/\[([^\]]+)\]\((?!https?:|#|\/)[^)\s]*\)/g, '$1')
    .replace(/\[(`[^`\]]+`)\](?![(\[:])/g, '$1');
}

/** Docs with rustdoc's hidden doc-test lines removed and intra-doc links flattened. */
function docs(text) {
  if (!text) return '';
  text = plainLinks(text);
  let inRust = false;
  return text.split('\n').filter((l) => {
    if (/^\s*```/.test(l)) {
      const lang = l.trim().slice(3);
      inRust = !inRust && (lang === '' || /rust|no_run|ignore|should_panic|compile_fail/.test(lang));
      return true;
    }
    return !(inRust && /^\s*#(\s|$)/.test(l));
  }).join('\n').replace(/```(no_run|ignore|should_panic|compile_fail)/g, '```rust');
}
const firstSentence = (d) => plainLinks(d ?? '').split(/\n\n/)[0].replace(/-{3,}/g, ' ').replace(/\s+/g, ' ').trim().replace(/\[`?([^\]`]+)`?\]/g, '$1').slice(0, 180);
const isPublic = (i) => i && (i.visibility === 'public' || i.visibility === 'default');

/** Walks the crate's public tree: every documented item with its module path. */
function collect(data) {
  const index = data.index;
  const out = new Map();
  const seen = new Set();
  // An item reachable by several public paths (a re-export) is documented once, under the
  // shortest one: `crate::Context` rather than `crate::prelude::Context`.
  function keep(id, entry) {
    const old = out.get(id);
    if (!old || entry.path.length < old.path.length) out.set(id, entry);
  }
  function walk(modId, modPath) {
    if (seen.has(modId)) return;
    seen.add(modId);
    const mod = index[modId]?.inner?.module;
    for (const id of mod?.items ?? []) {
      const item = index[id];
      if (!item || !isPublic(item)) continue;
      const [kind, inner] = Object.entries(item.inner)[0];
      if (kind === 'module') { walk(id, [...modPath, item.name]); continue; }
      if (kind === 'use') {
        const target = index[inner.id];
        if (!target) continue;
        const tkind = Object.keys(target.inner)[0];
        if (tkind === 'module') { if (inner.is_glob) walk(inner.id, modPath); else walk(inner.id, [...modPath, inner.name]); continue; }
        if (KINDS[tkind]) keep(inner.id, { id: inner.id, item: target, kind: tkind, path: modPath, name: inner.name });
        continue;
      }
      if (KINDS[kind]) keep(id, { id, item, kind, path: modPath, name: item.name });
    }
  }
  walk(data.root, []);
  return [...out.values()];
}

function members(data, e, html) {
  const index = data.index;
  const inner = e.item.inner[e.kind];
  const md = [];
  if (e.kind === 'struct') {
    const fields = inner.kind?.plain?.fields ?? [];
    const pub = fields.map((f) => index[f]).filter(isPublic);
    if (pub.length) {
      md.push('## Fields', '');
      for (const f of pub) md.push(`### \`${f.name}: ${ty(f.inner.struct_field)}\``, '', docs(f.docs), '');
    }
  }
  if (e.kind === 'enum') {
    md.push('## Variants', '');
    for (const v of inner.variants.map((id) => index[id]).filter(Boolean)) {
      const k = v.inner.variant?.kind;
      const tuple = k?.tuple ? `(${k.tuple.map((f) => (f && index[f] ? ty(index[f].inner.struct_field) : '_')).join(', ')})` : '';
      const fields = k?.struct ? ` { ${k.struct.fields.map((f) => index[f]?.name).join(', ')} }` : '';
      md.push(`### \`${v.name}${tuple}${fields}\``, '', docs(v.docs), '');
    }
  }
  if (e.kind === 'trait') {
    const items = inner.items.map((id) => index[id]).filter((i) => i?.inner?.function);
    if (items.length) {
      md.push('## Methods', '');
      for (const m of items) md.push(`### \`${m.name}\``, '', '```rust', `${fnSig(m.name, m.inner.function).replace(/^pub /, '')};`, '```', '', docs(m.docs), '');
    }
  }
  if (e.kind === 'struct' || e.kind === 'enum') {
    const impls = (inner.impls ?? []).map((id) => index[id]?.inner?.impl).filter(Boolean);
    const methods = impls.filter((i) => !i.trait && !i.is_synthetic && !i.synthetic).flatMap((i) => i.items.map((id) => index[id]))
      .filter((m) => m?.inner?.function && isPublic(m));
    if (methods.length) {
      md.push('## Methods', '');
      for (const m of methods) md.push(`### \`${m.name}\``, '', '```rust', fnSig(m.name, m.inner.function), '```', '', docs(m.docs), '');
    }
    const traits = [...new Set(impls.filter((i) => i.trait && !i.is_synthetic && !i.synthetic && !i.blanket_impl).map((i) => path_(i.trait)))].sort();
    if (traits.length) md.push('## Trait implementations', '', traits.map((t) => `\`${t}\``).join(', '), '');
  }
  md.push(`[Full rustdoc page](${html})`, '');
  return md;
}

function signature(e) {
  const inner = e.item.inner[e.kind];
  const g = generics(inner.generics);
  switch (e.kind) {
    case 'function': return fnSig(e.name, inner);
    case 'struct': return `pub struct ${e.name}${g}${inner.kind?.tuple ? '(…)' : inner.kind === 'unit' ? '' : ' { … }'}`;
    case 'enum': return `pub enum ${e.name}${g} { … }`;
    case 'trait': return `pub trait ${e.name}${g} { … }`;
    case 'type_alias': return `pub type ${e.name}${g} = ${ty(inner.type)};`;
    case 'constant': return `pub const ${e.name}: ${ty(inner.type)} = ${inner.const?.expr ?? inner.expr ?? '…'};`;
    case 'static': return `pub static ${e.name}: ${ty(inner.type)};`;
    case 'macro': return `macro_rules! ${e.name} { … }`;
    default: return e.name;
  }
}

const HTML_PREFIX = { struct: 'struct', enum: 'enum', trait: 'trait', function: 'fn', type_alias: 'type', constant: 'constant', macro: 'macro', static: 'static' };
const fm = (o) => ['---', ...Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'object' ? `\n${Object.entries(v).map(([a, b]) => `  ${a}: ${JSON.stringify(b)}`).join('\n')}` : JSON.stringify(v)}`), '---', ''].join('\n');

/** Writes the crate's pages; returns how many. */
export function renderCrate(data, { slug, crate, version, out }) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const entries = collect(data).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  const rootDocs = docs(data.index[data.root]?.docs);
  const byKind = {};
  for (const e of entries) {
    const file = `${e.kind.replace('_', '-')}-${[...e.path, e.name].join('-').toLowerCase()}`;
    // rustdoc writes an item's page where it is defined (or inlined at a re-export of a private
    // item); `paths` names that place.
    const known = data.paths?.[e.id];
    const defined = known && known.crate_id === 0 && known.path?.length ? known.path : [crate, ...e.path, e.name];
    const html = `/api/rust/${slug}/${defined.slice(0, -1).join('/')}/${HTML_PREFIX[e.kind]}.${defined.at(-1)}.html`;
    const title = `${KINDS[e.kind]} ${[...e.path, e.name].join('::')}`;
    const body = [
      fm({ title, description: firstSentence(e.item.docs) || `${KINDS[e.kind]} ${e.name} in ${crate}.`, editUrl: false }),
      `\`${[crate, ...e.path, e.name].join('::')}\` · ${KINDS[e.kind]}`, '',
      '```rust', signature(e), '```', '',
      docs(e.item.docs), '',
      ...members(data, e, html),
    ];
    writeFileSync(path.join(out, `${file}.md`), `${body.join('\n').replace(/\n{3,}/g, '\n\n')}`);
    (byKind[e.kind] ??= []).push({ e, file });
  }
  const index = [
    fm({ title: `${slug}${version ? ` ${version}` : ''}`, description: `API reference of the ${crate} crate, generated from rustdoc.`, editUrl: false, sidebar: { order: 0, label: slug } }),
    `Generated from rustdoc for \`${crate}\`${version ? ` ${version}` : ''}. [Browse the full rustdoc HTML](/api/rust/${slug}/${crate}/index.html).`, '',
    rootDocs, '',
    ...Object.entries(byKind).flatMap(([k, list]) => [
      `## ${KINDS[k]}s`, '', '| Item | Summary |', '|---|---|',
      ...list.map(({ e, file }) => `| [\`${[...e.path, e.name].join('::')}\`](/reference/rust/${slug}/${file}/) | ${firstSentence(e.item.docs).replace(/\|/g, '\\|')} |`), '',
    ]),
  ];
  writeFileSync(path.join(out, 'index.md'), index.join('\n').replace(/\n{3,}/g, '\n\n'));
  return entries.length + 1;
}
