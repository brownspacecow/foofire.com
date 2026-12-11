#!/usr/bin/env node
/**
 * Site audit: catches the things that quietly go stale as games are added.
 *
 *   node scripts/audit-site.mjs
 *
 * Checks:
 *  - every game entry in src/data/games.js has a page and a screenshot on disk
 *  - every folder in src/games has exactly one data entry
 *  - sitemap.xml lists every public page and every game
 *  - root pages and game pages have their local links and assets on disk
 *  - root pages keep the shared meta tags, one <h1> and the same site nav
 *  - no page claims a hardcoded number of games that is no longer true
 *
 * Exits 1 when it finds a problem, so it can gate a deploy or a commit.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Problems found so far, one line each. */
const problems = [];
const fail = (file, message) => problems.push(`${file}: ${message}`);

const rel = (abs) => path.relative(root, abs).split(path.sep).join('/');
const exists = async (abs) => {
  try {
    await stat(abs);
    return true;
  } catch {
    return false;
  }
};
const read = (relPath) => readFile(path.join(root, relPath), 'utf8');
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const { games } = await import(
  new URL('../src/data/games.js', import.meta.url).href
);

const ROOT_PAGES = ['index.html', 'games.html', 'scores.html', 'disclaimer.html', '404.html'];
const SITE_PAGES = ['index.html', 'games.html', 'scores.html', 'disclaimer.html'];
const NAV = [
  ['./index.html', 'Home'],
  ['./games.html', 'Games'],
  ['./scores.html', 'Scores'],
  ['./disclaimer.html', 'Legal'],
];

/* ---------------------------------------------------------------- game data */

if (!Array.isArray(games) || games.length === 0) {
  fail('src/data/games.js', 'no games exported');
}

const seenIds = new Set();
for (const game of games) {
  const label = `src/data/games.js (${game.id || 'missing id'})`;

  if (!game.id) fail(label, 'game has no id');
  else if (seenIds.has(game.id)) fail(label, `duplicate id "${game.id}"`);
  else seenIds.add(game.id);

  for (const field of ['title', 'description', 'image', 'path', 'category']) {
    if (!game[field]) fail(label, `game has no ${field}`);
  }
  if (game.category && !['adventure', 'racing', 'music', 'arcade', 'cozy'].includes(game.category)) {
    fail(label, `unknown category "${game.category}"`);
  }
  if (game.image && !(await exists(path.join(root, game.image)))) {
    fail(label, `screenshot missing on disk: ${game.image}`);
  }
  if (game.path && !(await exists(path.join(root, game.path)))) {
    fail(label, `page missing on disk: ${game.path}`);
  }
}

/* ------------------------------------------------------------ game folders */

const gameFolders = (
  await readdir(path.join(root, 'src/games'), { withFileTypes: true })
).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

const listedFolders = new Set();
for (const game of games) {
  const match = /^\.\/src\/games\/([^/]+)\/index\.html$/.exec(game.path || '');
  if (!match) {
    fail(`src/data/games.js (${game.id})`, `path is not a game page: ${game.path}`);
    continue;
  }
  listedFolders.add(match[1]);
}

for (const folder of gameFolders) {
  if (!listedFolders.has(folder)) {
    fail(`src/games/${folder}`, 'game folder has no entry in src/data/games.js');
  }
}

/* ----------------------------------------------------------------- sitemap */

const sitemap = await read('sitemap.xml');
const listed = new Set(
  [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
    const pathname = url.replace(/^https:\/\/foofire\.com\/?/, '');
    return pathname === '' ? 'index.html' : pathname;
  })
);

