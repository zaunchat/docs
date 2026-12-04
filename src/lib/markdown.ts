// Page sources as plain Markdown, for `<page>.md`, llms-full.txt and agents. MDX pages use a
// few Starlight components; they become their Markdown equivalents here, so nothing that the
// HTML page shows is missing from the Markdown one.

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`${name}=(?:"([^"]*)"|'([^']*)'|\\{['"]([^'"]*)['"]\\})`));
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

function quote(text: string): string {
  return text
    .trim()
    .split('\n')
    .map((l) => (l.trim() ? `> ${l}` : '>'))
    .join('\n');
}

/** Rewrites root-relative links to include the base path, as the HTML does. */
function links(md: string): string {
  if (!base) return md;
  return md.replace(/\]\((\/(?!\/)[^)]*)\)/g, (all, url: string) =>
    url.startsWith(`${base}/`) ? all : `](${base}${url})`,
  );
}

/** Plain Markdown from a page body (frontmatter already removed). */
export function toMarkdown(body: string): string {
  let md = body
    .replace(/^import\s.+?from\s+['"].+?['"];?\s*$/gm, '')
    .replace(/^:::(note|tip|caution|danger)(?:\[([^\]]*)\])?\n([\s\S]*?)\n:::\s*$/gm, (_all, kind: string, title: string | undefined, inner: string) => {
      const label = kind.charAt(0).toUpperCase() + kind.slice(1);
      return quote(`**${title ? `${label}: ${title}` : label}**\n\n${inner}`);
    })
    .replace(/<Aside([^>]*)>([\s\S]*?)<\/Aside>/g, (_all, tag: string, inner: string) => {
      const kind = attr(tag, 'type') ?? 'note';
      const title = attr(tag, 'title');
      const label = kind.charAt(0).toUpperCase() + kind.slice(1);
      return `${quote(`**${title ? `${label}: ${title}` : label}**\n\n${inner}`)}\n`;
    })
    .replace(/^([ \t]*)<TabItem([^>]*)>[ \t]*$/gm, (_all, indent: string, tag: string) => `${indent}**${attr(tag, 'label') ?? 'Tab'}:**`)
    .replace(/^[ \t]*<\/TabItem>[ \t]*\n/gm, '')
    .replace(/^[ \t]*<\/?(?:Tabs|Steps|CardGrid|FileTree)[^>]*>[ \t]*\n/gm, '')
    .replace(/<\/?(?:Tabs|Steps|CardGrid|FileTree)[^>]*>/g, '')
    .replace(/<Card([^>]*)>/g, (_all, tag: string) => `\n### ${attr(tag, 'title') ?? ''}\n`)
    .replace(/<\/Card>/g, '')
    .replace(/<LinkCard([^>]*)\/>/g, (_all, tag: string) => {
      const desc = attr(tag, 'description');
      return `- [${attr(tag, 'title') ?? 'Link'}](${attr(tag, 'href') ?? '#'})${desc ? `: ${desc}` : ''}`;
    })
    .replace(/<LinkButton([^>]*)>([\s\S]*?)<\/LinkButton>/g, (_all, tag: string, inner: string) => `[${inner.trim()}](${attr(tag, 'href') ?? '#'})`)
    .replace(/<Badge([^>]*)\/>/g, (_all, tag: string) => `(${attr(tag, 'text') ?? ''})`);
  md = links(md);
  return md.replace(/\n{3,}/g, '\n\n').trim();
}

/** A whole page: its title, description and body. */
export function pageMarkdown(title: string, description: string | undefined, body: string): string {
  const head = `# ${title}\n\n${description ? `> ${description}\n\n` : ''}`;
  return `${head}${toMarkdown(body)}\n`;
}
