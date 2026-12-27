#!/usr/bin/env node
/**
 * 物种联合画廊截图（SHELL-3a，只在开发服用；不进 npm run audit / check）：
 * 打开开发假章（第 0 章）的「物种画廊」幕，拖着领头人走 北 → 东 → 南 → 西，每个物种各取「站立 + 四个方向」共 5 张，
 * 拼成联系表（每页 16 个物种，两栏）放进输出目录，JOSHUA 直接点开看。
 * 用法：npm run dev（另开终端，默认 5188）→ node scripts/shell-species-sheet.mjs [--base http://127.0.0.1:5188] [--out ~/Desktop/APP/TEMP/shell3a]
 * 取帧：只认「真的在往这个方向走」的那一刻（motion() 的屏幕速度方向与该段方向夹角小、moving = true），免得拿转弯时的帧充数；
 * 某物种某方向一直取不到，联系表上该格留空并在终端报出。用游戏钩子 advance() 推进游戏时间，不靠真实时间。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'http://127.0.0.1:5188');
const out = arg('--out', join(homedir(), 'Desktop/APP/TEMP/shell3a')).replace(/^~/, homedir());
mkdirSync(out, { recursive: true });

const lib = await import(pathToFileURL(join(homedir(), 'bin/flow-test-lib.mjs')).href);
const browser = await lib.launch();
const { page } = await lib.openPage(browser, { viewport: { width: 1297, height: 928 } });
const G = '(window.__game)';
const q = (expr) => page.evaluate(`(() => { const g = ${G}; return ${expr}; })()`);
try {
  const r = await fetch(`${base}/shell-dev.html`).catch(() => null);
  if (!r || !r.ok) throw new Error(`连不上开发服 ${base}（先 npm run dev）`);
  await page.goto(`${base}/shell-dev.html?ch=0&act=3&qa=1`);
  await page.waitForFunction(() => !!window.__game && window.__game.validate().join() !== 'validate 还没载入', null, { timeout: 20000 });
  // 精灵图集陆续取回来（不画就没有图）：推进时间并等 pending = 0
  for (let i = 0; i < 60; i++) {
    await q('(g.advance(0.2), g.renderNow())');
    const pend = await q('(g.drawn() || {}).pending ?? 99');
    if (pend === 0 && i > 8) break;
    await page.waitForTimeout(150);
  }
  await q('(g.advance(2.2), g.renderNow())'); // 开场镜头缓动

  const shots = [];
  const picks = new Map(); // id -> { stand, N, E, S, W } = { shot, sx, sy, body }
  const species = new Map(); // id -> species
  const snap = async (tag) => {
    await q('g.renderNow()');
    const png = await page.screenshot({ type: 'png' });
    shots.push(png.toString('base64'));
    const mo = await q('g.motion()');
    return { idx: shots.length - 1, mo };
  };
  const take = (tag, idx, mo, ok) => {
    for (const m of mo) {
      species.set(m.id, m.species);
      const rec = picks.get(m.id) ?? {};
      if (!rec[tag] && ok(m)) rec[tag] = { shot: idx, sx: m.sx, sy: m.sy, body: m.body };
      picks.set(m.id, rec);
    }
  };
  // 站立：开场不动
  { const s = await snap('stand'); take('stand', s.idx, s.mo, () => true); }

  // 拖领头人：按在他身上，依次拖向四个路标，每一段停到所有物种都取到帧或时间到
  const w0 = await q("g.target('mover:walker')");
  await page.mouse.move(w0.x, w0.y); await page.mouse.down();
  const legs = [['N', 'site:n', [0, -1]], ['E', 'site:e', [1, 0]], ['S', 'site:s', [0, 1]], ['W', 'site:w', [-1, 0]]];
  for (const [tag, ref, dir] of legs) {
    const t = await q(`g.target(${JSON.stringify(ref)})`);
    await page.mouse.move(t.x, t.y, { steps: 6 });
    for (let k = 0; k < 40; k++) {
      await q('g.advance(0.25)');
      const t2 = await q(`g.target(${JSON.stringify(ref)})`);
      await page.mouse.move(t2.x, t2.y);
      if (k < 4) continue; // 先走一会儿，让后面的跟上
      const s = await snap(tag);
      take(tag, s.idx, s.mo, (m) => {
        const sp = Math.hypot(m.screenV[0], m.screenV[1]);
        return m.moving && sp > 15 && (m.screenV[0] * dir[0] + m.screenV[1] * dir[1]) / sp > 0.93;
      });
      if ([...picks.values()].every((p) => p[tag])) break;
    }
  }
  await page.mouse.up();

  const ids = [...picks.keys()];
  // 站姿用 patriarch 排第一，其余按登记顺序
  const missing = [];
  for (const id of ids) for (const tag of ['stand', 'N', 'E', 'S', 'W']) if (!picks.get(id)[tag]) missing.push(`${species.get(id)}:${tag}`);
  if (missing.length) console.log(`没取到的格（留空）：${missing.join('、')}`);

  // 拼图：在浏览器里用画布拼（不依赖图像库）
  const comp = (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  const cp = await comp;
  await cp.setContent('<canvas id="c"></canvas>');
  const CELL = 168, LABEL = 150, PER_COL = 8, PER_PAGE = 16;
  const pages = [];
  for (let p0 = 0; p0 < ids.length; p0 += PER_PAGE) {
    const chunk = ids.slice(p0, p0 + PER_PAGE).map((id) => ({ id, sp: species.get(id), pick: picks.get(id) }));
    const b64 = await cp.evaluate(async ({ chunk, shots, CELL, LABEL, PER_COL }) => {
      const imgs = await Promise.all(shots.map((s) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = 'data:image/png;base64,' + s; })));
      const cols = Math.ceil(chunk.length / PER_COL), blockW = LABEL + 5 * CELL;
      const c = document.getElementById('c');
      c.width = cols * blockW; c.height = 34 + Math.min(PER_COL, chunk.length) * CELL;
      const g = c.getContext('2d');
      g.fillStyle = '#1d2a22'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#e8e0c8'; g.font = '16px sans-serif'; g.textBaseline = 'middle';
      chunk.forEach((e, i) => {
        const col = Math.floor(i / PER_COL), row = i % PER_COL, x0 = col * blockW, y0 = 34 + row * CELL;
        if (row === 0) { g.fillStyle = '#c9b46a'; g.fillText('物种', x0 + 10, 17); ['站立', '向北', '向东', '向南', '向西'].forEach((t, k) => g.fillText(t, x0 + LABEL + k * CELL + CELL / 2 - 16, 17)); }
        g.fillStyle = '#e8e0c8'; g.font = '15px sans-serif'; g.fillText(e.sp, x0 + 10, y0 + CELL / 2);
        ['stand', 'N', 'E', 'S', 'W'].forEach((tag, k) => {
          const x = x0 + LABEL + k * CELL;
          g.fillStyle = '#34493b'; g.fillRect(x + 2, y0 + 2, CELL - 4, CELL - 4);
          const pk = e.pick[tag];
          if (!pk) return;
          const half = Math.max(0.46 * pk.body, 30), top = 1.02 * pk.body, bot = 0.12 * pk.body;
          const sw = half * 2, sh = top + bot, s = Math.min((CELL - 10) / sw, (CELL - 10) / sh);
          g.save(); g.beginPath(); g.rect(x + 2, y0 + 2, CELL - 4, CELL - 4); g.clip();
          g.drawImage(imgs[pk.shot], pk.sx - half, pk.sy - top, sw, sh, x + (CELL - sw * s) / 2, y0 + (CELL - sh * s) / 2, sw * s, sh * s);
          g.restore();
        });
        g.font = '16px sans-serif';
      });
      return c.toDataURL('image/png').split(',')[1];
    }, { chunk, shots, CELL, LABEL, PER_COL });
    const file = join(out, `species-sheet-${pages.length + 1}.png`);
    writeFileSync(file, Buffer.from(b64, 'base64'));
    pages.push(file);
  }
  console.log(`联系表（${ids.length} 个物种，每页 16 个）：\n  ${pages.join('\n  ')}`);
} finally {
  await browser.close();
}
