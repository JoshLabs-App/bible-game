// NAV-1 B2 剧本 nav-switch：章节页「全景 / 目录」两个图标与换章抽屉（390×844）。
//  · nav-switch-ch33：/ch33.html 六幕页（图标、无 Emoji、不溢出、抽屉开合、跳转地址、前后章禁用、embed=1、向下划关、历史栈 +1）
//  · nav-switch-stage：/?ch=33 主沙盘舞台同样的图标与抽屉；全书目录面板在手机宽度下标题不挤成竖条（首页与舞台各一次）
//  · nav-switch-standalone：dist-ch33（独立站构建）起静态服务，换章与全景的目标地址都是 https://game.askbible.me 开头，选 33 留在本页
// dist-ch33 不存在时 standalone 一条会明确报「请先 npm run build:ch33」。
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const EMOJI = /\p{Extended_Pictographic}/u;
const visible = (page, sel) => page.locator(sel).first().isVisible();

async function checkTopBar(c, headerSel, label) {
  const { page, h, step } = c;
  step(`${label}：两个图标在、有名字、36px 左右、无 Emoji`);
  for (const [id, name] of [['nav-btn-panorama', '全景'], ['nav-btn-toc', '目录']]) {
    await h.waitFor(() => visible(page, `#${id}`), `${label}：没有 #${id}`, 10000);
    const info = await page.evaluate((i) => { const e = document.getElementById(i); const r = e.getBoundingClientRect(); return { al: e.getAttribute('aria-label'), w: r.width, hh: r.height, svg: !!e.querySelector('svg'), txt: e.textContent.trim() }; }, id);
    if (info.al !== name) throw new Error(`${label}：#${id} 的 aria-label 是「${info.al}」，应为「${name}」`);
    if (!info.svg || info.txt) throw new Error(`${label}：#${id} 应是纯 SVG 图标，不要文字`);
    if (info.w < 30 || info.w > 40 || info.hh < 30 || info.hh > 40) throw new Error(`${label}：#${id} 尺寸不对 ${info.w}×${info.hh}`);
  }
  const text = await page.evaluate((s) => document.querySelector(s)?.innerText || '', headerSel);
  if (EMOJI.test(text)) throw new Error(`${label}：顶栏里有 Emoji：${text}`);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (ov > 0) throw new Error(`${label}：横向溢出 ${ov}px`);
}

async function openDrawer(c, label) {
  const { page, h, step } = c;
  step(`${label}：点目录，抽屉升起`);
  await page.locator('#nav-btn-toc').click();
  await h.waitFor(() => page.evaluate(() => { const s = document.querySelector('.nav-drawer'); if (!s) return false; const r = s.getBoundingClientRect(); return r.top < innerHeight - 200; }), `${label}：抽屉没升起来`, 8000);
  await page.waitForTimeout(350);
}
const drawerOpen = (page) => page.evaluate(() => !!document.querySelector('.nav-drawer'));

async function drawerBasics(c, label, chapter) {
  const { page, step } = c;
  step(`${label}：当前章高亮、五列、触控区 ≥44px、背景锁定`);
  const d = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.nav-drawer-cell')];
    const cur = document.querySelector('.nav-drawer-cell.is-current');
    const cols = getComputedStyle(document.querySelector('.nav-drawer-grid')).gridTemplateColumns.split(' ').length;
    const sh = document.querySelector('.nav-drawer').getBoundingClientRect();
    return { n: cells.length, cur: cur?.textContent, cols, minH: Math.min(...cells.map((x) => x.getBoundingClientRect().height)),
      pn: [...document.querySelectorAll('.nav-drawer-pill')].map((x) => x.getBoundingClientRect().height), lock: document.documentElement.style.overflow,
      role: document.querySelector('.nav-drawer').getAttribute('role'), bottom: sh.bottom, vh: innerHeight, title: document.querySelector('.nav-drawer-head b')?.textContent, info: document.querySelector('.nav-drawer-cur')?.textContent };
  });
  if (d.n !== 50) throw new Error(`${label}：方格应有 50 个，实际 ${d.n}`);
  if (d.cur !== String(chapter)) throw new Error(`${label}：高亮的不是第 ${chapter} 章：${d.cur}`);
  if (d.cols !== 5) throw new Error(`${label}：应五列，实际 ${d.cols}`);
  if (d.minH < 44 || d.pn.some((x) => x < 44)) throw new Error(`${label}：触控区小于 44px（方格 ${d.minH}，按钮 ${d.pn}）`);
  if (d.lock !== 'hidden') throw new Error(`${label}：抽屉打开时背景没锁定`);
  if (d.role !== 'dialog') throw new Error(`${label}：抽屉缺 role=dialog`);
  if (d.bottom > d.vh + 1) throw new Error(`${label}：抽屉超出屏幕底部`);
  if (d.title !== '切换章节') throw new Error(`${label}：标题不是「切换章节」`);
  if (!d.info.startsWith(`第 ${chapter} 章 · `)) throw new Error(`${label}：当前章名行不对：${d.info}`);
}

