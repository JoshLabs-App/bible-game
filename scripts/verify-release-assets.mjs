#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(import.meta.dirname, '..');
const base = process.argv[2];
assert.ok(base && /^https?:\/\//.test(base), 'Supply the deployed site URL');
const output = resolve(process.argv[3] || 'docs/releases/2026-11-17-newtestament/production-assets.json');
const paths = new Set(['index.html', 'bible.html', 'jabbok.html', 'scripture/bible.json']);
for (const entry of ['index.html', 'bible.html', 'jabbok.html']) {
  const html = await readFile(resolve(root, 'dist', entry), 'utf8');
  for (const [, path] of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+\.(?:js|css))"/g)) paths.add(path.slice(1));
}
for (const name of await readdir(resolve(root, 'dist/newtestament'))) {
  if (/\.(?:webp|geojson)$/.test(name) || name === 'audio-published.json') paths.add(`newtestament/${name}`);
  assert.notEqual(name, 'audio', 'Generated recordings must be hosted on R2');
}
// 旧断言「恰好 38 张图」已撤：新增图会让它误报。素材是否齐全由 scripts/check-dist-assets.mjs（构建后）和 scripts/probe-live-assets.mjs（上线后）负责。
assert.ok([...paths].some(path => path.endsWith('.webp')), 'Expected image assets in newtestament');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { base, checkedAt: new Date().toISOString(), assets: [], errors: [] };
const queue = [...paths];
async function worker() {
  while (queue.length) {
    const path = queue.shift();
    try {
      const local = await readFile(resolve(root, 'dist', path));
      const response = await fetch(new URL(path, base.endsWith('/') ? base : base + '/'), { signal: AbortSignal.timeout(60000) });
      assert.equal(response.status, 200, `${path} status`);
      const remote = Buffer.from(await response.arrayBuffer());
      assert.equal(hash(remote), hash(local), `${path} differs from the accepted build`);
      report.assets.push({ path, bytes: remote.length, sha256: hash(remote), contentType: response.headers.get('content-type') });
    } catch (error) { report.errors.push({ path, message: error.message }); }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
report.assets.sort((a, b) => a.path.localeCompare(b.path));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ checked: report.assets.length, errors: report.errors, output }));
assert.equal(report.errors.length, 0, 'Deployed assets differ from the build');
