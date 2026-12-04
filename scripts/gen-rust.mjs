// The Rust API reference, from the fetched sources (.cache/src):
// 1. `cargo doc` HTML for each crate, copied to public/api/rust/<slug>/ (served as is);
// 2. nightly rustdoc JSON turned into Markdown pages under
//    src/content/docs/reference/rust/<slug>/, searchable and readable by agents.
// A crate that fails is reported and skipped; the build goes on.
// ZAUN_DOCS_SKIP_HEAVY=1 skips zaun-client (it builds aws-lc and the SimpleX client).
// ZAUN_DOCS_NO_JSON=1 skips step 2. rustdoc's JSON output is unstable: it runs with each repo's
// pinned toolchain and RUSTC_BOOTSTRAP=1, or with ZAUN_DOCS_JSON_TOOLCHAIN (e.g. `nightly`).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import { renderCrate } from './rustdoc-md.mjs';

export const CRATES = [
  { slug: 'zaun-client', repo: 'zaun-client', pkg: 'zaun-client', crate: 'zaun_client', heavy: true },
  { slug: 'zaun-bot', repo: 'zaun-bot', pkg: 'zaun-bot', crate: 'zaun_bot', target: 'wasm32-wasip2' },
  { slug: 'zaun-community-protocol', repo: 'zaun-community', pkg: 'zaun-community-protocol', crate: 'zaun_community_protocol' },
];

const root = path.resolve('.');
const env = process.env;

function cargo(cwd, args, targetDir, extra = {}) {
  execFileSync('cargo', args, {
    cwd,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...env, CARGO_TARGET_DIR: targetDir, RUSTDOCFLAGS: env.RUSTDOCFLAGS ?? '', ...extra },
  });
}
const jsonToolchain = env.ZAUN_DOCS_JSON_TOOLCHAIN ? [`+${env.ZAUN_DOCS_JSON_TOOLCHAIN}`] : [];

let failed = 0;
for (const c of CRATES) {
  const src = path.join(root, '.cache/src', c.repo);
  if (!existsSync(src)) {
    console.log(`gen-rust: ${c.slug}: no sources (run npm run gen:fetch); skipped`);
    continue;
  }
  if (c.heavy && env.ZAUN_DOCS_SKIP_HEAVY) {
    console.log(`gen-rust: ${c.slug}: skipped (ZAUN_DOCS_SKIP_HEAVY)`);
    continue;
  }
  const target = c.target ? ['--target', c.target] : [];
  const sub = c.target ? path.join(c.target, 'doc') : 'doc';
  try {
    const html = path.join(root, '.cache/target', c.slug);
    cargo(src, ['doc', '-p', c.pkg, '--no-deps', '--locked', ...target], html);
    const dest = path.join(root, 'public/api/rust', c.slug);
    rmSync(dest, { recursive: true, force: true });
    mkdirSync(dest, { recursive: true });
    cpSync(path.join(html, sub), dest, { recursive: true });
    console.log(`gen-rust: ${c.slug}: HTML in public/api/rust/${c.slug}/${c.crate}/`);
  } catch (e) {
    failed += 1;
    console.error(`gen-rust: ${c.slug}: cargo doc failed: ${e.message}`);
    continue;
  }
  if (env.ZAUN_DOCS_NO_JSON) continue;
  try {
    const json = path.join(root, '.cache/target-json', c.slug);
    cargo(
      src,
      [...jsonToolchain, 'rustdoc', '-p', c.pkg, '--lib', '--locked', ...target, '--', '-Z', 'unstable-options', '--output-format', 'json'],
      json,
      jsonToolchain.length ? {} : { RUSTC_BOOTSTRAP: '1' },
    );
    const data = JSON.parse(readFileSync(path.join(json, sub, `${c.crate}.json`), 'utf8'));
    const version = JSON.parse(execFileSync('cargo', ['metadata', '--no-deps', '--format-version', '1', '--offline'], { cwd: src, env }).toString())
      .packages.find((p) => p.name === c.pkg)?.version;
    const pages = renderCrate(data, { ...c, version, out: path.join(root, 'src/content/docs/reference/rust', c.slug) });
    console.log(`gen-rust: ${c.slug}: ${pages} Markdown pages`);
  } catch (e) {
    console.error(`gen-rust: ${c.slug}: rustdoc JSON skipped: ${e.message}`);
  }
}
if (failed && env.ZAUN_DOCS_STRICT) process.exit(1);
