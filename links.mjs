import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { marked } from 'marked';
import { repository } from './releases.mjs';

export function rewriteFileLinks(body, root, ref, path) {
  return body.replace(/\]\(([\w.-]+(?:\/[\w.-]+)*)(#[^)]*)?\)/g, (original, file, hash = '') => {
    const target = posix.join(posix.dirname(path), file);
    if (target.startsWith('../') || !existsSync(posix.join(root, target))) return original;
    return `](https://github.com/${repository}/blob/${ref}/${target}${hash})`;
  });
}

export function sectionId(inner) {
  return inner.replace(/<[^>]+>/g, '').toLowerCase().replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function movedSections(pages, slug) {
  const moved = {};
  for (const child of pages.filter(p => p.previous === slug)) {
    // Keep old section links working after a guide splits or a heading changes.
    for (const [, id] of child.body.matchAll(/<a id="([a-z0-9-]+)"><\/a>/g)) {
      moved[id] = child.slug + '.html#' + id;
    }
    const headings = marked.parse(child.body).matchAll(/<h[23]>(.*?)<\/h[23]>/g);
    for (const [, heading] of headings) {
      const id = sectionId(heading);
      moved[id] = child.slug + '.html#' + id;
    }
  }
  return moved;
}

export function checkLinks(out, pages) {
  const html = new Map(pages.map(page => [page, readFileSync(`${out}/${page}`, 'utf8')]));
  for (const [page, content] of html) {
    for (const [, link] of content.matchAll(/(?:href|src|<option value)="([^"]+)"/g)) {
      const target = new URL(link, `https://site.invalid/${page}`);
      if (target.origin !== 'https://site.invalid') continue;
      const dest = target.pathname.slice(1) + (target.pathname.endsWith('/') ? 'index.html' : '');
      if (!existsSync(`${out}/${dest}`)) throw new Error(`${page} links to missing file ${link}`);
      if (target.hash && html.has(dest) && !html.get(dest).includes(`id="${target.hash.slice(1)}"`)) {
        throw new Error(`${page} links to missing section ${link}`);
      }
    }
  }
}
