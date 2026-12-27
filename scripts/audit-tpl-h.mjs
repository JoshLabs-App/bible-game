#!/usr/bin/env node
/**
 * 模板 H「命名与家谱」自检（纯逻辑，不开浏览器；并入 npm run audit）：
 *  ① 配置检查：开发假章 98 的六幕（lines / tiles / chain / rename / call / name）全部合法；一组故意写坏的配置各自报出清楚的中文错误；init 遇到坏配置抛错；
 *  ② 自动通关机器人（60 / 30 / 20 帧；place 一遍松手落定、一遍拖到才算）：做完、经文按次序且只在手做完之后出现、validate 全程为空、画一帧不抛错（令牌都存在）、最短用时不低于下限、不同帧率用时相差不大；
 *  ③ 什么都不做：200 秒也做不完、一节经文也不出；
 *  ④ 松手 / 取消：按住一半松手，线 / 字 / 名牌停在原处不再长（ring 圈退回）；取消后没有按住状态、没有指针记录；
 *  ⑤ 做不到：线到头还按着、新名牌拖到不对的格 —— 静 1 秒、出经文原句（首次出现 / 已出现发 replay），拍数不退、不重来、不开另一个结局；
 *  ⑥ 乱点（每幕 3 个种子 × 3000 次动作）：validate 一直为空、最短用时之前做不完、手指抬起后无残留；
 *  ⑦ 点击区：四种屏幕尺寸里，每一拍的每个热点都不小于 44px、都在画布内；
 *  ⑧ 名册留存：写入 → 读回一致；改名后读到新名并留旧名；坏数据 / 旧版本 / 存不进都不抛错；幕做完后（commit）名字真的写进去，下一幕 init 读得回；
 *  ⑨ 源码扫描（模板 H 的全部文件）：没有人形 / 使者 / 翅膀 / 声音 / 直接画人，没有字面色值；用到的令牌都在 tokens.css 里；
 *  ⑪ 章数据 autoplay 用浏览器同一套执行法（等 1.8 秒、目标最多等 4 秒、等不到报错）：从头玩、从中间接着玩（前几拍的热点要保留）都做完；目标不存在必须报错；
 *  ⑩ 故意破坏自检（--mutate 默认开）：把上面各项分别在内存里破坏一遍，每一项都必须让检查变红；不改磁盘文件，所以不需要「恢复」。
 * 用法：node scripts/audit-tpl-h.mjs            跑 ①–⑩
 *       node scripts/audit-tpl-h.mjs --no-mutate  只跑 ①–⑨
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const blank = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : blank()), apply: () => blank() });
const root = resolve(import.meta.dirname, '..');
const T = (p) => join(root, 'src/game/templates', p);
const fileText = (abs, ov) => ov?.[abs] ?? readFileSync(abs, 'utf8');
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')).catch((e) => { throw new Error('载入打包结果失败：' + String(e.message).slice(0, 300)); });

async function bundle(ov) {
  const entry = `
    export { templateH, checkHConfig, minSecOf } from ${JSON.stringify(T('h.ts'))};
    export { commitRoster, readRoster, parseRoster, ROSTER_KEY } from ${JSON.stringify(T('h/roster.ts'))};
    export { ShellCamera } from ${JSON.stringify(join(root, 'src/engine/shell/camera.ts'))};
    export { default as dev } from ${JSON.stringify(join(root, 'src/data/chapters/dev/gen98.ts'))};`;
  const plugin = { name: 'ov', setup(b) { b.onLoad({ filter: /\.ts$/ }, (a) => (ov?.[a.path] !== undefined ? { contents: ov[a.path], loader: 'ts' } : undefined)); } };
  const r = await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, plugins: [plugin], logLevel: 'silent' });
  return load(r.outputFiles[0].text);
}

const tokenNames = new Set([...readFileSync(join(root, 'src/styles/tokens.css'), 'utf8').matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const memStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), m }; };

function makeCtx(M, def, act, size = [390, 844]) {
  const cam = new M.ShellCamera({ x0: -3000, y0: -3000, x1: 3000, y1: 3000 });
  cam.setViewport(size[0], size[1]);
  cam.snapTo({ x: 0, y: 0, zoom: act.camera.zoom });
  const verses = [], events = [];
  let seed = 12345;
  const ctx = {
    def, act, camera: cam, time: 0, actTime: 0, groupTime: 0, verses, events,
    site: (at) => {
      const id = typeof at === 'string' ? at : at.site;
      const s = def.sites.find((x) => x.id === id);
      return { x: (s?.dx ?? 0) + (at.dx ?? 0), y: (s?.dy ?? 0) + (at.dy ?? 0) };
    },
    mover: (id) => { const m = act.movers.find((q) => q.id === id); if (!m) throw new Error(`本幕没有声明会动的东西 ${id}`); const p = ctx.site(m.at); return { x: p.x, y: p.y }; },
    herd: () => { throw new Error('模板 H 不取牧群'); },
    reveal(v) {
      if (!act.verses.includes(v)) throw new Error(`经文 ${v} 不属于本幕`);
      if (verses.includes(v)) return;
      if (verses.length && v < verses[verses.length - 1]) throw new Error(`经文 ${v} 出现次序不对`);
      verses.push(v);
    },
    rand: () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; },
    emit(e) { events.push(e); }, vibrate() {}, lockTry() {},
  };
  return ctx;
}
const step = (tpl, s, ctx, dt) => { ctx.time += dt; ctx.actTime += dt; ctx.groupTime += dt; tpl.update(s, dt, ctx); };
const ptr = (tpl, s, ctx, kind, x, y, id = 1) => tpl.pointer(s, { kind, id, sx: x, sy: y, wx: 0, wy: 0 }, ctx);
const center = (h) => [h.x + h.w / 2, h.y + h.h / 2];
const drawOnce = (M, s, ctx, fails, label) => {
  const layer = { ctx: blank(), cam: ctx.camera, time: ctx.time, token: (nm) => (tokenNames.has(nm) ? 'x' : (() => { throw new Error('用了不存在的令牌 ' + nm); })()) };
  try { M.templateH.draw(s, layer, ctx); return true; } catch (e) { fails.push(`${label}：画一帧时抛错：${String(e.message).slice(0, 120)}`); return false; }
};
const hActs = (def) => def.acts.filter((a) => a.template === 'H');
/** 下限：各拍的最短按住 / 拖放秒数（点一下算 5% 的挪动，所以按 0.94 取）+ 停顿。 */
const floorSec = (M, a) => M.minSecOf(a.config) * 0.94;


