// Fetches the public Zaun repositories the reference is generated from into .cache/src/<repo>,
// at refs from the environment (a branch, tag or commit; default main):
//   ZAUN_COMMUNITY_REF, ZAUN_CLIENT_REF, ZAUN_BOT_REF
// Set ZAUN_SOURCES_DIR to use existing checkouts instead (for example ../ when the repos sit
// next to this one); nothing is fetched then.
// Also writes .cache/typedoc.tsconfig.json for the JavaScript reference.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const REPOS = [
  { name: 'zaun-community', env: 'ZAUN_COMMUNITY_REF' },
  { name: 'zaun-client', env: 'ZAUN_CLIENT_REF' },
  { name: 'zaun-bot', env: 'ZAUN_BOT_REF' },
];

const cache = path.resolve('.cache/src');
mkdirSync(cache, { recursive: true });

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
}

for (const repo of REPOS) {
  const dest = path.join(cache, repo.name);
  rmSync(dest, { recursive: true, force: true });
  if (process.env.ZAUN_SOURCES_DIR) {
    const local = path.resolve(process.env.ZAUN_SOURCES_DIR, repo.name);
    if (!existsSync(local)) throw new Error(`${local} does not exist`);
    symlinkSync(local, dest, 'dir');
    console.log(`${repo.name}: using ${local}`);
    continue;
  }
  const ref = process.env[repo.env] || 'main';
  mkdirSync(dest, { recursive: true });
  git(dest, 'init', '-q');
  git(dest, 'remote', 'add', 'origin', `https://github.com/zaunchat/${repo.name}.git`);
  git(dest, 'fetch', '-q', '--depth', '1', 'origin', ref);
  git(dest, 'checkout', '-q', 'FETCH_HEAD');
  console.log(`${repo.name}: ${ref} (${git(dest, 'rev-parse', '--short', 'HEAD')})`);
}

// zaun-client's index.d.ts imports the wasm-bindgen output's types; without a wasm build a
// stub keeps TypeDoc happy (only RawClient and SimplexClient come from there).
const pkg = path.join(cache, 'zaun-client/zaun/pkg/web');
if (!existsSync(path.join(pkg, 'zaun_client.d.ts'))) {
  mkdirSync(pkg, { recursive: true });
  writeFileSync(
    path.join(pkg, 'zaun_client.d.ts'),
    '/** The low-level wasm-bindgen client (see the Rust API). */\nexport class RawClient {}\n/** The SimpleX client the wasm module runs. */\nexport class SimplexClient {}\n',
  );
}
// @zaun/bot: its own sources (with the checked-in WIT bindings in src/generated/).
writeFileSync(
  '.cache/typedoc-bot.tsconfig.json',
  `${JSON.stringify(
    {
      compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', lib: ['ES2022'], types: [], strict: false, skipLibCheck: true, noEmit: true },
      include: ['src/zaun-bot/sdk/js/src'],
    },
    null,
    2,
  )}\n`,
);
writeFileSync(
  '.cache/typedoc.tsconfig.json',
  `${JSON.stringify(
    {
      compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', lib: ['ES2022', 'DOM'], strict: false, skipLibCheck: true, allowJs: false, noEmit: true },
      include: ['src/zaun-client/zaun/js/index.d.ts', 'src/zaun-client/zaun/pkg/web/zaun_client.d.ts'],
    },
    null,
    2,
  )}\n`,
);
