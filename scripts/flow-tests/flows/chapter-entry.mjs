// B0-6a 剧本 chapter-entry：chapter.html 入口（所有外壳章的线上入口）。手机 390×844。
//  开发服用开发假章（?ch=0：三幕 tap / walk / gallery，节 1、2、3，没有 uiAct），构建产物用第 13 章（?ch=13：五个外壳幕，界面幕 3/4/5，节 8–17）。
//  · 参数落点：ch / act / verse / 两者同给（act 优先）/ 非法 act、verse 回第 1 幕 / qa=1 才有 __game
//  · 非法章号（没有、不是数、越界、小数）回章列表（/），不抛错（运行器会把页面报错当失败）
//  · 旧页面章（1、2、5、33…）跳地址 = chapterNav 路由表（/?ch=N、/ch33）
//  · 顶栏：全景 / 目录两个图标在、36px、在屏内、不压标题、无横向溢出；embed=1 不出现；点全景、点目录里的章号地址对
//  · CHAPTERS=… 自检：只留指定的章（构建产物上也一样），不设就是全部
// 跳转目标页（主页、ch33）用占位页顶替，不真的去加载（主页 20MB+）。
import { isDevServer, registry } from '../lib/shell-play.mjs';

const STUB = '<!doctype html><title>stub</title><body>stub</body>';

async function stubOtherPages(page) {
  await page.route('**/*', (route) => {
    const r = route.request();
    if (r.resourceType() === 'document' && new URL(r.url()).pathname !== '/chapter.html') return route.fulfill({ status: 200, contentType: 'text/html', body: STUB });
    return route.fallback();
  });
}
const where = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };

async function gameUp(c, label) {
  const { page, h } = c;
  await h.waitFor(() => page.evaluate(() => !!window.__game), `${label}：没有 QA 钩子`, 15000);
  await h.waitFor(() => page.evaluate(() => window.__game.validate().join() !== 'validate 还没载入'), `${label}：validate 没载入`, 10000);
}
const state = (page) => page.evaluate(() => ({ ch: window.__game.chapter, actId: window.__game.actId, actIndex: window.__game.actIndex, verses: [...window.__game.verses], phase: window.__game.phase, bad: window.__game.validate() }));

/** 每个环境一张参数表：章、各种地址 → 期望落点（幕 id + 已出现的经文）。 */
function table(dev) {
  if (dev) {
    return { ch: 0, title: '开发假章', cases: [
      ['', 'tap', []], ['&act=1', 'tap', []], ['&act=2', 'walk', [1]],
      ['&act=3', 'gallery', [1, 2]], ['&act=4', 'tap', []], ['&act=0', 'tap', []], ['&act=-1', 'tap', []], ['&act=abc', 'tap', []], ['&act=1.5', 'tap', []], ['&act=99999999', 'tap', []],
      ['&verse=1', 'tap', []], ['&verse=2', 'walk', [1]], ['&verse=3', 'gallery', [1, 2]], ['&verse=4', 'tap', []], ['&verse=0', 'tap', []], ['&verse=x', 'tap', []],
      ['&act=1&verse=2', 'tap', []], ['&act=9&verse=2', 'walk', [1]], ['&step=walk', 'walk', [1]], ['&step=nope', 'tap', []],
    ] };
  }
  return { ch: 13, title: '让出与举目', cases: [
    ['', 'give', []], ['&act=3', 'give', []], ['&act=4', 'look', [8, 9]], ['&act=5', 'quad', [8, 9, 10, 11, 12, 13]],
    ['&act=1', 'give', []], ['&act=2', 'give', []], ['&act=6', 'give', []], ['&act=0', 'give', []], ['&act=abc', 'give', []], ['&act=99', 'give', []],
    ['&verse=8', 'give', []], ['&verse=9', 'give', []], ['&verse=10', 'look', [8, 9]], ['&verse=12', 'look', [8, 9]], ['&verse=14', 'quad', [8, 9, 10, 11, 12, 13]],
    ['&verse=16', 'dust', [8, 9, 10, 11, 12, 13, 14, 15]], ['&verse=17', 'walk', [8, 9, 10, 11, 12, 13, 14, 15, 16]],
    ['&verse=7', 'give', []], ['&verse=18', 'give', []], ['&verse=0', 'give', []], ['&verse=x', 'give', []],
    ['&act=4&verse=17', 'look', [8, 9]], ['&act=9&verse=17', 'walk', [8, 9, 10, 11, 12, 13, 14, 15, 16]],
  ] };
}

