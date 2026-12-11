// Syntax colours for code in "Ask the docs" answers: the same Shiki themes as the docs' own code
// blocks (GitHub light, GitHub dark dimmed), loaded only when the Ask panel opens, one grammar at
// a time as an answer needs it. The output is text nodes in <span>s whose colours are CSS custom
// properties (`--shiki-light`, `--shiki-dark`); nothing is parsed as HTML.
import type { HighlighterCore, LanguageRegistration, ThemedToken } from 'shiki/core';

type Loader = () => Promise<{ default: LanguageRegistration[] }>;

/** Grammars shipped for answers: what the docs' code uses. Anything else is plain text. */
const GRAMMARS: Record<string, Loader> = {
  typescript: () => import('shiki/dist/langs/typescript.mjs'),
  javascript: () => import('shiki/dist/langs/javascript.mjs'),
  rust: () => import('shiki/dist/langs/rust.mjs'),
  toml: () => import('shiki/dist/langs/toml.mjs'),
  shellscript: () => import('shiki/dist/langs/shellscript.mjs'),
  json: () => import('shiki/dist/langs/json.mjs'),
};

const ALIASES: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  mjs: 'javascript',
  jsx: 'javascript',
  javascript: 'javascript',
  rs: 'rust',
  rust: 'rust',
  toml: 'toml',
  sh: 'shellscript',
  bash: 'shellscript',
  shell: 'shellscript',
  zsh: 'shellscript',
  console: 'shellscript',
  shellscript: 'shellscript',
  json: 'json',
  jsonc: 'json',
};

/** The grammar for a fence tag, or null for plain text. */
export function grammarOf(tag: string): string | null {
  return ALIASES[tag.trim().toLowerCase()] ?? null;
}

let highlighter: Promise<HighlighterCore> | null = null;
const loaded = new Map<string, Promise<void>>();
/** Highlighted lines by grammar and code; answers re-render on every streamed piece. */
const cache = new Map<string, ThemedToken[][]>();

function core(): Promise<HighlighterCore> {
  highlighter ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('shiki/dist/themes/github-light.mjs'),
      import('shiki/dist/themes/github-dark-dimmed.mjs'),
    ]);
    return createHighlighterCore({
      themes: [light.default, dark.default],
      langs: [],
      engine: createJavaScriptRegexEngine({ forgiving: true }),
    });
  })();
  return highlighter;
}

/** Starts loading the highlighter (when the panel opens), so the first answer's code is quick. */
export function warm(): void {
  void core().catch(() => {});
}

const key = (grammar: string, code: string) => `${grammar}\n${code}`;

/** Highlighted lines if they are ready; null otherwise (then call `prepare`). */
export function cached(grammar: string, code: string): ThemedToken[][] | null {
  return cache.get(key(grammar, code)) ?? null;
}

/** Highlights a closed code block in the background; resolves when `cached` has it. */
export async function prepare(grammar: string, code: string): Promise<void> {
  const k = key(grammar, code);
  if (cache.has(k)) return;
  const hl = await core();
  if (!loaded.has(grammar)) loaded.set(grammar, GRAMMARS[grammar]().then((m) => hl.loadLanguage(...m.default)));
  await loaded.get(grammar);
  const { tokens } = hl.codeToTokens(code, {
    lang: grammar,
    themes: { light: 'github-light', dark: 'github-dark-dimmed' },
    defaultColor: false,
  });
  if (cache.size > 200) cache.clear();
  cache.set(k, tokens);
}

/** Lines of tokens as nodes: one <span> per token, its colours as custom properties. */
export function tokenNodes(lines: ThemedToken[][], doc: Document = document): Node[] {
  const out: Node[] = [];
  lines.forEach((line, i) => {
    if (i) out.push(doc.createTextNode('\n'));
    for (const t of line) {
      const span = doc.createElement('span');
      span.textContent = t.content;
      for (const [prop, value] of Object.entries(t.htmlStyle ?? {})) {
        if (/^--shiki-(light|dark)(-font-style|-font-weight)?$/.test(prop) && /^[#\w(),.% -]+$/.test(String(value))) {
          span.style.setProperty(prop, String(value));
        }
      }
      out.push(span);
    }
  });
  return out;
}