/**
 * 和浏览器里 shell-play.mjs 的 doGestures 同一套做法执行章数据的 autoplay（时间按游戏时间走，每毫秒折成帧）：
 * 先等幕钟到 1.8 秒；目标最多等 4 秒，等不到就报错（不偷用起点）；tap = 按 70ms 抬 90ms；hold = 按住 sec 秒再抬；
 * drag = 按在起点、分 14 步（每步 14ms）经 via 到终点，drop 就抬，不 drop 就一直按着、每 120ms 往终点补一次直到本幕做完。
 * 本幕做完（done）就停。出错返回错误文字，没错返回 null。
 */
function execAuto(M, def, act, ctx, s, gestures, dt = 1 / 60) {
  const tpl = M.templateH;
  const sleep = (ms) => { for (let t = 0; t < ms / 1000 - 1e-9; t += dt) step(tpl, s, ctx, dt); };
  const target = (ref) => {
    const k = ref.indexOf(':'), kind = ref.slice(0, k), id = ref.slice(k + 1);
    if (kind === 'hotspot') { const h = tpl.hotspots(s, ctx).find((q) => q.id === id); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; }
    if (kind === 'site') { const p = ctx.site(id); return ctx.camera.toScreen(p.x, p.y); }
    if (kind === 'mover') { const m = ctx.mover(id); return ctx.camera.toScreen(m.x, m.y); }
    return null;
  };
  const wait = (ref, timeout = 4000) => { for (let t = 0; ; t += 80) { const p = target(ref); if (p) return p; if (t > timeout) throw new Error(`手势目标 ${ref} 一直没出现（卡死？）`); sleep(80); } };
  const ended = () => tpl.done(s);
  try {
    while (ctx.actTime < 1.8) sleep(250);
    for (const g of gestures) {
      if (ended()) return null;
      if (g.kind === 'wait') { sleep(g.sec * 1000); continue; }
      if (g.kind === 'tap') { const p = wait(g.at); ptr(tpl, s, ctx, 'down', p.x, p.y); sleep(70); ptr(tpl, s, ctx, 'up', p.x, p.y); sleep(90); continue; }
      if (g.kind === 'hold') { const p = wait(g.at); ptr(tpl, s, ctx, 'down', p.x, p.y); sleep(g.sec * 1000); ptr(tpl, s, ctx, 'up', p.x, p.y); continue; }
      if (g.kind === 'drag') {
        const a = wait(g.from);
        ptr(tpl, s, ctx, 'down', a.x, a.y);
        let cur = a;
        for (const ref of [...(g.via ?? []), g.to]) {
          const b = wait(ref);
          for (let i = 1; i <= 14; i++) { ptr(tpl, s, ctx, 'move', cur.x + ((b.x - cur.x) * i) / 14, cur.y + ((b.y - cur.y) * i) / 14); sleep(14); }
          cur = b;
          if (ref !== g.to) sleep((g.dwellSec ?? 1.5) * 1000);
        }
        if (g.drop) { ptr(tpl, s, ctx, 'up', cur.x, cur.y); continue; }
        for (let n = 0; !ended() && n < 100; n++) { const b = wait(g.to); ptr(tpl, s, ctx, 'move', b.x, b.y); sleep(120); }
        ptr(tpl, s, ctx, 'up', cur.x, cur.y);
      }
    }
    for (let n = 0; n < 100 && !ended(); n++) sleep(80); // 手势做完后，本幕应在 8 秒内完成
    return ended() ? null : '手势都做完了，本幕却没有完成（卡死？）';
  } catch (e) { return String(e.message); }
}