export default [
  {
    id: 'chapter-entry',
    name: 'chapter.html 入口：参数落点（ch / act / verse / step / qa）、非法参数回安全默认且不抛错、旧页面章跳路由表地址、章号不存在回章列表、顶栏全景 / 目录图标（embed=1 不出现、无溢出）、CHAPTERS 自检',
    open: { viewport: { width: 390, height: 844 } },
    async run(c) {
      const { page, h, step, base, go } = c;
      const dev = await isDevServer(base);
      const T = table(dev);
      await stubOtherPages(page);

      step('参数落点');
      for (const [extra, actId, verses] of T.cases) {
        const url = `/chapter.html?ch=${T.ch}${extra}&qa=1`;
        await go(url);
        await gameUp(c, url);
        const s = await state(page);
        if (s.ch !== T.ch) throw new Error(`${url}：章 ${s.ch} ≠ ${T.ch}`);
        if (s.actId !== actId) throw new Error(`${url}：落在幕 ${s.actId}，应是 ${actId}`);
        if (s.verses.join() !== verses.join()) throw new Error(`${url}：已出现经文 [${s.verses}]，应是 [${verses}]`);
        if (s.phase !== 'play') throw new Error(`${url}：阶段 ${s.phase}`);
        if (s.bad.length) throw new Error(`${url}：validate 不空：${s.bad[0]}`);
      }

      step('不带 qa=1 就没有 __game');
      await go(`/chapter.html?ch=${T.ch}`);
      await h.waitFor(() => page.evaluate(() => document.getElementById('ch13-root')?.dataset.phase === 'play'), '页面没起来', 15000);
      if (await page.evaluate(() => !!window.__game)) throw new Error('没带 qa=1 却有 window.__game');
      const title = await page.title();
      if (!title.includes('第') || !title.includes(T.title)) throw new Error(`页面标题没带章名：${title}`);

      step('章号不存在 / 不是数：回章列表，不抛错');
      const bad = ['', '?ch=abc', '?ch=999', '?ch=-3', '?ch=1.5', '?ch=13x', '?ch=51', '?ch=%20', '?act=3', '?verse=4'];
      if (!dev) bad.push('?ch=0');
      for (const q of bad) {
        await go('/chapter.html' + q);
        await h.waitFor(() => where(page) === '/', `chapter.html${q}：没有回章列表（停在 ${where(page)}）`, 8000);
      }

      step('旧页面章：跳路由表地址（第 13 章在 shell 里，不在此列）');
      for (const [q, to] of [['?ch=1', '/?ch=1'], ['?ch=2&act=3&qa=1', '/?ch=2'], ['?ch=5', '/?ch=5'], ['?ch=33', '/ch33'], ['?ch=50&verse=3', '/?ch=50'], ['?ch=14', '/?ch=14']]) {
        await go('/chapter.html' + q);
        await h.waitFor(() => where(page) === to, `chapter.html${q}：应跳 ${to}，实际 ${where(page)}`, 8000);
      }

      step('顶栏图标：在、36px、屏内、不压标题、无溢出');
      await go(`/chapter.html?ch=${T.ch}&act=${dev ? 2 : 4}&qa=1`);
      await gameUp(c, '顶栏');
      await h.waitFor(() => page.evaluate(() => !!document.getElementById('nav-btn-toc')), '没有目录图标', 8000);
      const info = await page.evaluate(() => {
        const r = (e) => { const b = document.querySelector(e).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
        const ti = document.querySelector('#ch13-act-title'), range = document.createRange(); range.selectNodeContents(ti);
        const tb = range.getBoundingClientRect();
        return { g: r('#nav-btn-panorama'), t: r('#nav-btn-toc'), title: { r: tb.right, b: tb.bottom, t: tb.top, w: tb.width }, ov: document.documentElement.scrollWidth - innerWidth, vw: innerWidth,
          al: [document.getElementById('nav-btn-panorama').getAttribute('aria-label'), document.getElementById('nav-btn-toc').getAttribute('aria-label')], txt: document.getElementById('shell-actions').innerText.trim(), svg: document.querySelectorAll('#shell-actions svg').length };
      });
      for (const k of ['g', 't']) {
        const b = info[k];
        if (b.w < 30 || b.w > 40 || b.h < 30 || b.h > 40) throw new Error(`图标 ${k} 尺寸 ${b.w}×${b.h}`);
        if (b.l < 0 || b.r > info.vw || b.t < 0 || b.b > 100) throw new Error(`图标 ${k} 不在屏内顶栏：${JSON.stringify(b)}`);
      }
      if (info.t.l < info.g.r) throw new Error('目录应在全景右边');
      if (info.al.join() !== '全景,目录') throw new Error(`图标名字：${info.al}`);
      if (info.txt || info.svg !== 2) throw new Error(`图标应是纯 SVG（svg ${info.svg}，文字「${info.txt}」）`);
      if (info.title.w > 0 && info.title.r > info.g.l - 4) throw new Error(`标题（右 ${info.title.r}）压到了图标（左 ${info.g.l}）`);
      if (info.ov > 0) throw new Error(`横向溢出 ${info.ov}px`);

      step('点全景：去 /?ch=N&view=map');
      const n = Math.max(1, T.ch);
      await page.locator('#nav-btn-panorama').click();
      await h.waitFor(() => where(page) === `/?ch=${n}&view=map`, `点全景后是 ${where(page)}`, 8000);

      step('点目录：抽屉升起，点 12 章跳 /?ch=12');
      await go(`/chapter.html?ch=${T.ch}&qa=1`);
      await h.waitFor(() => page.evaluate(() => !!document.getElementById('nav-btn-toc')), '没有目录图标', 8000);
      await page.locator('#nav-btn-toc').click();
      await h.waitFor(() => page.evaluate(() => !!document.querySelector('.nav-drawer-cell')), '抽屉没打开', 8000);
      await page.waitForTimeout(350);
      await page.locator('.nav-drawer-cell', { hasText: /^12$/ }).first().click();
      await h.waitFor(() => where(page) === '/?ch=12', `点 12 后是 ${where(page)}`, 8000);

      step('embed=1：两个图标不出现');
      await go(`/chapter.html?ch=${T.ch}&embed=1&qa=1`);
      await gameUp(c, 'embed');
      await page.waitForTimeout(400);
      const emb = await page.evaluate(() => ({ g: !!document.getElementById('nav-btn-panorama'), t: !!document.getElementById('nav-btn-toc'), box: getComputedStyle(document.getElementById('shell-actions')).display }));
      if (emb.g || emb.t) throw new Error(`embed=1 仍有图标：全景 ${emb.g}，目录 ${emb.t}`);

      step('CHAPTERS 自检：只留指定的章，不设就是全部');
      const keep = process.env.CHAPTERS;
      try {
        delete process.env.CHAPTERS;
        const all = registry().map((e) => e.id);
        if (all.length < 2 || !all.includes(13) || !all.includes(0)) throw new Error(`不设 CHAPTERS 应遍历登记表全部章，实际 [${all}]`);
        process.env.CHAPTERS = '13';
        const one = registry().map((e) => e.id);
        if (one.join() !== '13') throw new Error(`CHAPTERS=13 应只剩第 13 章，实际 [${one}]`);
        process.env.CHAPTERS = '0,13';
        if (registry().map((e) => e.id).join() !== '0,13') throw new Error('CHAPTERS=0,13 应剩两章');
        process.env.CHAPTERS = '77';
        if (registry().length !== 0) throw new Error('CHAPTERS=77 应一章都不剩');
      } finally { if (keep === undefined) delete process.env.CHAPTERS; else process.env.CHAPTERS = keep; }
    },
  },
];
