// URLs of the site's machine-readable files, with the configured base path.

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** The page `id` (a content collection id such as `guide/introduction`) as an HTML URL. */
export function pageUrl(id: string): string {
  return id === 'index' ? `${base}/` : `${base}/${id}/`;
}

/** The page `id` as raw Markdown (`/guide/introduction.md`), or any file at the site root. */
export function mdUrl(id: string, ext = '.md'): string {
  return `${base}/${id}${ext}`;
}

/** The absolute URL of a path, for llms.txt and the sitemap reference. */
export function absolute(site: URL | undefined, path: string): string {
  return site ? new URL(path, site).toString() : path;
}