for (const page of SITE_PAGES) {
  if (!listed.has(page)) fail('sitemap.xml', `missing page: ${page}`);
}
for (const game of games) {
  const loc = game.path.replace(/^\.\//, '');
  if (!listed.has(loc)) fail('sitemap.xml', `missing game page: ${loc}`);
}
for (const loc of listed) {
  if (!(await exists(path.join(root, loc)))) fail('sitemap.xml', `lists a missing file: ${loc}`);
}

/* --------------------------------------------------------------- meta tags */

for (const page of ROOT_PAGES) {
  const html = await read(page);

  const checks = [
    [/<html lang="en">/, 'no <html lang="en">'],
    [/<meta\s+name="viewport"[^>]*width=device-width/, 'no phone viewport meta tag'],
    [/<title>[^<]+<\/title>/, 'no <title>'],
    [/<meta\s+name="description"/, 'no description meta tag'],
    [/<meta\s+property="og:title"/, 'no og:title meta tag'],
    [/<meta\s+property="og:description"/, 'no og:description meta tag'],
    [/<meta\s+property="og:image"/, 'no og:image meta tag'],
    [/<meta\s+name="theme-color"/, 'no theme-color meta tag'],
    [/<link rel="stylesheet" href="\.\/styles\.css" \/>/, 'does not load ./styles.css'],
    [/<link rel="icon"/, 'no favicon link'],
    [/class="skip-link"/, 'no skip link'],
    [/<main\b[^>]*id="main"/, 'no <main id="main">'],
    [/<\/footer>/, 'no footer'],
    [/<meta\s+name="robots" content="noindex"/, null],
  ];

  for (const [pattern, message] of checks) {
    if (message && !pattern.test(html)) fail(page, message);
  }

  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  if (h1Count !== 1) fail(page, `expected one <h1>, found ${h1Count}`);

  for (const [href, text] of NAV) {
    const link = new RegExp(`<a href="${escapeRegex(href)}"[^>]*>${escapeRegex(text)}</a>`);
    if (!link.test(html)) fail(page, `site nav is missing the ${text} link`);
  }

  if (page === '404.html' && !/<meta\s+name="robots" content="noindex"/.test(html)) {
    fail(page, 'the 404 page should stay out of search results (noindex)');
  }
}

/* Pages that draw their content with JavaScript must say so when it is off. */
for (const page of ['index.html', 'games.html', 'scores.html']) {
  const html = await read(page);
  if (!/<noscript>/.test(html)) {
    fail(page, 'no <noscript> note for a visitor with JavaScript turned off');
  }
}

/* ---------------------------------------------------- game page meta tags */

/**
 * The local scripts a game page loads, with the modules they import, joined
 * into one string. Games that draw their own header are built this way.
 */
const scriptText = async (page, html) => {
  const sources = [...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)]
    .map(([, src]) => src)
    .filter((src) => !/^(?:https?:)?\/\//.test(src));

  const seen = new Set();
  const parts = [];

  const walk = async (fromDir, src) => {
    const file = path.resolve(fromDir, src.split('#')[0].split('?')[0]);
    if (seen.has(file) || !(await exists(file))) return;
    seen.add(file);

    const code = await readFile(file, 'utf8');
    parts.push(code);

    for (const [, spec] of code.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
      await walk(path.dirname(file), spec);
    }
    for (const [, spec] of code.matchAll(/import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
      await walk(path.dirname(file), spec);
    }
  };

  for (const src of sources) await walk(path.dirname(path.join(root, page)), src);
  return parts.join('\n');
};

for (const game of games) {
  const page = game.path.replace(/^\.\//, '');
  if (!(await exists(path.join(root, page)))) continue;
  const html = await read(page);
  const label = game.id || page;

  if (!/<html lang="en">/.test(html)) fail(page, 'no <html lang="en">');
  if (!/<meta\s+name="viewport"[^>]*width=device-width/.test(html)) {
    fail(page, 'no phone viewport meta tag');
  }
  if (!/<title>[^<]+<\/title>/.test(html)) fail(page, 'no <title>');
  if (!/<meta\s+name="description"/.test(html)) fail(page, 'no description meta tag');
  if (!html.includes(`property="og:title"`)) fail(page, 'no og:title meta tag');
  if (!html.includes(`property="og:description"`)) fail(page, 'no og:description meta tag');
  if (!html.includes(`property="og:image"`)) {
    fail(page, `no og:image meta tag (try ${game.image})`);
  }
  if (!/<link rel="icon"/.test(html)) fail(page, `no favicon link (${label})`);

  /* A game that cannot lead back to the list traps a kid on the page. */
  if (!/games\.html/.test(html)) {
    const code = await scriptText(page, html);
    if (!/games\.html/.test(code)) {
      fail(page, 'no link back to the games list (games.html)');
    }
  }

  /* One clear page heading, in the page or in the scripts that draw it. */
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  if (h1Count > 1) {
    fail(page, `expected one <h1>, found ${h1Count}`);
  } else if (h1Count === 0 && !/<h1[\s>]/.test(await scriptText(page, html))) {
    fail(page, 'no <h1> on the page or in its scripts');
  }
}

/* ------------------------------------------------------ local links + files */

const LINK_PATTERN = /(?:href|src)="([^"]+)"/g;

/** Local links that should resolve on disk. */
const localTargets = (html) =>
  [...html.matchAll(LINK_PATTERN)]
    .map(([, target]) => target)
    .filter(
      (target) =>
        target &&
        !/^(?:https?:|mailto:|tel:|data:|javascript:|#|\/\/)/.test(target) &&
        !target.startsWith('/') &&
        !target.includes('${')
    )
    .map((target) => target.split('#')[0].split('?')[0])
    .filter(Boolean);

const pagesToScan = [
  ...ROOT_PAGES.map((page) => ({ page, base: '.' })),
  ...games.map((game) => ({ page: game.path.replace(/^\.\//, ''), base: '..' })),
];

for (const { page } of pagesToScan) {
  const html = await read(page);
  const base = path.dirname(page);

  for (const target of new Set(localTargets(html))) {
    const resolved = path.normalize(path.join(base, target));
    if (!(await exists(path.join(root, resolved)))) {
      fail(page, `local link points at a missing file: ${target}`);
    }
  }
}

/* --------------------------------------------------------- stale game count */

const countPattern = /\b(\d+)\s+(?:playable\s+)?games\b/gi;
const textSources = ['README.md', ...ROOT_PAGES, 'src/main.js', 'src/scores.js'];

for (const file of textSources) {
  const text = await read(file);
  for (const match of text.matchAll(countPattern)) {
    const claimed = Number(match[1]);
    if (claimed !== games.length) {
      const line = text.slice(0, match.index).split('\n').length;
      fail(file, `line ${line} says "${match[0]}" but there are ${games.length} games`);
    }
  }
}

/* ------------------------------------------------------------------ report */

if (problems.length) {
  console.error(`Site audit found ${problems.length} problem(s):\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error('');
  process.exit(1);
}

console.log(
  `Site audit passed: ${games.length} games, ${listed.size} sitemap entries, ${pagesToScan.length} pages checked.`
);