async function closeWays(c, label) {
  const { page, h, step } = c;
  step(`${label}：点外面关`);
  await page.mouse.click(195, 40);
  await h.waitFor(async () => !(await drawerOpen(page)), `${label}：点外面没关`, 4000);
  if ((await page.evaluate(() => document.documentElement.style.overflow)) === 'hidden') throw new Error(`${label}：关了以后背景还锁着`);
  step(`${label}：Esc 关`);
  await openDrawer(c, label);
  await page.keyboard.press('Escape');
  await h.waitFor(async () => !(await drawerOpen(page)), `${label}：Esc 没关`, 4000);
  step(`${label}：向下划关`);
  await openDrawer(c, label);
  const g = await page.locator('.nav-drawer-grab').boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + 6);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2, g.y + 60, { steps: 4 });
  await page.mouse.move(g.x + g.width / 2, g.y + 160, { steps: 6 });
  await page.mouse.up();
  await h.waitFor(async () => !(await drawerOpen(page)), `${label}：向下划没关`, 4000);
}

async function jumpTo(c, label, chapter, expected) {
  const { page, step } = c;
  await openDrawer(c, label);
  step(`${label}：点第 ${chapter} 章 → ${expected}`);
  const before = await page.evaluate(() => history.length);
  await page.locator(`.nav-drawer-cell:text-is("${chapter}")`).click();
  await page.waitForURL((u) => u.pathname + u.search === expected, { timeout: 8000, waitUntil: 'commit' })
    .catch(() => { throw new Error(`${label}：点第 ${chapter} 章没跳到 ${expected}，现在是 ${page.url()}`); });
  await page.waitForLoadState('commit');
  const after = await page.evaluate(() => history.length).catch(() => before + 1);
  if (after !== before + 1) throw new Error(`${label}：历史栈应 +1（${before}→${after}），安卓返回键才回得到上一章`);
}

async function boundaries(c, label) {
  const { page, step } = c;
  step(`${label}：1 章禁用上一章、50 章禁用下一章（按钮禁用而不是消失）`);
  const url = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).find((n) => /navDrawer/.test(n)));
  if (!url) throw new Error(`${label}：没找到抽屉模块（应第一次点目录才加载）`);
  const res = await page.evaluate(async (u) => {
    const m = await import(u);
    m.closeChapterDrawer();
    const out = {};
    for (const ch of [1, 50]) {
      m.openChapterDrawer({ chapter: ch, site: { site: 'full' } });
      await new Promise((r) => setTimeout(r, 50));
      const [p, n] = [...document.querySelectorAll('.nav-drawer-pill')];
      out[ch] = { p: p.disabled, n: n.disabled, cur: document.querySelector('.is-current')?.textContent };
      m.closeChapterDrawer();
    }
    return out;
  }, url);
  if (!(res[1].p && !res[1].n && res[1].cur === '1')) throw new Error(`${label}：1 章的前后章按钮不对 ${JSON.stringify(res[1])}`);
  if (!(!res[50].p && res[50].n && res[50].cur === '50')) throw new Error(`${label}：50 章的前后章按钮不对 ${JSON.stringify(res[50])}`);
}

