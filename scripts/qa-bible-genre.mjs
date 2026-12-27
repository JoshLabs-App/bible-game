#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BIBLE_CANON } from '../src/data/bibleCanon.ts';
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.argv[2] || 'http://127.0.0.1:5198/bible.html';
const out = resolve('docs/releases/2026-11-17-newtestament');
await mkdir(out, { recursive: true });
const report = { url, checks: {}, pageErrors: [], screenshots: [] };
const browser = await chromium.launch({ ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}) });
async function check(name, fn) { try { report.checks[name] = { status: 'passed', ...(await fn()) }; } catch (e) { report.checks[name] = { status: 'failed', error: e.stack }; } }
async function open(viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await context.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', e => report.pageErrors.push(e.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.locator('#catalog').waitFor();
  return page;
}
async function choose(page, id) { await page.locator('#catalog').click(); await page.locator(`[data-book="${id}"]`).click(); }
async function snap(page, name, fullPage = false) { await page.screenshot({ path: resolve(out, name), fullPage, timeout: 20000 }); report.screenshots.push(name); }
try {
  await check('nineGenres', async () => {
    const page = await open(); const representatives = new Map();
    for (const b of BIBLE_CANON) if (!representatives.has(b.genre)) representatives.set(b.genre, b.id);
    assert.equal(representatives.size, 9);
    let dimensions = 0;
    for (const [genre, id] of representatives) {
      await choose(page, id);
      const details = page.locator('.observation-workbench');
      if (!await details.evaluate(el => el.open)) await details.locator('summary').click();
      await page.locator('[data-verse]').first().click();
      const verse = Number(await page.locator('[data-verse]').first().getAttribute('data-verse'));
      const keys = await page.locator('[data-genre-toggle]').evaluateAll(nodes => nodes.map(node => node.dataset.genreToggle));
      assert.ok(keys.length >= 2, genre);
      for (const key of keys) {
        await page.locator(`[data-genre-toggle="${key}"]`).click();
        assert.equal(await page.locator(`[data-genre-remove="${key}"][data-genre-verse="${verse}"]`).count(), 1, `${genre}/${key}`);
        dimensions++;
      }
      await page.locator(`[data-genre-toggle="${keys[0]}"]`).click();
      assert.equal(await page.locator(`[data-genre-remove="${keys[0]}"]`).count(), 0, genre);
      assert.equal(await page.locator(`[data-genre-remove="${keys[1]}"][data-genre-verse="${verse}"]`).count(), 1, genre);
      await page.locator(`[data-genre-clear="${keys[1]}"]`).click();
      assert.equal(await page.locator(`[data-genre-remove="${keys[1]}"]`).count(), 0, genre);
    }
    await page.context().close(); return { genres: [...representatives.keys()], dimensions };
  });
  await check('poetryPersistenceAndExport', async () => {
    const page = await open({ width: 390, height: 844 });
    await choose(page, 'PSA'); await page.locator('#chapter-select').selectOption('23');
    await page.locator('[data-verse="1"]').click();
    const key = await page.locator('[data-genre-toggle]').first().getAttribute('data-genre-toggle');
    await page.locator('[data-genre-toggle]').first().click();
    const widths = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    assert.ok(widths.scroll <= widths.client + 1, JSON.stringify(widths));
    await page.locator('#genre-workbench').scrollIntoViewIfNeeded(); await snap(page, 'mobile-poetry-workbench.png');
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('#genre-workbench').waitFor();
    assert.equal(await page.locator(`[data-genre-remove="${key}"][data-genre-verse="1"]`).count(), 1);
    await page.locator('#records').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#export-records').click()]);
    const record = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.deepEqual(record.annotations['PSA-23'][key], [1]);
    await page.context().close(); return { widths, reload: true, exportAnnotations: true };
  });
  await check('malformedStorage', async () => {
    const page = await open();
    await page.evaluate(() => localStorage.setItem('bible-road-v1', JSON.stringify({ completed: null, notes: [], annotations: 'broken' })));
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('#catalog').waitFor();
    await choose(page, 'PSA'); assert.ok(await page.locator('#genre-workbench').count());
    await page.context().close(); return { recovered: true };
  });
  await check('lukeFullPage', async () => {
    const page = await open({ width: 1440, height: 960 }); await choose(page, 'LUK');
    await page.locator('#chapter-select').selectOption('2');
    const zoom = parseFloat(await page.locator('.zoom span').textContent()); assert.ok(zoom >= 1.2);
    await snap(page, 'desktop-luke2-full.png', true); await page.context().close(); return { zoom };
  });
} finally { await browser.close(); await writeFile(resolve(out, process.env.BIBLE_QA_PRODUCTION === '1' ? 'qa-genre-production.json' : 'qa-genre.json'), JSON.stringify(report, null, 2) + '\n'); console.log(JSON.stringify(report, null, 2)); }
if (report.pageErrors.length || Object.values(report.checks).some(c => c.status === 'failed')) process.exitCode = 1;