/** 机器人：按当前热点操作。dragMode：place 拍是「拖到才算」（true）还是「到目标格上松手落定」（false）。 */
function runBot(M, def, act, dt, label, fails, dragMode = false, size) {
  const tpl = M.templateH, ctx = makeCtx(M, def, act, size);
  const s = tpl.init(ctx, act.config);
  const sizes = new Set();
  let down = false, downCur = -1, seenVerses = 0;
  for (let n = 0; ctx.actTime < 200; n++) {
    const hs = tpl.hotspots(s, ctx);
    const b = act.config.beats[s.cur];
    for (const h of hs) { const k = `${s.cur}:${h.id}`; if (!sizes.has(k)) { sizes.add(k); if (h.w < 44 || h.h < 44) fails.push(`${label}：热点 ${h.id} 只有 ${h.w}x${h.h}，小于 44px`); } }
    if (down && s.cur > downCur) { ptr(tpl, s, ctx, 'up', 5, 5); down = false; }
    if (!down && b && hs.length) {
      const h = hs.find((x) => x.id === b.id);
      if (h && b.kind === 'hold') { const [x, y] = center(h); ptr(tpl, s, ctx, 'down', x, y); down = true; downCur = s.cur; }
      else if (h && b.kind === 'tap') { const [x, y] = center(h); ptr(tpl, s, ctx, 'down', x, y); step(tpl, s, ctx, dt); ptr(tpl, s, ctx, 'up', x, y); }
      else if (h && b.kind === 'place') {
        const to = hs.find((x) => x.id === `${b.id}-to`), [x, y] = center(h), [tx, ty] = center(to);
        ptr(tpl, s, ctx, 'down', x, y);
        for (let i = 1; i <= 6; i++) { ptr(tpl, s, ctx, 'move', x + ((tx - x) * i) / 6, y + ((ty - y) * i) / 6); step(tpl, s, ctx, dt); }
        if (dragMode) { down = true; downCur = s.cur; } else ptr(tpl, s, ctx, 'up', tx, ty);
      }
    }
    // 事前：本拍没做完之前，本拍的经文不得出现
    const before = s.cur;
    step(tpl, s, ctx, dt);
    if (n % 7 === 0 && !drawOnce(M, s, ctx, fails, label)) return { t: ctx.actTime, ok: false };
    const bad = tpl.validate(s, ctx);
    if (bad.length) { fails.push(`${label}：validate 不为空：${bad[0]}`); return { t: ctx.actTime, ok: false }; }
    if (s.cur > before && s.cur > 0) { const q = act.config.beats[s.cur - 1]; if (q.verses?.some((v) => !ctx.verses.includes(v))) fails.push(`${label}：第 ${s.cur} 拍做完，经文没有出现`); }
    seenVerses = ctx.verses.length;
    if (tpl.done(s)) {
      if (down) { ptr(tpl, s, ctx, 'up', 5, 5); down = false; }
      if (ctx.actTime < floorSec(M, act) - 0.05) fails.push(`${label}：只用了 ${ctx.actTime.toFixed(2)} 秒就做完，下限 ${floorSec(M, act).toFixed(2)} 秒`);
      if (ctx.actTime < act.check.minSec - 0.05) fails.push(`${label}：只用了 ${ctx.actTime.toFixed(2)} 秒就做完，章数据 check.minSec=${act.check.minSec}`);
      if (ctx.verses.join() !== act.verses.join()) fails.push(`${label}：经文 ${ctx.verses.join()} ≠ 本幕 ${act.verses.join()}`);
      return { t: ctx.actTime, ok: true };
    }
  }
  void seenVerses;
  fails.push(`${label}：200 秒还没做完（卡死？）cur=${s.cur} lock=${s.lock} hush=${s.hush} card=${JSON.stringify(s.card)} hs=${JSON.stringify(tpl.hotspots(s, ctx))}`);
  return { t: 200, ok: false };
}

