#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BIBLE_CANON } from '../src/data/bibleCanon.ts';
import { ACTS_STORY } from '../src/data/actsStory.ts';
import { LUKE_STORY } from '../src/data/lukeStory.ts';
import { PAUL_JOURNEYS } from '../src/data/paulJourneys.ts';

// Browser font loading can hang in a headless environment; do not make evidence
// capture wait indefinitely for network fonts.
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.argv[2] || 'http://127.0.0.1:5198/bible.html';
const output = resolve(process.argv[3] || 'docs/releases/2026-11-17-newtestament');
const captureEvidence = process.env.BIBLE_QA_SKIP_SCREENSHOTS !== '1';
const text = JSON.parse(await readFile(new URL('../public/scripture/bible.json', import.meta.url), 'utf8'));
const report = { url, browser: '', checks: {}, screenshots: [], pageErrors: [], resourceErrors: [] };
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}),
});
report.browser = `Chromium ${browser.version()}`;

async function open(viewport, mobile = false) {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => report.pageErrors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
      report.resourceErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.locator('#catalog').waitFor({ timeout: 30000 });
  return page;
}

async function choose(page, id) {
  await page.locator('#catalog').click();
  await page.locator(`[data-book="${id}"]`).click();
}

async function screenshot(page, name, selector) {
  if (!captureEvidence) return;
  await mkdir(resolve(output, name, '..'), { recursive: true });
  const path = resolve(output, name);
  const scope = page.locator(selector || 'body');
  await scope.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode().catch(() => {}))));
  if (selector) await page.locator(selector).screenshot({ path });
  else await page.screenshot({ path, fullPage: true });
  report.screenshots.push(name);
}

async function check(name, run) {
  const start = Date.now();
  try {
    const result = await run();
    report.checks[name] = { status: 'passed', ...result, durationMs: Date.now() - start };
  } catch (error) {
    report.checks[name] = { status: 'failed', error: error.message, durationMs: Date.now() - start };
  }
}

async function assertNoOverflow(page) {
  const widths = await page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.documentElement;
    return { clientWidth, scrollWidth };
  });
  assert.ok(widths.scrollWidth <= widths.clientWidth + 1, `Horizontal overflow: ${JSON.stringify(widths)}`);
  return widths;
}