export default [
  {
    id: 'nav-switch-ch33',
    name: '/ch33.html 六幕页：全景与目录图标、抽屉开合、跳转地址、前后章边界、embed=1、历史栈 +1',
    async run(c) {
      const { page, h, go, step } = c;
      const bad = [];
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) bad.push(m.text()); });
      await go('/ch33.html');
      await checkTopBar(c, '.ch33-hud-top', '六幕页');
      step('经文按钮还在，角标是 x/6');
      const badge = await page.evaluate(() => document.getElementById('val-discovery-count')?.textContent);
      if (!/^\d\/6$/.test(badge || '')) throw new Error(`经文角标不对：${badge}`);
      await openDrawer(c, '六幕页');
      await drawerBasics(c, '六幕页', 33);
      await boundaries(c, '六幕页');
      await closeWays(c, '六幕页');
      await openDrawer(c, '六幕页');
      step('点 33：不跳、抽屉关');
      const u0 = page.url();
      await page.locator('.nav-drawer-cell:text-is("33")').click();
      await h.waitFor(async () => !(await drawerOpen(page)), '点 33 抽屉没关', 4000);
      if (page.url() !== u0) throw new Error('点 33 不该跳转');
      await jumpTo(c, '六幕页', 13, '/ch13');
      await go('/ch33.html');
      await jumpTo(c, '六幕页', 34, '/?ch=34');
      await go('/ch33.html');
      step('全景图标 → /?ch=33&view=map');
      await page.locator('#nav-btn-panorama').click();
      await page.waitForURL((u) => u.pathname + u.search === '/?ch=33&view=map', { timeout: 8000, waitUntil: 'commit' }).catch(() => { throw new Error(`全景没跳对：${page.url()}`); });
      step('embed=1：两个图标都不出现');
      await go('/ch33.html?embed=1');
      await page.waitForTimeout(800);
      if ((await page.locator('#nav-btn-panorama, #nav-btn-toc').count()) !== 0) throw new Error('embed=1 时不该出现图标');
      if (bad.length) throw new Error(`控制台报错：${bad[0]}`);
    },
  },
  {
    id: 'nav-switch-stage',
    name: '/?ch=33 舞台：同样的图标与抽屉；全书目录面板在手机宽度下标题不挤成竖条',
    async run(c) {
      const { page, h, go, step } = c;
      await go('/?ch=33');
      await h.waitFor(() => page.evaluate(() => !!document.getElementById('ch33-top-bar')), '舞台没起来', 15000);
      await page.waitForTimeout(1200);
      await checkTopBar(c, '#ch33-top-bar', '舞台');
      if (await page.locator('#ch33-btn-chapters').count()) throw new Error('舞台里还留着旧的「目录」文字钮');
      await openDrawer(c, '舞台');
      await drawerBasics(c, '舞台', 33);
      await closeWays(c, '舞台');
      await jumpTo(c, '舞台', 34, '/?ch=34');
      for (const q of ['/?ch=33', '/']) {
        await go(q);
        await page.waitForTimeout(1200);
        step(`${q}：全书目录面板标题不挤成竖条`);
        await page.evaluate(() => document.getElementById('btn-open-chapters')?.click());
        await h.waitFor(() => page.evaluate(() => { const e = document.getElementById('chapters-modal'); return e && !e.classList.contains('hidden'); }), `${q}：全书目录没打开`, 5000);
        const m = await page.evaluate(() => {
          const t = document.querySelector('.compendium-top h2').getBoundingClientRect();
          const top = document.querySelector('.compendium-top').getBoundingClientRect();
          const btn = [...document.querySelectorAll('.chapters-top-btns button')].map((b) => b.getBoundingClientRect().width);
          return { w: t.width, hh: t.height, topH: top.height, dir: getComputedStyle(document.querySelector('.compendium-top')).flexDirection, btn, vw: innerWidth };
        });
        if (m.w < 220) throw new Error(`${q}：标题宽只有 ${m.w}px，被挤成竖条了`);
        if (m.hh > 70) throw new Error(`${q}：标题高 ${m.hh}px，字一个个往下排了`);
        if (m.btn.some((w) => w > m.vw)) throw new Error(`${q}：按钮比屏幕还宽`);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (ov > 0) throw new Error(`${q}：横向溢出 ${ov}px`);
        if (process.env.NAV_SHOTS && q === '/?ch=33') await page.screenshot({ path: `${process.env.NAV_SHOTS}/b2-toc-modal.png` });
      }
    },
  },
  {
    id: 'nav-switch-standalone',
    name: '独立站构建（dist-ch33）：换章与全景的目标都是 https://game.askbible.me，选 33 留在本页',
    async run(c) {
      const { page, h, step } = c;
      const dist = resolve(import.meta.dirname, '../../../dist-ch33');
      if (!existsSync(join(dist, 'index.html'))) throw new Error('没有 dist-ch33，请先 npm run build:ch33');
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
      const srv = createServer((req, res) => {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let f = join(dist, p === '/' ? 'index.html' : p);
        if (!f.startsWith(dist) || !existsSync(f) || statSync(f).isDirectory()) f = join(dist, 'index.html');
        res.writeHead(200, { 'content-type': mime[extname(f)] || 'application/octet-stream' });
        res.end(readFileSync(f));
      });
      await new Promise((r) => srv.listen(0, '127.0.0.1', r));
      const origin = `http://127.0.0.1:${srv.address().port}`;
      const hits = [];
      await page.route('https://game.askbible.me/**', (route) => { hits.push(route.request().url()); route.fulfill({ status: 200, contentType: 'text/html', body: '<title>full</title>' }); });
      try {
        await page.goto(origin + '/', { waitUntil: 'load' });
        await checkTopBar(c, '.ch33-hud-top', '独立站');
        for (const [ch, want] of [[34, 'https://game.askbible.me/?ch=34'], [13, 'https://game.askbible.me/ch13']]) {
          await page.goto(origin + '/', { waitUntil: 'load' });
          await openDrawer(c, '独立站');
          step(`独立站：点第 ${ch} 章 → ${want}`);
          await page.locator(`.nav-drawer-cell:text-is("${ch}")`).click();
          await h.waitFor(() => hits.includes(want), `独立站：点第 ${ch} 章没有去 ${want}（请求：${hits.join(' , ') || '无'}）`, 8000);
        }
        await page.goto(origin + '/', { waitUntil: 'load' });
        step('独立站：全景 → 完整站 /?ch=33&view=map');
        await page.locator('#nav-btn-panorama').click();
        const pano = 'https://game.askbible.me/?ch=33&view=map';
        await h.waitFor(() => hits.includes(pano), `独立站：全景没去 ${pano}（请求：${hits.join(' , ') || '无'}）`, 8000);
        await page.goto(origin + '/', { waitUntil: 'load' });
        await openDrawer(c, '独立站');
        step('独立站：点 33 留在本页');
        const n0 = hits.length;
        await page.locator('.nav-drawer-cell:text-is("33")').click();
        await page.waitForTimeout(600);
        if (hits.length !== n0 || !page.url().startsWith(origin)) throw new Error('独立站点 33 不该离开本页');
      } finally {
        srv.close();
      }
    },
  },
];
