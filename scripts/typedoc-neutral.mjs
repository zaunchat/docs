// A TypeDoc plugin for the JavaScript references: generated pages describe Zaun on its own terms.
// It removes comparisons with other platforms and citations of the unpublished specification
// from every Markdown page, as gen-wit.mjs and rustdoc-md.mjs do for the WIT and Rust pages.
import { MarkdownPageEvent } from 'typedoc-plugin-markdown';

/** The cleaned text of one page. */
export function neutral(text) {
  return text
    // Citations of the specification or permissions.md: `(specification §12)`, `(permissions.md §1.1)`.
    .replace(/\s*\((?:the\s+)?(?:Zaun\s+)?(?:specification|permissions\.md)?\s*§[^)]*\)/g, '')
    .replace(/(?:the\s+)?(?:specification|permissions\.md)\s+§[\d.]+/g, 'the protocol')
    // Comparisons with another library, as a parenthetical or a trailing clause.
    .replace(/\s*\((?:as in\s+)?discord\.js(?:'s|:)?[^)]*\)/gi, '')
    .replace(/,\s*(?:as|named like|like)\s+discord\.js's[^.\n]*/gi, '')
    .replace(/,\s*built like discord\.js's\./gi, '.')
    .replace(/\bdiscord\.js compatibility:\s*/gi, '')
    .replace(/\bdiscord\.js names for narrowing\./gi, 'Type guards for narrowing.')
    .replace(/\bdiscord\.js-style aliases\./gi, 'Aliases.')
    .replace(/\bdiscord\.js v\d+ style:\s*(\w)/gi, (_m, c) => c.toUpperCase())
    .replace(/\s*discord\.js `[^`]*`\./gi, '')
    .replace(/Discord's\s+numbers/g, 'standard numbers')
    .replace(/Discord's\s+/g, 'the usual ')
    .replace(/discord\.js/gi, 'other libraries')
    .replace(/Discord/g, 'other platforms');
}

/** @param {import('typedoc').Application} app */
export function load(app) {
  app.renderer.on(MarkdownPageEvent.END, (page) => {
    if (page.contents) page.contents = neutral(page.contents);
  });
}
