#!/usr/bin/env node
/**
 * Content stamps for Ashveil's local stylesheets and scripts.
 *
 * GitHub Pages serves these with `cache-control: max-age=600`, so a new page
 * could resolve a cached old stylesheet and put the old HUD back over the
 * playfield. Every local reference therefore carries `?v=<content stamp>`, and
 * this script writes those stamps from the files themselves:
 *
 *   - a file's stamp is a hash of its final content, which includes the stamps
 *     of the modules it imports, so a change anywhere down the chain moves the
 *     stamp of everything above it;
 *   - the pass is idempotent: running it twice changes nothing.
 *
 * Usage: node scripts/stamp-assets.mjs [--check]
 *   --check exits 1 when anything is stale instead of writing.
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STAMP_LENGTH = 10;

const IMPORT_PATTERN = /from\s+'(\.[^']+)'/g;

/** Feed this any text; the stamp is stable for identical content. */
export function stampOf(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, STAMP_LENGTH);
}

/** `./styles.css?v=abc` -> `./styles.css` */
export function stripQuery(url) {
  return url.split('?')[0];
}

/** Adds the stamp, replacing any stamp already there. */
export function withStamp(url, stamp) {
  return `${stripQuery(url)}?v=${stamp}`;
}

/** Rewrites every relative import in a module through `stampFor(name)`. */
export function rewriteImports(text, stampFor) {
  return text.replace(IMPORT_PATTERN, (match, spec) => {
    const path = stripQuery(spec);
    const name = path.replace(/^\.\//, '');
    const stamp = stampFor(name);
    return stamp ? `from '${withStamp(path, stamp)}'` : match;
  });
}

/** Module specifiers a file imports, as bare file names. */
export function importedNames(text) {
  return [...text.matchAll(IMPORT_PATTERN)].map(([, spec]) => stripQuery(spec).replace(/^\.\//, ''));
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const gameDir = join(root, 'src/games/ashveil');
  const jsDir = join(gameDir, 'js');
  const indexPath = join(gameDir, 'index.html');

  const names = readdirSync(jsDir).filter((name) => name.endsWith('.js')).sort();
  const texts = new Map(names.map((name) => [name, readFileSync(join(jsDir, name), 'utf8')]));

  // Dependencies first, so a module is stamped before anything imports it.
  const order = [];
  const done = new Set();
  const visiting = new Set();
  const visit = (name) => {
    if (done.has(name) || visiting.has(name) || !texts.has(name)) return;
    visiting.add(name);
    for (const dep of importedNames(texts.get(name))) visit(dep);
    visiting.delete(name);
    done.add(name);
    order.push(name);
  };
  names.forEach(visit);

  const stamps = new Map();
  const changed = [];
  for (const name of order) {
    const before = texts.get(name);
    const after = rewriteImports(before, (dep) => stamps.get(dep));
    if (after !== before) {
      changed.push(`src/games/ashveil/js/${name}`);
      if (!checkOnly) writeFileSync(join(jsDir, name), after);
      texts.set(name, after);
    }
    stamps.set(name, stampOf(after));
  }

  const htmlBefore = readFileSync(indexPath, 'utf8');
  const htmlAfter = htmlBefore.replace(
    /(href|src)="([^"]+\.(?:css|js))(?:\?v=[A-Za-z0-9]+)?"/g,
    (match, attr, url) => {
      const abs = resolve(gameDir, url);
      if (!abs.startsWith(root)) return match;
      let text;
      try {
        text = readFileSync(abs, 'utf8');
      } catch {
        return match;
      }
      return `${attr}="${withStamp(url, stampOf(text))}"`;
    },
  );
  if (htmlAfter !== htmlBefore) {
    changed.push('src/games/ashveil/index.html');
    if (!checkOnly) writeFileSync(indexPath, htmlAfter);
  }

  if (checkOnly && changed.length) {
    console.error(`Stale asset stamps:\n  ${changed.join('\n  ')}`);
    process.exit(1);
  }
  if (!changed.length) {
    console.log('Asset stamps are current.');
    return;
  }
  console.log(`Stamped ${changed.length} file(s):\n  ${changed.join('\n  ')}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