async function runChecks(M, ov, quiet) {
  const fails = [];
  const def = M.dev, tpl = M.templateH;
  const acts = hActs(def);
  const cl = (o) => JSON.parse(JSON.stringify(o));
  if (acts.length < 6) fails.push(`开发假章 98 的 H 幕只有 ${acts.length} 幕（应覆盖 lines / tiles / chain / rename / call / name 六种变体）`);

  // ① 配置检查
  for (const a of acts) {
    const bad = M.checkHConfig(a.config, a.verses);
    if (bad.length) fails.push(`开发幕 ${a.id} 配置没过：${bad[0]}`);
    if (a.check.minSec > M.minSecOf(a.config) + 1e-6) fails.push(`开发幕 ${a.id} 的 check.minSec=${a.check.minSec} 高于配置下限 ${M.minSecOf(a.config).toFixed(2)}`);
    if (!a.autoplay.length) fails.push(`开发幕 ${a.id} 没有 autoplay`);
  }
  const A = (id) => acts.find((a) => a.id === id);
  const bads = [
    ['点击区小于 44px', 'rename', (c) => { c.band.tile = { w: 30 }; }, '44'],
    ['同名的人合并成一个 id', 'tiles', (c) => { c.band.slots.push({ id: 'yafu', text: '雅弗', state: 'on' }); }, '重复'],
    ['拍里没有手（kind 不认识）', 'lines', (c) => { c.beats[0].kind = 'read'; }, '不认识'],
    ['没有任何一拍', 'lines', (c) => { c.beats = []; }, '手要先做'],
    ['经文不在本幕', 'lines', (c) => { c.beats[0].verses = [99]; }, '不在本幕'],
    ['经文次序倒了', 'lines', (c) => { c.beats[1].verses = [1]; c.beats[0].verses = [2]; }, '次序'],
    ['引用了带上没有的格', 'lines', (c) => { c.beats[0].target = 'zz'; }, '没有的格'],
    ['写名的目标不是空位', 'lines', (c) => { c.beats[1].target = 'adam'; }, '空位'],
    ['线长超过最长寿线', 'lines', (c) => { c.beats[0].years = 2000; }, 'lineMax'],
    ['线尾写法不认识', 'lines', (c) => { c.beats[0].end = 'star'; }, 'end'],
    ['按住一按就满', 'call', (c) => { c.beats[0].sec = 0.001; }, 'sec'],
    ['阅读停顿太长', 'call', (c) => { c.beats[0].readSec = 9; }, 'readSec'],
    ['格数超过 cap', 'tiles', (c) => { c.band.cap = 3; }, 'cap'],
    ['版式不认识', 'call', (c) => { c.band.layout = 'circle'; }, 'layout'],
    ['落地图的名牌数对不上站点数', 'chain', (c) => { c.beats[1].done[0].at.pop(); }, '不一致'],
    ['改动不认识', 'tiles', (c) => { c.beats[0].done[0] = { op: 'explode' }; }, '不认识'],
    ['拖放太快（一拖就到）', 'rename', (c) => { c.beats[1].sec = 0.1; }, 'sec'],
  ];
  for (const [name, actId, mut, want] of bads) {
    const a = A(actId); if (!a) continue;
    const c = cl(a.config); mut(c);
    const r = M.checkHConfig(c, a.verses);
    if (!r.length) fails.push(`坏配置「${name}」没有被查出来`);
    else if (!r.join('；').includes(want)) fails.push(`坏配置「${name}」报错不清楚（想含「${want}」，实际：${r[0]}）`);
  }
  {
    const a = A('rename'), c = cl(a.config); c.band.tile = { w: 30 };
    let threw = false; try { tpl.init(makeCtx(M, def, a), c); } catch (e) { threw = String(e.message).includes('配置不合法'); }
    if (!threw) fails.push('init 遇到坏配置没有抛出「配置不合法」');
  }

  // ② 机器人
  const info = [];
  for (const a of acts) {
    const rs = [[60, false], [30, true], [20, false]].map(([fps, drag]) => runBot(M, def, a, 1 / fps, `${a.id}@${fps}fps${drag ? '（拖到才算）' : ''}`, fails, drag));
    const [t60, t30, t20] = rs.map((x) => x.t);
    if (rs.every((x) => x.ok) && Math.max(Math.abs(t30 - t60), Math.abs(t20 - t60)) > 0.6) fails.push(`${a.id}：不同帧率用时相差太大（${t60.toFixed(2)} / ${t30.toFixed(2)} / ${t20.toFixed(2)}）`);
    info.push(`${a.id} ${t60.toFixed(1)}s`);
  }

  // ③ 什么都不做
  for (const a of acts) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    for (let i = 0; i < 4000; i++) step(tpl, s, ctx, 0.05);
    if (tpl.done(s)) fails.push(`${a.id}：什么都不做 200 秒也做完了（手没有先做）`);
    if (ctx.verses.length) fails.push(`${a.id}：手没动，经文已经出现 ${ctx.verses.join()}`);
  }

  // ④ 松手 / 取消
  {
    const a = A('lines'), ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const h = tpl.hotspots(s, ctx)[0], [x, y] = center(h);
    ptr(tpl, s, ctx, 'down', x, y);
    for (let i = 0; i < 60; i++) step(tpl, s, ctx, 1 / 60);
    ptr(tpl, s, ctx, 'up', x, y);
    const snap = JSON.stringify(tpl.snapshot(s));
    for (let i = 0; i < 120; i++) step(tpl, s, ctx, 1 / 60);
    if (JSON.stringify(tpl.snapshot(s)) !== snap) fails.push('松手后线还在长');
    if (!(s.slots[0].lineFrac > 0)) fails.push('松手检查没起作用：按了 1 秒一点线都没长');
    ptr(tpl, s, ctx, 'down', x, y);
    for (let i = 0; i < 30; i++) step(tpl, s, ctx, 1 / 60);
    ptr(tpl, s, ctx, 'cancel', x, y);
    const f0 = s.slots[0].lineFrac;
    for (let i = 0; i < 60; i++) step(tpl, s, ctx, 1 / 60);
    if (s.holding || s.ptr || s.carry) fails.push('取消后还有按住状态 / 指针记录');
    if (Math.abs(s.slots[0].lineFrac - f0) > 1e-9) fails.push('取消后线还在长');
    const bad = tpl.validate(s, ctx); if (bad.length) fails.push(`取消后 validate 不为空：${bad[0]}`);
    // ring：松手圈退回
    const b = A('call'), c2 = makeCtx(M, def, b), s2 = tpl.init(c2, b.config);
    const r = tpl.hotspots(s2, c2)[0], [rx, ry] = center(r);
    ptr(tpl, s2, c2, 'down', rx, ry);
    for (let i = 0; i < 40; i++) step(tpl, s2, c2, 1 / 60);
    const e1 = s2.el; ptr(tpl, s2, c2, 'up', rx, ry);
    for (let i = 0; i < 60; i++) step(tpl, s2, c2, 1 / 60);
    if (!(e1 > 0.5 && s2.el < 0.01)) fails.push(`圈没满就松手，圈没有退回（${e1.toFixed(2)} → ${s2.el.toFixed(2)}）`);
    if (tpl.done(s2) || s2.cur !== 0) fails.push('圈没满就松手，拍却算做完了');
    // 写名：松手字停住
    const w = A('lines'), c3 = makeCtx(M, def, w), s3 = tpl.init(c3, w.config);
    const h1 = tpl.hotspots(s3, c3)[0]; ptr(tpl, s3, c3, 'down', ...center(h1));
    for (let i = 0; i < 400 && s3.cur < 1; i++) step(tpl, s3, c3, 1 / 60);
    ptr(tpl, s3, c3, 'up', 5, 5);
    for (let i = 0; i < 40; i++) step(tpl, s3, c3, 1 / 60);
    const h2 = tpl.hotspots(s3, c3).find((q) => q.id === 'l2'); ptr(tpl, s3, c3, 'down', ...center(h2));
    for (let i = 0; i < 40; i++) step(tpl, s3, c3, 1 / 60);
    ptr(tpl, s3, c3, 'up', 5, 5);
    const sh = s3.slots.find((q) => q.id === 'seth');
    const n1 = sh.shown;
    for (let i = 0; i < 90; i++) step(tpl, s3, c3, 1 / 60);
    if (sh.shown !== n1) fails.push('写名松手后字还在长');
    if (!(n1 >= 1 && n1 < 2)) fails.push(`写名按 0.67 秒应写出 1 个字，实际 ${n1}`);
    ptr(tpl, s3, c3, 'down', ...center(tpl.hotspots(s3, c3).find((q) => q.id === 'l2')));
    for (let i = 0; i < 80; i++) step(tpl, s3, c3, 1 / 60);
    if (sh.shown !== 2 || sh.state !== 'on') fails.push('写名再按接着写，写满后应变成已亮的格');
  }

  // ⑤ 做不到：线到头还按着 / 新名牌拖错格
  {
    const a = A('lines'), ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const press = (i, extra = 0) => { const h = tpl.hotspots(s, ctx).find((q) => q.id === a.config.beats[i].id); ptr(tpl, s, ctx, 'down', ...center(h)); const t0 = s.cur; for (let k = 0; k < 60 * 20 && s.cur === t0; k++) step(tpl, s, ctx, 1 / 60); for (let k = 0; k < extra; k++) step(tpl, s, ctx, 1 / 60); ptr(tpl, s, ctx, 'up', 5, 5); for (let k = 0; k < 90; k++) step(tpl, s, ctx, 1 / 60); };
    press(0); press(1);
    const curBefore = s.cur;
    press(2, 90); // 线到头后继续按住 1.5 秒
    if (!ctx.verses.includes(4)) fails.push('线到头还按着，没有直接出经文原句（第 4 节）');
    if (ctx.events.filter((e) => e.t === 'hush').length < 1) fails.push('做不到时没有「静一下」');
    if (s.cur !== curBefore + 1) fails.push(`做不到之后拍数不对（应只前进到本拍做完，实际 ${s.cur}）`);
    if (!s.slots.find((q) => q.id === 'enoch').lineFrac) fails.push('做不到之后，线被清掉了（不许重来）');
    if (s.slots.find((q) => q.id === 'enoch').stone) fails.push('以诺这一行没有「就死了」，却落了石子');
    if (ctx.events.some((e) => /fail|error|lose|score/i.test(e.t))) fails.push('做不到时发了失败 / 扣分类的事件');
    const bad = tpl.validate(s, ctx); if (bad.length) fails.push(`做不到之后 validate 不为空：${bad[0]}`);

    const r = A('rename'), c2 = makeCtx(M, def, r), s2 = tpl.init(c2, r.config);
    const walk = (id, to) => { const hs = tpl.hotspots(s2, c2); const h = hs.find((q) => q.id === id); ptr(tpl, s2, c2, 'down', ...center(h)); const [tx, ty] = to; for (let i = 1; i <= 6; i++) { ptr(tpl, s2, c2, 'move', center(h)[0] + ((tx - center(h)[0]) * i) / 6, center(h)[1] + ((ty - center(h)[1]) * i) / 6); for (let k = 0; k < 12; k++) step(tpl, s2, c2, 1 / 60); } };
    const h = tpl.hotspots(s2, c2)[0]; ptr(tpl, s2, c2, 'down', ...center(h));
    for (let i = 0; i < 400 && s2.cur < 1; i++) step(tpl, s2, c2, 1 / 60);
    ptr(tpl, s2, c2, 'up', 5, 5);
    for (let i = 0; i < 40; i++) step(tpl, s2, c2, 1 / 60);
    const sarai = tpl.snapshot(s2).slots.find((q) => q.id === 'sarai');
    void sarai;
    // 拖到撒莱那一格上：被推回
    const L = tpl.hotspots(s2, c2);
    const cardH = L.find((q) => q.id === 'r2');
    ptr(tpl, s2, c2, 'down', ...center(cardH));
    // 撒莱格的位置：用布局里第二格（abram 之后）——取热点之外，直接把手指放到 onto 旁边那一格
    const to = L.find((q) => q.id === 'r2-to');
    walk('r2', [to.x + to.w + 40, to.y + to.h / 2]);
    for (let k = 0; k < 120; k++) step(tpl, s2, c2, 1 / 60);
    ptr(tpl, s2, c2, 'up', to.x + to.w + 40, to.y + to.h / 2);
    if (!c2.events.some((e) => e.t === 'hush')) fails.push('新名牌放到别的格上，没有「静一下」');
    if (!c2.verses.includes(12)) fails.push('新名牌放到别的格上，没有直接出经文原句（第 12 节）');
    if (s2.cur !== 1) fails.push(`新名牌被拖到别的格 / 空处，拍数变了（${s2.cur}）`);
    if (s2.slots.find((q) => q.id === 'abram').text !== '亚伯兰') fails.push('新名牌没放到位，旧名却被换了');
    const bad2 = tpl.validate(s2, c2); if (bad2.length) fails.push(`推回之后 validate 不为空：${bad2[0]}`);
  }

  // ⑤b 点一下要点在目标上：点在别处、按在目标上却抬在别处，都不算
  {
    const a = A('call'), ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    for (const id of ['k1', 'k2']) {
      const h = tpl.hotspots(s, ctx).find((q) => q.id === id);
      ptr(tpl, s, ctx, 'down', ...center(h));
      for (let k = 0; k < 400 && !s.done[id === 'k1' ? 0 : 1]; k++) step(tpl, s, ctx, 1 / 60);
      ptr(tpl, s, ctx, 'up', 5, 5);
      for (let k = 0; k < 60; k++) step(tpl, s, ctx, 1 / 60);
    }
    const t3 = tpl.hotspots(s, ctx).find((q) => q.id === 'k3');
    if (!t3 || s.cur !== 2) fails.push('点一下的拍没有热点 k3');
    else {
      ptr(tpl, s, ctx, 'down', 2, 2); ptr(tpl, s, ctx, 'up', 2, 2);
      ptr(tpl, s, ctx, 'down', ...center(t3)); ptr(tpl, s, ctx, 'up', 2, 2);
      ptr(tpl, s, ctx, 'down', 2, 2); ptr(tpl, s, ctx, 'up', ...center(t3));
      if (s.cur !== 2) fails.push('点在别处 / 按在目标上却抬在别处，也算点中了目标');
      ptr(tpl, s, ctx, 'down', ...center(t3)); ptr(tpl, s, ctx, 'up', ...center(t3));
      if (s.cur !== 3) fails.push('点在目标上，没有算做完');
    }
  }

  // ⑪ 章数据 autoplay 用浏览器同一套执行法：从头玩一遍必须做完、经文对；从中间接着玩（前面几拍已做完）目标仍在；目标不存在必须报错
  for (const a of acts) {
    for (const [label, mode] of [['从头', 0], ['从中间接着', 1]]) {
      const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
      if (mode === 1) { // 先用前一半手势玩一部分（不等做完），再把整套手势从头执行
        const half = a.autoplay.slice(0, Math.max(1, Math.floor(a.autoplay.length / 2)));
        execAuto(M, def, a, ctx, s, half);
        if (tpl.done(s)) continue;
      }
      const err = execAuto(M, def, a, ctx, s, a.autoplay);
      if (err) fails.push(`${a.id} autoplay（${label}）：${err}`);
      else {
        if (ctx.verses.join() !== a.verses.join()) fails.push(`${a.id} autoplay（${label}）：经文 ${ctx.verses.join()} ≠ 本幕 ${a.verses.join()}`);
        if (ctx.actTime < a.check.minSec - 1e-6) fails.push(`${a.id} autoplay（${label}）：只用了 ${ctx.actTime.toFixed(2)} 秒，章数据要求至少 ${a.check.minSec} 秒`);
        const bad = tpl.validate(s, ctx); if (bad.length) fails.push(`${a.id} autoplay（${label}）：validate 不为空：${bad[0]}`);
      }
    }
    // 目标不存在：执行器必须报错（不能偷用别的位置）
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const g0 = a.autoplay.find((g) => g.kind !== 'wait');
    const bogus = a.autoplay.map((g) => (g === g0 ? { ...g, at: 'hotspot:不存在', from: 'hotspot:不存在' } : g));
    if (!execAuto(M, def, a, ctx, s, bogus)) fails.push(`${a.id}：autoplay 目标不存在时执行器没有报错（自检的执行器和浏览器不一致）`);
  }

  // ⑥ 乱点
  for (const a of acts) for (const seed of [1, 2, 3]) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const lo = floorSec(M, a);
    let r = seed * 7919;
    const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    let downNow = false, bad0 = null;
    for (let n = 0; n < 3000 && !bad0; n++) {
      const x = rnd() * ctx.camera.vw, y = rnd() * ctx.camera.vh, k = rnd();
      const hs = tpl.hotspots(s, ctx);
      const tx = hs.length && rnd() < 0.6 ? hs[Math.floor(rnd() * hs.length)] : null;
      const px = tx ? tx.x + tx.w / 2 : x, py = tx ? tx.y + tx.h / 2 : y;
      if (k < 0.25) { if (!downNow) { ptr(tpl, s, ctx, 'down', px, py); downNow = true; } }
      else if (k < 0.4) { if (downNow) ptr(tpl, s, ctx, 'move', px, py); }
      else if (k < 0.55) { if (downNow) { ptr(tpl, s, ctx, 'up', px, py); downNow = false; } }
      else if (k < 0.6) { if (downNow) { ptr(tpl, s, ctx, 'cancel', px, py); downNow = false; } }
      else for (let q = 0; q < 1 + Math.floor(rnd() * 20); q++) step(tpl, s, ctx, rnd() < 0.1 ? 0.05 : 1 / 60);
      const b = tpl.validate(s, ctx); if (b.length) bad0 = b[0];
      if (!downNow && (s.ptr || s.holding || s.carry || s.card?.drag)) bad0 = '手指已抬起却还有指针 / 按住 / 拖动记录';
      if (tpl.done(s) && ctx.actTime < lo - 0.05) bad0 = `乱点 ${ctx.actTime.toFixed(2)} 秒就做完，下限 ${lo.toFixed(2)}`;
      if (n % 97 === 0 && !drawOnce(M, s, ctx, fails, `${a.id} 乱点`)) break;
      if (tpl.done(s)) break;
    }
    if (bad0) fails.push(`${a.id} 乱点（种子 ${seed}）：${bad0}`);
  }

  // ⑦ 点击区：四种屏幕尺寸
  for (const size of [[390, 844], [320, 568], [844, 390], [768, 1024]]) for (const a of acts) {
    const bad = [];
    runBot(M, def, a, 1 / 30, `${a.id} ${size.join('x')}`, bad, false, size);
    for (const b of bad) if (/热点|小于 44/.test(b)) fails.push(b);
    const ctx = makeCtx(M, def, a, size), s = tpl.init(ctx, a.config);
    for (const h of tpl.hotspots(s, ctx)) if (h.x < 0 || h.y < 0 || h.x + h.w > size[0] + 0.5 || h.y + h.h > size[1] + 0.5) fails.push(`${a.id} ${size.join('x')}：热点 ${h.id} 超出画布`);
  }

  // ⑧ 名册留存
  {
    const st = memStore();
    M.commitRoster(16, [{ id: 'abram', text: '亚伯兰' }, { id: 'sarai', text: '撒莱' }, { id: 'hagar', text: '夏甲' }], st, 1);
    M.commitRoster(17, [{ id: 'abram', text: '亚伯拉罕', was: ['亚伯兰'] }, { id: 'isaac', text: '以撒', ghost: true }], st, 2);
    const m = M.readRoster(st);
    if (m.get('abram')?.text !== '亚伯拉罕') fails.push('名册读回：17 章改名之后应读到「亚伯拉罕」');
    if (!m.get('abram')?.was?.includes('亚伯兰')) fails.push('名册读回：改名前的旧名「亚伯兰」没有留下');
    if (m.get('sarai')?.text !== '撒莱' || m.get('hagar')?.text !== '夏甲') fails.push('名册读回：16 章留下的名字丢了');
    if (!m.get('isaac')?.ghost) fails.push('名册读回：虚线位以撒应保持虚线');
    {
      const st2 = memStore();
      M.commitRoster(16, [{ id: 'abram', text: '亚伯兰' }], st2, 1);
      M.commitRoster(17, [{ id: 'abram', text: '亚伯拉罕' }], st2, 2);
      if (!M.readRoster(st2).get('abram')?.was?.includes('亚伯兰')) fails.push('名册读回：后一章改名没写旧名时，读回也应留下旧名「亚伯兰」');
    }
    M.commitRoster(16, [{ id: 'abram', text: '亚伯兰' }], st, 3);
    if (M.readRoster(st).get('hagar')) fails.push('同一章重玩应只覆盖自己那一章（夏甲不该还在）');
    for (const bad of [null, '{', '[]', '{"v":2,"chapters":{}}', '{"v":1,"chapters":{"16":{"ch":16,"doneAt":1,"entries":[{"id":1}]}}}']) {
      let ok = true; try { M.parseRoster(bad); } catch { ok = false; }
      if (!ok) fails.push(`名册遇到坏数据 ${String(bad)} 抛错了`);
    }
    if (M.parseRoster('{"v":2,"chapters":{}}') !== null) fails.push('旧版本 / 新版本的名册应当没有');
    let threw = false; try { M.commitRoster(16, [{ id: 'a', text: 'b' }], { getItem: () => null, setItem: () => { throw new Error('满了'); } }); } catch { threw = true; }
    if (threw) fails.push('存储写不进时 commitRoster 抛错了');
    // 幕做完 → 写进去 → 下一幕 init 读得回
    const store = memStore();
    globalThis.localStorage = store;
    try {
      const a = cl(A('rename')); a.config.commit = true;
      const d2 = { ...def, id: 17, dev: false };
      const ctx = makeCtx(M, d2, a);
      const s = tpl.init(ctx, a.config);
      // 用机器人走法：复用 runBot 太重，这里直接推拍（真实指针）
      for (let g = 0; g < 8000 && !tpl.done(s); g++) {
        const hs = tpl.hotspots(s, ctx), b = a.config.beats[s.cur];
        const h = b && hs.find((q) => q.id === b.id);
        if (b && h) {
          if (b.kind === 'place') { const to = hs.find((q) => q.id === `${b.id}-to`); ptr(tpl, s, ctx, 'down', ...center(h)); ptr(tpl, s, ctx, 'move', ...center(to)); ptr(tpl, s, ctx, 'up', ...center(to)); }
          else { ptr(tpl, s, ctx, 'down', ...center(h)); const c0 = s.cur; for (let k = 0; k < 600 && s.cur === c0; k++) step(tpl, s, ctx, 1 / 60); ptr(tpl, s, ctx, 'up', 5, 5); }
        }
        step(tpl, s, ctx, 1 / 30);
      }
      const got = M.readRoster(store);
      if (!tpl.done(s)) fails.push('commit 检查：幕没有做完');
      else if (got.get('abram')?.text !== '亚伯拉罕' || !got.get('abram')?.was?.includes('亚伯兰')) fails.push('幕做完以后名册里没有读回「亚伯拉罕（旧名亚伯兰）」');
      else if (got.get('isaac')?.text !== '以撒' || !got.get('isaac')?.ghost) fails.push('幕做完以后名册里没有读回虚线位「以撒」');
      const ctx2 = makeCtx(M, { ...def, id: 18, dev: false }, A('rename')), s2 = tpl.init(ctx2, A('rename').config);
      if (s2.slots.find((q) => q.id === 'abram')?.text !== '亚伯拉罕') fails.push('下一幕 init 没有从名册读到「亚伯拉罕」');
      const devStore = memStore(); globalThis.localStorage = devStore;
      const c3 = makeCtx(M, def, a), s3 = tpl.init(c3, a.config);
      for (let g = 0; g < 400000 && !s3.finished; g++) { s3.cur = s3.cfg.beats.length; s3.lock = 0; step(tpl, s3, c3, 0.05); }
      if (devStore.m.size) fails.push('开发幕不应往名册里写（def.dev）');
    } finally { delete globalThis.localStorage; }
  }

  // ⑨ 源码扫描
  const dir = T('h');
  const files = [T('h.ts'), ...readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f))];
  const forbid = /angel|wing(s|ed)?\b|messenger|voice|speech|音效|配音|天使|使者|翅膀|有翼|\bnew\s+Audio|AudioContext|drawImage|drawSheet|drawStatic|new\s+Mover|\.spawn\(|facing|flipX|face\s*[:=]|[\u{1F300}-\u{1FAFF}☀-➿]/iu;
  const colorLit = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;
  for (const f of files) {
    const code = fileText(f, ov).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    const name = f.slice(root.length + 1);
    const m = code.match(forbid);
    if (m) fails.push(`${name}：出现不允许的东西「${m[0]}」（模板 H 不做神的声音 / 使者 / 有翼人形、不画人、不算朝向、不用 Emoji）`);
    const c = code.match(colorLit);
    if (c) fails.push(`${name}：出现字面色值「${c[0]}」（颜色只能经 layer.token 取令牌）`);
    for (const t of code.matchAll(/token\(\s*'(--[a-z0-9-]+)'\s*\)/g)) if (!tokenNames.has(t[1])) fails.push(`${name}：令牌 ${t[1]} 不在 tokens.css 里`);
  }
  if (!quiet) console.log(`  [数据] H 开发幕 ${acts.length} 幕：${info.join('、')}；扫描源码 ${files.length} 个文件`);
  return fails;
}

