#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BIBLE_CANON } from '../src/data/bibleCanon.ts';

process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const output = resolve(root, 'docs/releases/2026-11-17-newtestament');
const file = pathToFileURL(resolve(root, '全本圣经离线版.html')).href;
const bible = JSON.parse(await readFile(resolve(root, 'public/scripture/bible.json'), 'utf8'));
await mkdir(output, { recursive: true });
const report = { file, checks: {}, pageErrors: [], networkRequests: [], screenshots: [] };
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const target = resolve(dist, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
    if (!target.startsWith(dist + sep)) throw new Error('invalid path');
    const data = await readFile(target);
    response.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream' });
    response.end(data);
  } catch { response.writeHead(404); response.end(); }
});
const remoteBase = process.argv[2]?.replace(/\/$/, '');
if (!remoteBase) await new Promise(resolvePromise => server.listen(0, '127.0.0.1', resolvePromise));
const base = remoteBase || `http://127.0.0.1:${server.address().port}`;
report.base = base;
const browser = await chromium.launch({ ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}) });
async function check(name, fn) {
  const start = Date.now();
  try { report.checks[name] = { status: 'passed', ...(await fn()), durationMs: Date.now() - start }; }
  catch (error) { report.checks[name] = { status: 'failed', error: error.stack || error.message, durationMs: Date.now() - start }; }
}
async function screenshot(page, name) {
  await page.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode().catch(() => {}))));
  await page.screenshot({ path: resolve(output, name), fullPage: false, timeout: 15000 });
  report.screenshots.push(name);
}
async function choose(page, id) {
  await page.locator('#catalog').click();
  await page.locator(`[data-book="${id}"]`).click();
}
try {
  await check('offlineReading', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, offline: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => report.pageErrors.push(`offline: ${error.message}`));
    page.on('request', request => { if (/^https?:/i.test(request.url())) report.networkRequests.push(request.url()); });
    await page.goto(file, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#catalog').waitFor({ timeout: 60000 });
    const audioEntries = await page.evaluate(() => Object.keys(window.__BIBLE_AUDIO__ || {}).length);
    assert.equal(audioEntries, 224, 'embedded published narration manifest');
    for (const book of BIBLE_CANON) {
      await choose(page, book.id);
      assert.ok((await page.locator('h1').innerText()).startsWith(book.name), book.id);
      assert.equal(await page.locator('#chapter-select option').count(), book.chapters, book.id);
      assert.equal(await page.locator('#scripture-text .verse span').first().textContent(), bible[book.id]['1'][0], book.id);
    }
    for (const id of ['LUK', 'ACT']) {
      const book = BIBLE_CANON.find(book => book.id === id);
      await choose(page, id);
      for (const chapter of [1, book.chapters]) {
        await page.locator('#chapter-select').selectOption(String(chapter));
        assert.ok(await page.locator('[data-beat]').count() > 0, `${id} ${chapter} scenes`);
        assert.equal(await page.locator('#scripture-text .verse span').first().textContent(), bible[id][String(chapter)][0], `${id} ${chapter}`);
        await page.locator('[data-target="0"]').click();
        await page.locator('.story-reading .meaning').waitFor({ state: 'visible' });
        assert.ok(await page.locator('.scene-bg').evaluate(img => img.complete && img.naturalWidth > 0), `${id} ${chapter} image`);
      }
    }
    await screenshot(page, 'offline-reading.png');
    await page.locator('#routes').click();
    assert.equal(await page.locator('[data-journey]').count(), 4);
    assert.ok(await page.locator('.map-land path').count() > 0);
    await page.locator('[data-journey="3"]').click();
    await page.locator('[data-stop="1"]').click();
    await page.locator('#read-stop').click();
    assert.equal(await page.locator('#chapter-select').inputValue(), '27');
    await screenshot(page, 'offline-route-reading.png');
    await choose(page, 'PSA');
    await page.locator('#chapter-select').selectOption('23');
    await page.locator('[data-verse="1"]').click();
    await page.locator('#observation-note').fill('离线观察：耶和华是我的牧者。');
    await page.locator('#save-note').click();
    await page.locator('#finish-chapter').click();
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#observation-note').waitFor();
    assert.equal(await page.locator('#observation-note').inputValue(), '离线观察：耶和华是我的牧者。');
    assert.equal(await page.locator('[data-verse="1"]').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('#finish-chapter').textContent(), /本章已留足迹/);
    assert.deepEqual(report.networkRequests, [], 'offline file requested remote resources');
    await context.close();
    return { books: BIBLE_CANON.length, sceneChapters: ['LUK 1', 'LUK 24', 'ACT 1', 'ACT 28'], routes: 4, noteReload: true, audioManifestEntries: audioEntries, networkRequests: 0 };
  });
  await check('genesisDistSmoke', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => report.pageErrors.push(`genesis: ${error.message}`));
    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#game-canvas').waitFor({ timeout: 60000 });
    await page.locator('#btn-chapter-grid').waitFor({ state: 'visible', timeout: 60000 });
    await page.locator('#btn-chapter-grid').click();
    assert.ok(await page.getByText('创世记', { exact: false }).count() > 0);
    await screenshot(page, 'dist-genesis-smoke.png');
    await context.close();
    return { canvas: true, chapterDirectoryOpened: true };
  });
  await check('sceneMappings', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => report.pageErrors.push(`acts: ${error.message}`));
    await page.goto(`${base}/bible.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#catalog').waitFor();
    const scenes = [
      ['ACT', 27, 0, 'neutral-harbor'], ['ACT', 27, 1, 'neutral-harbor'],
      ['ACT', 27, 2, 'storm-sea', 'dist-acts27-storm-closeup.png'], ['ACT', 27, 3, 'storm-sea'], ['ACT', 27, 4, 'malta'],
      ['ACT', 28, 0, 'malta-fire', 'dist-acts28-closeup.png'],
      ['ACT', 16, 2, 'philippi', 'dist-acts16-philippi-closeup.png'], ['ACT', 16, 4, 'neutral-prison'], ['ACT', 16, 5, 'neutral-prison'],
      ['ACT', 20, 2, 'miletus'], ['ACT', 20, 3, 'miletus'], ['ACT', 20, 4, 'miletus'],
      ['LUK', 24, 1, 'emmaus', 'dist-luke24-emmaus-closeup.png'], ['LUK', 24, 2, 'neutral-house'],
      ['LUK', 5, 0, 'lake'],
    ];
    let selectedBook = '';
    for (const [id, chapter, index, image, shot] of scenes) {
      if (id !== selectedBook) { await choose(page, id); selectedBook = id; }
      if (await page.locator('#chapter-select').inputValue() !== String(chapter)) await page.locator('#chapter-select').selectOption(String(chapter));
      await page.locator(`[data-beat="${index}"]`).click();
      const bg = page.locator('.scene-bg');
      assert.ok((await bg.getAttribute('src')).endsWith(`/${image}.webp`), `${id} ${chapter} beat ${index + 1}: expected ${image}`);
      assert.ok(await bg.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }), `${image} image decoded`);
      if (['neutral-harbor', 'storm-sea', 'malta', 'philippi', 'miletus', 'lake'].includes(image)) {
        assert.equal(await page.locator('#stage .cast, #stage .walker').count(), 0, `${id} ${chapter}:${index + 1} no figures on water`);
        assert.ok(await page.locator('.cast-strip .cast').count() > 0, `${id} ${chapter}:${index + 1} portraits below scene`);
      }
      if (image === 'malta-fire') assert.ok(await page.locator('#stage .cast').count() > 0, 'ACT 28 Paul stays in fire scene');
      if (image === 'storm-sea' || image === 'philippi') {
        const position = await page.locator('[data-target="0"]').getAttribute('style');
        assert.match(position, image === 'storm-sea' ? /left:\s*67%;\s*top:\s*30%/ : /left:\s*60%;\s*top:\s*62%/, `${id} ${chapter} target position`);
      }
      if (shot) await screenshot(page, shot);
    }
    const zoom = parseFloat(await page.locator('.zoom span').textContent());
    assert.ok(zoom >= 1.2, `zoom ${zoom}`);
    await context.close();
    return { scenes: scenes.length, zoom };
  });
  await check('jabbokDistSmoke', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => report.pageErrors.push(`jabbok: ${error.message}`));
    await page.goto(`${base}/jabbok.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#jabbok:not([aria-busy])').waitFor({ timeout: 60000 });
    assert.ok(await page.locator('#dawn-world').isVisible());
    assert.ok((await page.locator('#dawn-verse').textContent()).trim());
    await page.locator('#dawn-zoom').click();
    assert.equal(await page.locator('#dawn-zoom').getAttribute('aria-pressed'), 'true');
    await page.locator('#dawn-study').click();
    assert.ok(await page.locator('#dawn-notes').isVisible());
    await screenshot(page, 'dist-jabbok-smoke.png');
    await context.close();
    return { canvas: true, closeup: true, studyDialog: true };
  });
} finally {
  await browser.close();
  if (!remoteBase) await new Promise(resolvePromise => server.close(resolvePromise));
  await writeFile(resolve(output, remoteBase ? 'qa-artifacts-production.json' : 'qa-artifacts.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}
if (report.pageErrors.length || report.networkRequests.length || Object.values(report.checks).some(check => check.status === 'failed')) process.exitCode = 1;
