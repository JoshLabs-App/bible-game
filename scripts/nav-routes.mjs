#!/usr/bin/env node
/**
 * 剧本 nav-routes（纯数据与路由，不开浏览器；并入 npm run audit / check）：
 * 50 章全部解析得出地址；13、33 是特例；独立站模式下换章走绝对地址；1 / 50 前后章边界；全景地址；外壳章读 runtime。
 * --selftest：逐种故意破坏路由表，每一种都必须让检查变红（否则自检本身红）。
 */
import { loadNav } from './nav-lib.mjs';

const FULL = 'https://game.askbible.me';
async function run(mutate = []) {
  const nav = await loadNav(mutate);
  const fails = [];
  const eq = (got, want, what) => { if (got !== want) fails.push(`${what}：得到 ${got}，应为 ${want}`); };
  const full = { site: 'full' }, solo = { site: 'ch33only' };
  for (let n = 1; n <= 50; n++) {
    for (const ctx of [full, solo]) {
      const h = nav.chapterHref(n, ctx), p = nav.chapterPanoramaHref(n, ctx);
      if (!h || !p) fails.push(`第 ${n} 章（${ctx.site}）解析不出地址`);
      if (!nav.chapterNavEntry(n)) fails.push(`第 ${n} 章没有章名`);
    }
    if (n !== 13 && n !== 33) eq(nav.chapterHref(n, full), `/?ch=${n}`, `第 ${n} 章换章地址`);
    eq(nav.chapterPanoramaHref(n, full), `/?ch=${n}&view=map`, `第 ${n} 章全景地址`);
    eq(nav.chapterPanoramaHref(n, solo), `${FULL}/?ch=${n}&view=map`, `独立站第 ${n} 章全景地址`);
    if (n !== 33) eq(nav.chapterHref(n, solo), n === 13 ? `${FULL}/ch13` : `${FULL}/?ch=${n}`, `独立站第 ${n} 章换章地址`);
  }
  eq(nav.chapterHref(13, full), '/ch13', '第 13 章特例');
  eq(nav.chapterHref(33, full), '/ch33', '第 33 章特例');
  eq(nav.chapterHref(33, solo), '/ch33', '独立站第 33 章留在本站');
  eq(nav.prevChapter(1), null, '1 没有上一章');
  eq(nav.nextChapter(50), null, '50 没有下一章');
  eq(nav.prevChapter(2), 1, '2 的上一章');
  eq(nav.nextChapter(49), 50, '49 的下一章');
  eq(nav.prevChapter(50), 49, '50 的上一章');
  eq(nav.nextChapter(1), 2, '1 的下一章');
  eq(nav.chapterHref(20, { site: 'full', runtimeOf: (c) => (c === 20 ? 'shell' : 'legacy') }), '/chapter.html?ch=20', '外壳章读 runtime');
  eq(nav.chapterHref(21, { site: 'full', runtimeOf: (c) => (c === 20 ? 'shell' : 'legacy') }), '/?ch=21', '非外壳章走默认');
  eq(nav.rangeShort('19:1–29，另19:30–38只留阅读'), '19:1–29', '范围主体');
  return fails;
}

if (process.argv.includes('--selftest')) {
  const cases = [
    ['13 指错', [["13: '/ch13'", "13: '/?ch=13'"]]],
    ['33 指错', [["33: '/ch33'", "33: '/?ch=33'"]]],
    ['独立站不转绝对地址', [["ctx.site === 'ch33only' && !localOk ? FULL_SITE_ORIGIN + path : path", 'path']]],
    ['全景参数写错', [["'&view=map'", "'&view=sat'"]]],
    ['50 有下一章', [['n < CHAPTER_NAV_COUNT ? n + 1', 'n <= CHAPTER_NAV_COUNT ? n + 1']]],
    ['1 有上一章', [['n > 1 && n <= CHAPTER_NAV_COUNT ? n - 1', 'n >= 1 && n <= CHAPTER_NAV_COUNT ? n - 1']]],
  ];
  let bad = 0;
  for (const [name, m] of cases) {
    const f = await run(m);
    console.log(`${f.length ? '✅ 变红了' : '❌ 没变红'}：${name}${f.length ? `（${f.length} 条，如：${f[0]}）` : ''}`);
    if (!f.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
const fails = await run();
if (fails.length) { console.error('❌ nav-routes 未通过：\n' + fails.slice(0, 20).map((f) => '  - ' + f).join('\n')); process.exit(1); }
console.log('✅ nav-routes 通过（50 章 × 完整站/独立站；13、33 特例；前后章边界；外壳章 runtime）');
