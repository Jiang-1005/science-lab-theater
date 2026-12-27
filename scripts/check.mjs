import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
function files(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const p = path.join(folder, entry.name);
    return entry.isDirectory() ? files(p) : [p];
  });
}
const paths = files(root);
// The science campus must be discoverable from the teaching landing page,
// and every content-addressed walk bundle must be referenced by its true digest.
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const href of ['walk/index.html', 'plaza/index.html']) {
  assert(home.includes('href="' + href + '"'), 'missing homepage access to ' + href);
  assert(fs.existsSync(path.join(root, href)), 'missing local route ' + href);
}
const walkHtml = fs.readFileSync(path.join(root, 'walk/index.html'), 'utf8');
const bootRefs = [...walkHtml.matchAll(/src="\.\/walk-bootstrap-([a-f0-9]{16})\.js"/g)];
assert.equal(bootRefs.length, 1, 'one exact deferred walk bootstrap expected');
const boot = 'walk-bootstrap-' + bootRefs[0][1] + '.js';
const matches = fs.readdirSync(path.join(root, 'walk')).filter(n => /^walk-bootstrap-[a-f0-9]{16}\.js$/.test(n));
assert.deepEqual(matches, [boot], 'obsolete bootstrap must not be present in release');
const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'walk', boot))).digest('hex');
assert.equal(digest.slice(0,16), bootRefs[0][1], 'walk bootstrap name must match content');
console.log('Homepage routes and content-addressed walk bootstrap verified.');
const scripts = paths.filter(p => /\.(c?js)$/.test(p));
for (const p of scripts) {
  // All bundled runtime scripts use classic JS/CJS wrappers. This checks syntax, not browser execution.
  new vm.Script(fs.readFileSync(p, 'utf8'), { filename: path.relative(root, p) });
}
let inline = 0;
for (const p of paths.filter(p => p.endsWith('.html'))) {
  const html = fs.readFileSync(p, 'utf8');
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/.test(m[1]) || /\btype\s*=\s*["'](?:application\/json|application\/ld\+json|importmap)["']/i.test(m[1]) || !m[2].trim()) continue;
    new vm.Script(m[2], { filename: path.relative(root, p) + ':inline' });
    inline++;
  }
}
const catalogData = JSON.parse(fs.readFileSync(path.join(root, 'plaza/catalog/catalog.json'), 'utf8'));
const catalog = require(path.join(root, 'plaza/catalog/catalog.js'));
assert.deepEqual(JSON.parse(JSON.stringify(catalog)), catalogData);
const ids = new Set();
for (const item of catalog.items) {
  assert(!ids.has(item.id), 'duplicate catalog item: ' + item.id);
  ids.add(item.id);
  assert.equal(item.href, item.url);
  assert.equal(item.href, item.appUrl);
  assert(/^\/(?!\/)/.test(item.href));
  assert(fs.existsSync(path.resolve(root, '.' + item.href.split(/[?#]/)[0])));
}
for (const item of catalog.guides) assert.equal(item.href, item.url);
console.log('Parsed JS/CJS:', scripts.length, '| inline scripts:', inline, '| catalog:', catalog.items.length, 'interactive /', catalog.guides.length, 'guided');
const tests = paths.filter(p => p.endsWith('.cjs')).sort();
for (const p of tests) {
  const result = spawnSync(process.execPath, [p], {cwd: path.dirname(p), encoding: 'utf8'});
  if (result.error) throw result.error;
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  assert.equal(result.status, 0, 'Model check failed: ' + path.relative(root,p));
  console.log('PASS:', path.relative(root,p));
}
console.log('Passing model test files:', tests.length);