try {
  const desktop = await open({ width: 1440, height: 960 });
  await check('catalog', async () => {
    await desktop.locator('#catalog').click();
    const ids = await desktop.locator('[data-book]').evaluateAll(items => items.map(item => item.dataset.book));
    assert.deepEqual(ids, BIBLE_CANON.map(book => book.id));
    await desktop.locator('#book-search').fill('Romans');
    assert.equal(await desktop.locator('[data-book]:visible').count(), 1);
    assert.equal(await desktop.locator('[data-book]:visible').getAttribute('data-book'), 'ROM');
    await desktop.locator('#close-modal').click();
    for (const book of BIBLE_CANON) {
      await choose(desktop, book.id);
      assert.ok((await desktop.locator('h1').innerText()).startsWith(book.name), book.id);
      assert.equal(await desktop.locator('#chapter-select option').count(), book.chapters, book.id);
      assert.equal(await desktop.locator('#scripture-text .verse span').first().textContent(), text[book.id]['1'][0], book.id);
    }
    return { bookSelections: ids.length };
  });
  await check('storyObservations', async () => {
    let chapters = 0;
    let observations = 0;
    let reviews = 0;
    for (const [id, story] of [['LUK', LUKE_STORY], ['ACT', ACTS_STORY]]) {
      await choose(desktop, id);
      for (const chapter of story) {
        await desktop.locator('#chapter-select').selectOption(String(chapter.chapter));
        assert.equal(await desktop.locator('[data-beat]').count(), chapter.beats.length, chapter.title);
        for (const [index, beat] of chapter.beats.entries()) {
          const label = `${id} ${chapter.chapter} / ${beat.title}`;
          await desktop.locator(`[data-beat="${index}"]`).click();
          assert.equal(await desktop.locator('.scene-title h2').textContent(), beat.title, label);
          await desktop.locator('[data-target="0"]').click();
          const meaning = desktop.locator('.story-reading .meaning');
          await meaning.waitFor({ state: 'visible' });
          assert.equal(await meaning.textContent(), beat.meaning, label);
          assert.equal(await desktop.locator('#scripture-text .verse').count(), beat.verses[1] - beat.verses[0] + 1, label);
          assert.deepEqual(await desktop.locator('#scripture-text .verse span').allTextContents(), text[id][String(chapter.chapter)].slice(beat.verses[0] - 1, beat.verses[1]), label);
          observations++;
        }
        await desktop.locator('#finish-chapter').click();
        await desktop.locator('[data-answer]').first().click();
        assert.ok(await desktop.locator('#continue-chapter').isHidden(), 'Incorrect review answer must not complete the chapter');
        await desktop.locator('[data-answer]').filter({ hasText: chapter.review.answer }).click();
        assert.ok(await desktop.locator('#continue-chapter').isVisible(), `${id} ${chapter.chapter} review`);
        const record = await desktop.evaluate(() => JSON.parse(localStorage.getItem('bible-road-v1')));
        assert.ok(record.read.includes(`${id}-${chapter.chapter}`), 'Correct review must save chapter progress');
        await desktop.locator('#continue-chapter').click();
        if (chapter.chapter === story.length) await desktop.locator('#close-modal').click();
        reviews++;
        chapters++;
      }
    }
    return { chapters, observations, reviews, completeVerseTextCompared: true };
  });
  await check('routes', async () => {
    await desktop.locator('#routes').click();
    assert.equal(await desktop.locator('[data-journey]').count(), PAUL_JOURNEYS.length);
    let stops = 0;
    let baseMapGeometry = 0;
    for (const [index, journey] of PAUL_JOURNEYS.entries()) {
      await desktop.locator(`[data-journey="${index}"]`).click();
      assert.equal(await desktop.locator('[data-stop]').count(), journey.stops.length, journey.id);
      assert.equal(await desktop.locator('.map-dot').count(), journey.stops.length, journey.id);
      baseMapGeometry = Math.max(baseMapGeometry, await desktop.locator('.map-land path').count());
      for (const [number, stop] of journey.stops.entries()) {
        const label = `${journey.id} · ${stop.label}`;
        await desktop.locator(`[data-stop="${number}"]`).click();
        assert.equal(await desktop.locator('.stop-detail h2').textContent(), stop.label, label);
        assert.ok((await desktop.locator('.stop-detail .reference').textContent()).includes(stop.reference), label);
        const [longitude, latitude] = stop.coordinates;
        const pin = desktop.locator('.map-dot.chosen');
        assert.equal(Number(await pin.getAttribute('cx')), (longitude - 9) / 29 * 1000, label);
        assert.equal(Number(await pin.getAttribute('cy')), (44.5 - latitude) / 15.5 * 600, label);
        await desktop.locator('#read-stop').click();
        assert.ok((await desktop.locator('h1').textContent()).startsWith('使徒行传'), label);
        assert.equal(await desktop.locator('#chapter-select').inputValue(), String(stop.chapter), label);
        const displayed = desktop.locator('#scripture-text .verse');
        assert.equal(await displayed.count(), stop.verses[1] - stop.verses[0] + 1, label);
        for (let verse = stop.verses[0]; verse <= stop.verses[1]; verse++) {
          assert.equal(await desktop.locator(`#verse-${verse} span`).textContent(), text.ACT[String(stop.chapter)][verse - 1], `${label} verse ${verse}`);
        }
        await desktop.locator('#routes').click();
        stops++;
      }
    }
    return { routes: PAUL_JOURNEYS.length, stops, baseMapGeometry, verseLink: 'Each stop opens its complete cited verse range.' };
  });

  await check('baseMap', async () => {
    const features = await desktop.locator('.map-land path').count();
    assert.ok(features > 0, 'Base map has no land geometry');
    return { features };
  });

  const mobile = await open({ width: 390, height: 844 }, true);
  await check('mobile', async () => {
    const reading = await assertNoOverflow(mobile);
    assert.equal(reading.clientWidth, 390);
    await mobile.locator('#catalog').click();
    const catalog = await assertNoOverflow(mobile);
    await mobile.locator('#close-modal').click();
    await mobile.locator('#routes').click();
    await mobile.locator('[data-journey="3"]').click();
    const routes = await assertNoOverflow(mobile);
    return { reading, catalog, routes };
  });
  await check('genreNoteReload', async () => {
    await choose(mobile, 'PSA');
    await mobile.locator('#chapter-select').selectOption('23');
    await assertNoOverflow(mobile);
    assert.ok(await mobile.locator('.genre-guide').isVisible());
    for (const verse of [1, 4]) await mobile.locator(`[data-verse="${verse}"]`).click();
    const note = '第 1、4 节从牧养写到在幽谷中的同在。';
    await mobile.locator('#observation-note').fill(note);
    await mobile.locator('#save-note').click();
    assert.equal(await mobile.locator('#note-status').textContent(), '已保存在此浏览器');
    await mobile.locator('#finish-chapter').click();
    await mobile.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await mobile.locator('#observation-note').waitFor();
    assert.equal(await mobile.locator('#chapter-select').inputValue(), '23');
    assert.equal(await mobile.locator('#observation-note').inputValue(), note);
    assert.deepEqual(await mobile.locator('[data-verse][aria-pressed="true"]').evaluateAll(items => items.map(item => Number(item.dataset.verse))), [1, 4]);
    assert.match(await mobile.locator('#finish-chapter').textContent(), /本章已留足迹/);
    return { book: 'PSA', chapter: 23, verses: [1, 4], notePersisted: true, readingProgressPersisted: true };
  });
  if (captureEvidence) {
    // Capture failures are reported independently and cannot abort functional
    // loops or prevent the remaining screenshots from being attempted.
    await check('screenshotLuke', async () => {
      const page = await open({ width: 1440, height: 960 });
      await choose(page, 'LUK');
      await page.locator('#chapter-select').selectOption('2');
      while (Number.parseFloat(await page.locator('.zoom span').textContent()) < 1.2) await page.locator('#zoom-in').click();
      await screenshot(page, 'desktop/luke-closeup.png', '#stage');
      await page.context().close();
      return { zoom: '>= 1.2' };
    });
    await check('screenshotRouteDesktop', async () => {
      const page = await open({ width: 1440, height: 960 });
      await page.locator('#routes').click();
      await screenshot(page, 'desktop/route-closeup.png', '.map-wrap');
      await page.context().close();
    });
    await check('screenshotRouteMobile', async () => {
      const page = await open({ width: 390, height: 844 }, true);
      await page.locator('#routes').click();
      await page.locator('[data-journey="3"]').click();
      await screenshot(page, 'mobile/route-closeup.png', '.journey-grid');
      await page.context().close();
    });
    await check('screenshotGenreMobile', async () => {
      const page = await open({ width: 390, height: 844 }, true);
      await choose(page, 'PSA');
      await page.locator('#chapter-select').selectOption('23');
      await screenshot(page, 'mobile/genre-closeup.png', '.reading-grid');
      await page.context().close();
    });
  }
} catch (error) {
  report.setupError = error.message;
} finally {
  await browser.close();
  report.resourceErrors = [...new Set(report.resourceErrors)];
  await writeFile(resolve(output, 'qa.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}

if (report.setupError || report.pageErrors.length || report.resourceErrors.length ||
    Object.values(report.checks).some(result => result.status === 'failed')) process.exitCode = 1;
