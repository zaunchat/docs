// Content links are written root-relative (`/guide/host/installing/`) so they read well as
// Markdown; this prefixes the site's base path (`/docs`) when the site is built, for Markdown
// links and `href` attributes of MDX components (LinkCard, LinkButton, Card links).

function prefix(url, base) {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return url;
  if (base === '/' || url === base || url.startsWith(`${base}/`)) return url;
  return `${base}${url}`;
}

function walk(node, base) {
  if (node.type === 'link' || node.type === 'definition') {
    node.url = prefix(node.url, base);
  }
  if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.attributes) {
    for (const attr of node.attributes) {
      if (attr.type === 'mdxJsxAttribute' && attr.name === 'href') {
        attr.value = prefix(attr.value, base);
      }
    }
  }
  for (const child of node.children ?? []) walk(child, base);
}

export default function remarkBase({ base = '/' } = {}) {
  return (tree) => walk(tree, base);
}