// ---------- 故意破坏 ----------
const H = T('h.ts'), D = T('h/draw.ts'), C = T('h/config.ts'), RO = T('h/roster.ts');
const MUTATIONS = [
  ['做完条件提前成立（按到一半就算满）', H, 'if (p >= 1 && s.el >= T - 1e-6) finishBeat(s, ctx);', 'if (p >= 0.5) finishBeat(s, ctx);'],
  ['做完的拍热点没了（从中间接着玩时找不到目标）', H, 'for (let i = 0; i < s.cur && i < s.cfg.beats.length; i++) out.push(...beatSpots(s, ctx, s.cfg.beats[i]!, false));', ''],
  ['必须点中目标才算（抬在哪里都算点中）', H, 'if (h && inRect(h, ev.sx, ev.sy, 8)) finishBeat(s, ctx);', 'if (h) finishBeat(s, ctx);'],
  ['手松开 / 取消后残留（按住状态不清）', H, '  s.ptr = null; s.holding = false; s.carry = null;', '  s.ptr = null; s.carry = null;'],
  ['点击区小于 44px（最小边长改 30）', C, 'export const MIN_HIT = 44;', 'export const MIN_HIT = 30;'],
  ['经文先于手出现（一进拍就出本拍经文）', H, '  applyEffects(s, b.enter, ctx);\n  if (b.kind', '  applyEffects(s, b.enter, ctx);\n  revealVerses(b.verses, ctx);\n  if (b.kind'],
  ['不该落石子的行也落石子（以诺）', H, "if (b.end === 'stone' && !tgt.stone)", "if (!tgt.stone)"],
  ['新名牌瞬移（去掉重物速度上限）', H, 'const speed = Math.max(1, Math.hypot(tx - home.cx, ty - home.cy) / (b.sec ?? 2.5));', 'const speed = 1e9;'],
  ['做不到时重来（线到头还按着就退回第一拍）', H, '  s.hush = HUSH_SEC;\n  ctx.emit({ t: \'hush\' });', '  s.hush = HUSH_SEC;\n  s.cur = 0;\n  ctx.emit({ t: \'hush\' });'],
  ['手没按也往下走（不按住线也长）', H, 'if (s.holding && s.ptr) { s.el += dt;', 'if (true) { s.el += dt;'],
  ['同名的人合并（配置不查 id 重复）', C, "if (ids.has(s.id)) bad.push(", "if (false) bad.push("],
  ['名册读不回（读回永远是空）', RO, 'try { return parseRoster(store?.getItem(ROSTER_KEY) ?? null) ?? emptyRoster(); }', 'try { return emptyRoster(); }'],
  ['改名后旧名不留（读回丢 was）', RO, "if (prev && prev.text !== e.text && !was.includes(prev.text)) was.push(prev.text);", ''],
  ['出现神的声音（发 voice 事件）', H, "  ctx.emit({ t: 'beat', id: b.id });", "  ctx.emit({ t: 'beat', id: b.id }); ctx.emit({ t: 'voice' });"],
  ['写死色值（令牌换成字面色）', D, "layer.token('--gold-bright')", "'#ffcc00'"],
  ['新名牌拖错格也不推回、不出经文（推回那一句删掉）', H, 'sayEarly(s, ctx, b.wrong ?? b.overrun); }', '}'],
];

