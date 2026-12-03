import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { stampOf, stripQuery } from '../../../scripts/stamp-assets.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const jsDir = join(here, 'js');
const html = readFileSync(join(here, 'index.html'), 'utf8');

const stampOnDisk = (absPath) => stampOf(readFileSync(absPath, 'utf8'));

test('every local stylesheet and script in the page is stamped with its current content', () => {
  const refs = [...html.matchAll(/(?:href|src)="([^"]+\.(?:css|js))(\?v=[A-Za-z0-9]+)?"/g)];
  assert.ok(refs.length >= 3, 'expected the page to load its stylesheets and entry script');
  for (const [, url, query] of refs) {
    if (/^https?:/i.test(url)) continue;
    assert.ok(query, `${url} is referenced without a ?v= stamp`);
    const stamp = stampOnDisk(resolve(here, stripQuery(url)));
    assert.equal(query, `?v=${stamp}`, `${url} carries a stale stamp, run node scripts/stamp-assets.mjs`);
  }
});

test('every relative module import is stamped with the module it loads', () => {
  for (const file of readdirSync(jsDir).filter((name) => name.endsWith('.js'))) {
    const text = readFileSync(join(jsDir, file), 'utf8');
    for (const [, spec] of text.matchAll(/from\s+'(\.[^']+)'/g)) {
      const path = stripQuery(spec);
      assert.match(spec, /\?v=[0-9a-f]+$/, `${file} imports ${spec} without a stamp`);
      const stamp = stampOnDisk(resolve(jsDir, path));
      assert.equal(spec, `${path}?v=${stamp}`, `${file} imports ${spec} with a stale stamp, run node scripts/stamp-assets.mjs`);
    }
  }
});

test('the page still loads the one entry module and no unstamped local assets', () => {
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(([, src]) => src);
  assert.deepEqual(scripts.map(stripQuery), ['./js/main.js']);
  const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(([, href]) => href);
  assert.deepEqual(links.map(stripQuery), ['../../../styles.css', './styles.css']);
});
