import test from 'node:test';
import assert from 'node:assert/strict';

import { stampOf, stripQuery, withStamp, rewriteImports, importedNames, STAMP_LENGTH } from './stamp-assets.mjs';

test('a stamp is stable for identical content', () => {
  assert.equal(stampOf('body { color: red; }'), stampOf('body { color: red; }'));
});

test('a stamp changes when the content changes, which is what busts the cache', () => {
  assert.notEqual(stampOf('body { color: red; }'), stampOf('body { color: blue; }'));
});

test('stamps are short hex strings safe for a query string', () => {
  const stamp = stampOf('anything');
  assert.match(stamp, /^[0-9a-f]+$/);
  assert.equal(stamp.length, STAMP_LENGTH);
});

test('stripQuery keeps the path and drops any old stamp', () => {
  assert.equal(stripQuery('./styles.css'), './styles.css');
  assert.equal(stripQuery('./styles.css?v=abc123'), './styles.css');
});

test('withStamp replaces an existing stamp instead of stacking a second one', () => {
  assert.equal(withStamp('./styles.css', 'new1'), './styles.css?v=new1');
  assert.equal(withStamp('./styles.css?v=old', 'new1'), './styles.css?v=new1');
  assert.equal(withStamp('../../../styles.css?v=old', 'abc'), '../../../styles.css?v=abc');
});

test('module imports are stamped from the modules they point at', () => {
  const source = "import { UI } from './ui.js';\nimport { clamp } from './util.js?v=stale';\nimport x from 'external-package';\n";
  const stamped = rewriteImports(source, (name) => ({ 'ui.js': 'aaa111', 'util.js': 'bbb222' })[name]);
  assert.match(stamped, /from '\.\/ui\.js\?v=aaa111'/);
  assert.match(stamped, /from '\.\/util\.js\?v=bbb222'/);
  assert.match(stamped, /from 'external-package'/);
  assert.doesNotMatch(stamped, /v=stale/);
});

test('rewriting twice changes nothing', () => {
  const source = "import { UI } from './ui.js';\n";
  const once = rewriteImports(source, () => 'ccc333');
  const twice = rewriteImports(once, () => 'ccc333');
  assert.equal(once, twice);
});

test('imported names are read without their stamps', () => {
  assert.deepEqual(importedNames("import a from './a.js?v=1';\nimport b from './b.js';"), ['a.js', 'b.js']);
});