const noMutate = process.argv.includes('--no-mutate');
const M0 = await bundle();
const fails = await runChecks(M0, undefined, false);
let mutOk = 0;
if (!noMutate && fails.length) console.log('  （基线检查已经红，先不做故意破坏）');
if (!noMutate && !fails.length) {
  for (const [name, file, from, to] of MUTATIONS) {
    const src = fileText(file);
    if (!src.includes(from)) { fails.push(`故意破坏「${name}」：源码里找不到要替换的那句（检查脚本过期，改了模板没改这里？）`); continue; }
    const out = src.replace(from, to);
    let red;
    try { const M = await bundle({ [file]: out }); red = await runChecks(M, { [file]: out }, true); }
    catch (e) { red = [`（抛错）${String(e.message).split('\n')[0]}`]; }
    if (!red.length) fails.push(`故意破坏「${name}」没有让检查变红（检查有漏洞）`);
    else { mutOk++; console.log(`  [破坏] ${name} → 变红：${red[0].slice(0, 90)}`); }
  }
}
if (fails.length) {
  console.error(`模板 H 自检没过（${fails.length} 条）：\n${fails.slice(0, 20).map((f) => '  - ' + f).join('\n')}`);
  process.exit(1);
}
console.log(`模板 H 自检 ok：配置检查、三种帧率通关、不动手、松手 / 取消、做不到、乱点、点击区、名册留存、源码扫描全过${noMutate ? '' : `；${mutOk} 项故意破坏都变红`}`);
