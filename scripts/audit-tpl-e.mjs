#!/usr/bin/env node
/**
 * 模板 E「数算与点验」自检（纯逻辑，不开浏览器；并入 npm run audit）：
 *  ① 配置检查：开发假章 99 的每一幕配置合法、覆盖四种做法与各子变体；一组故意写坏的配置各自报出清楚的中文错误；init 遇到坏配置会抛错；
 *  ② 自动通关机器人（按热点操作，60 / 30 / 20 帧各一遍，每几帧用假画布画一遍）：做完、经文与本幕一致且按次序、validate 全程为空、
 *     不早于配置给出的最短用时、三种帧率用时相差不大；点验步骤一个不少地经过；数满以后再点一个：静一下、不多算；
 *  ③ 什么都不做：200 秒也做不完、一节经文都不出；
 *  ④ 放开手：数不过来的幕里，手放回屏幕经文计时暂停；天空自己添的比玩家点的多（数不完）；
 *  ⑤ 次序固定的逐项点验：乱序点没有反应；
 *  ⑥ 乱点（3 个种子 × 1500 次动作）：validate 一直为空、最短用时之前不会做完、手指抬起 / 取消后不残留；
 *  ⑦ 取消：按住 / 拖送 / 点击到一半取消，进度停住、不再往前走、不留指针；
 *  ⑧ 点击区：四种屏幕尺寸里，每一步的每个热点都不小于 44px、都在画布内；
 *  ⑨ 源码扫描（模板 E 的全部文件）：没有人形 / 使者 / 翅膀 / 声音 / 直接画人 / 自己造会动的东西，没有字面色值，用到的令牌都在 tokens.css 里；
 *  ⑩ 故意破坏自检（默认开）：把上面各项分别在内存里破坏一遍，每一项都必须让检查变红；不改磁盘文件，所以不需要「恢复」。
 * 用法：node scripts/audit-tpl-e.mjs            跑全部
 *       node scripts/audit-tpl-e.mjs --no-mutate  不做故意破坏
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const blank = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : blank()), apply: () => blank() });
globalThis.document ??= blank();
globalThis.window ??= globalThis;

const root = resolve(import.meta.dirname, '..');
const T = (p) => join(root, 'src/game/templates', p);
const fileText = (abs, ov) => ov?.[abs] ?? readFileSync(abs, 'utf8');
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')).catch((e) => { throw new Error('载入打包结果失败：' + String(e.message).replace(/data:text\S*/g, '<url>').slice(0, 400)); });

async function bundle(ov) {
  const entry = `
    export { templateE, checkEConfig, eMinSec } from ${JSON.stringify(T('e.ts'))};
    export { ShellCamera } from ${JSON.stringify(join(root, 'src/engine/shell/camera.ts'))};
    export { Mover } from ${JSON.stringify(join(root, 'src/engine/shell/mover.ts'))};
    export { default as dev } from ${JSON.stringify(join(root, 'src/data/chapters/dev/gen99.ts'))};`;
  const plugin = { name: 'ov', setup(b) { b.onLoad({ filter: /\.ts$/ }, (a) => (ov?.[a.path] !== undefined ? { contents: ov[a.path], loader: 'ts' } : undefined)); } };
  const r = await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, plugins: [plugin], logLevel: 'silent' });
  return load(r.outputFiles[0].text);
}

const tokensCss = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');
const tokenNames = new Set([...tokensCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

// ---------- 假的 ShellCtx（与外壳同一套 reveal 规矩：不属于本幕 / 次序倒了 = 抛错）----------
function makeCtx(M, def, act, size = [390, 844]) {
  const cam = new M.ShellCamera({ x0: -3000, y0: -3000, x1: 3000, y1: 3000 });
  cam.setViewport(size[0], size[1]);
  cam.snapTo({ x: 0, y: 0, zoom: act.camera.zoom });
  const verses = [];
  let seed = 12345;
  const site = (at) => {
    const id = typeof at === 'string' ? at : at.site;
    const s = def.sites.find((x) => x.id === id);
    const base = !s ? { x: 0, y: 0 } : s.nearSite ? { x: s.dx, y: s.dy } : { x: 0, y: 0 };
    return { x: base.x + (at.dx ?? 0), y: base.y + (at.dy ?? 0) };
  };
  const movers = new Map();
  act.movers.forEach((m, i) => { const p = site(m.at); movers.set(m.id, new M.Mover(m.id, m.species, p.x, p.y, i * 1.3)); });
  const ctx = {
    def, act, camera: cam, time: 0, actTime: 0, groupTime: 0, verses, locks: 0, vibes: 0, events: [], movers,
    site,
    mover: (id) => { const m = movers.get(id); if (!m) throw new Error(`本幕没有声明会动的东西 ${id}`); return m; },
    herd: () => { throw new Error('模板 E 不应取牧群'); },
    reveal(v) {
      if (!act.verses.includes(v)) throw new Error(`经文 ${v} 不属于本幕`);
      if (verses.includes(v)) return;
      if (verses.length && v < verses[verses.length - 1]) throw new Error(`经文 ${v} 出现次序不对`);
      verses.push(v);
    },
    rand: () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; },
    emit(e) { ctx.events.push(e); }, vibrate() { ctx.vibes++; }, lockTry() { ctx.locks++; },
  };
  return ctx;
}
const eActs = (def) => def.acts.filter((a) => a.template === 'E');
const step = (tpl, s, ctx, dt) => {
  ctx.time += dt; ctx.actTime += dt; ctx.groupTime += dt;
  tpl.update(s, dt, ctx); ctx.camera.update(dt);
  for (const m of ctx.movers.values()) m.sense(dt, { zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
};
const inside = (h, x, y) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
const cx = (h) => h.x + h.w / 2, cy = (h) => h.y + h.h / 2;
const ptr = (tpl, s, ctx, kind, x, y, id = 1) => tpl.pointer(s, { kind, id, sx: x, sy: y, wx: 0, wy: 0 }, ctx);
const mkLayer = (ctx) => ({ ctx: blank(), cam: ctx.camera, time: ctx.time, token: (nm) => (tokenNames.has(nm) ? 'x' : (() => { throw new Error('用了不存在的令牌 ' + nm); })()) });
const drawAll = (tpl, s, ctx) => { const l = mkLayer(ctx); tpl.drawUnder?.(s, l, ctx); tpl.draw(s, l, ctx); };

/** 机器人：按热点操作。返回 { t, ok }；opts.size 检查点击区；opts.noExtra 不测「数满再点」。 */
function runBot(M, def, act, dt, label, fails, opts = {}) {
  try { return runBot0(M, def, act, dt, label, fails, opts); }
  catch (e) { fails.push(`${label}：运行抛错：${String(e.message).split('\n')[0].slice(0, 160)}`); return { t: 0, ok: false }; }
}
function runBot0(M, def, act, dt, label, fails, opts) {
  const tpl = M.templateE, ctx = makeCtx(M, def, act, opts.size), cfg = act.config;
  const s = tpl.init(ctx, cfg);
  const minSec = M.eMinSec(cfg), size = opts.size ?? [390, 844];
  let down = false, wait = 0, extraTested = false, prevStep = null, prevHouse = 0;
  const seen = { verify: 0, deliver: 0 };
  const maxT = 400;
  for (let n = 0; ctx.actTime < maxT; n++) {
    const hs = tpl.hotspots(s, ctx), id = (k) => hs.find((h) => h.id === k);
    if (opts.size) for (const h of hs) {
      if (h.w < 44 || h.h < 44) fails.push(`${label}：热点 ${h.id} 只有 ${h.w}x${h.h}，小于 44px`);
      if (h.x < 0 || h.y < 0 || h.x + h.w > size[0] + 0.5 || h.y + h.h > size[1] + 0.5) fails.push(`${label}：热点 ${h.id} 超出画布 ${size.join('x')}`);
    }
    if (wait > 0) wait -= dt;
    const tapAt = (h) => { ptr(tpl, s, ctx, 'down', cx(h), cy(h)); step(tpl, s, ctx, dt); ptr(tpl, s, ctx, 'up', cx(h), cy(h)); };
    switch (cfg.kind) {
      case 'overflow':
        if (cfg.input === 'tap') { if (wait <= 0 && s.phase === 'work' && hs[0]) { tapAt(hs[0]); wait = 0.45; } }
        else { const h = id('heap'); if (!down && h) { ptr(tpl, s, ctx, 'down', cx(h), cy(h)); down = true; } if (down && s.phase !== 'work') { ptr(tpl, s, ctx, 'up', 5, 5); down = false; } }
        break;
      case 'count': {
        if (s.claimed.length < cfg.need) { if (wait <= 0 && s.walking.length < cfg.maxWalking && hs[0]) { tapAt(hs[0]); wait = 0.2; } }
        else if (!extraTested && !opts.noExtra && hs[0] && s.hush === 0) {
          // 数满了，再点一个：静一下、不多算、该出的原句出了
          extraTested = true;
          const before = { c: s.claimed.length, a: s.arrived.length, w: s.walking.length };
          tapAt(hs[0]);
          if (s.claimed.length !== before.c || s.arrived.length !== before.a || s.walking.length !== before.w) fails.push(`${label}：数满了再点一个，数目变了（${before.c}→${s.claimed.length}）`);
          if (cfg.extra && !(s.hush > 0)) fails.push(`${label}：数满了再点一个，画面没有静一下`);
        }
        break;
      }
      case 'rounds': {
        if (s.step !== prevStep) { if (s.step === 'verify') seen.verify++; if (s.step === 'deliver') seen.deliver++; prevStep = s.step; }
        const h = id('hold'), v = id('verify'), a = id('tray-from'), b = id('tray-to');
        if (!down && h && s.step === 'hold') { ptr(tpl, s, ctx, 'down', cx(h), cy(h)); down = true; }
        if (down && s.step !== 'hold') { ptr(tpl, s, ctx, 'up', 5, 5); down = false; }
        if (v && s.step === 'verify') tapAt(v);
        if (a && b && s.step === 'deliver') { ptr(tpl, s, ctx, 'down', cx(a), cy(a)); for (let i = 1; i <= 6; i++) { ptr(tpl, s, ctx, 'move', cx(a) + ((cx(b) - cx(a)) * i) / 6, cy(a) + ((cy(b) - cy(a)) * i) / 6); step(tpl, s, ctx, dt); } ptr(tpl, s, ctx, 'up', cx(b), cy(b)); }
        break;
      }
      case 'roll': {
        const e = id('earth'), h = id('head');
        if (s.h !== prevHouse) { if (down) { ptr(tpl, s, ctx, 'up', 5, 5); down = false; } prevHouse = s.h; }
        if (e && wait <= 0) { tapAt(e); wait = 0.2; }
        else if (!down && h && s.step === 'hold') { ptr(tpl, s, ctx, 'down', cx(h), cy(h)); down = true; }
        break;
      }
    }
    step(tpl, s, ctx, dt);
    if (n % 7 === 0) { try { drawAll(tpl, s, ctx); } catch (e) { fails.push(`${label}：画一帧时抛错：${String(e.message).slice(0, 120)}`); return { t: ctx.actTime, ok: false }; } }
    const bad = tpl.validate(s, ctx);
    if (bad.length) { fails.push(`${label}：validate 不为空：${bad[0]}`); return { t: ctx.actTime, ok: false }; }
    if (tpl.done(s)) {
      if (down) { ptr(tpl, s, ctx, 'up', 10, 10); down = false; }
      if (ctx.actTime < minSec - 0.05) fails.push(`${label}：只用了 ${ctx.actTime.toFixed(2)} 秒就做完，配置给出的下限是 ${minSec.toFixed(2)} 秒`);
      if (ctx.verses.join() !== act.verses.join()) fails.push(`${label}：经文 ${ctx.verses.join()} ≠ 本幕 ${act.verses.join()}（模板自己该把本幕的经文出齐）`);
      if (cfg.kind === 'rounds') {
        const need = cfg.rounds.filter((r) => r.verify).length, needD = cfg.rounds.filter((r) => r.deliver).length;
        if (seen.verify < need) fails.push(`${label}：点验步骤只经过 ${seen.verify} 次，应有 ${need} 次（必须经过的步骤被跳过了）`);
        if (seen.deliver < needD) fails.push(`${label}：拖送步骤只经过 ${seen.deliver} 次，应有 ${needD} 次`);
        if (s.slots !== cfg.rounds.length) fails.push(`${label}：槽亮了 ${s.slots} 格，应是 ${cfg.rounds.length} 格`);
      }
      if (cfg.kind === 'count' && s.arrived.length !== cfg.need) fails.push(`${label}：到位 ${s.arrived.length} 个，经文的数是 ${cfg.need}`);
      if (cfg.kind === 'roll') {
        const lit = s.lit.reduce((a, b) => a + b, 0), want = cfg.belt.segments.reduce((a, g) => a + g.solid, 0);
        if (lit !== want) fails.push(`${label}：珠带亮了 ${lit} 粒实心，应是 ${want} 粒`);
        const hol = s.hollow.reduce((a, b) => a + b, 0), wh = cfg.belt.segments.reduce((a, g) => a + g.hollow, 0);
        if (hol !== wh) fails.push(`${label}：珠带空心亮了 ${hol} 粒，应是 ${wh} 粒`);
      }
      if (cfg.kind === 'overflow' && cfg.input === 'tap' && !((s.total - cfg.initial - s.taps * cfg.spawnPerTap) > s.taps)) fails.push(`${label}：天空自己添的（${s.total - cfg.initial - s.taps * cfg.spawnPerTap}）没有比玩家点的（${s.taps}）多，数得完`);
      return { t: ctx.actTime, ok: true };
    }
  }
  fails.push(`${label}：${maxT} 秒还没做完（卡死？）`);
  return { t: maxT, ok: false };
}

/**
 * 自动通关手势执行器：照 scripts/flow-tests/lib/shell-play.mjs 的 doGestures 一个一个做（先等镜头停稳 = 本幕游戏时间 ≥ 1.8 秒；
 * tap 按 70 毫秒、抬起后等 90 毫秒；hold 按住 sec 秒；drag 14 步、每步 14 毫秒，经过 via 停 dwellSec，drop 就抬手否则拖到本幕做完；本幕做完就不再做后面的手势）。
 * 与浏览器的差别只有一处，而且是更严的一边：目标（hotspot: / mover: / site:）在那一刻不存在就直接报错，不等 4 秒、不偷用起点。
 * rate = 游戏时间 / 真实时间（0.5 = 机器慢一倍）。
 */
function playAuto(M, def, act, rate, label, fails, opts = {}) {
  const tpl = M.templateE, ctx = makeCtx(M, def, act), s = tpl.init(ctx, act.config);
  const dt = rate / 60;
  const BUDGET = 12; // 乱点里「做完本幕」给的真实秒数（shell-chaos.mjs 的 doGestures(..., 12000)）
  const last = new Map([...ctx.movers].map(([id, m]) => [id, [m.x, m.y]]));
  const moved = new Map([...ctx.movers.keys()].map((id) => [id, 0]));
  let down = false, bail = null, curG = null, real = 0, at = [0, 0];
  const tick = (realSec) => {
    for (let n = Math.max(1, Math.round(realSec * 60)); n > 0 && !bail; n--) {
      real += 1 / 60;
      step(tpl, s, ctx, dt);
      for (const [id, m] of ctx.movers) { const l = last.get(id); moved.set(id, moved.get(id) + Math.hypot(m.x - l[0], m.y - l[1])); last.set(id, [m.x, m.y]); }
      const bad = tpl.validate(s, ctx);
      if (bad.length) bail = `validate 不为空：${bad[0]}`;
      if (tpl.done(s)) return true;
    }
    return tpl.done(s);
  };
  const target = (ref) => {
    const i = ref.indexOf(':'), kind = ref.slice(0, i), id = ref.slice(i + 1);
    if (kind === 'hotspot') { const h = tpl.hotspots(s, ctx).find((x) => x.id === id); return h ? { x: cx(h), y: cy(h) } : null; }
    if (kind === 'site') { const p = ctx.site(id); return ctx.camera.toScreen(p.x, p.y); }
    if (kind === 'mover') { const m = ctx.movers.get(id); return m ? ctx.camera.toScreen(m.x, m.y) : null; }
    return null;
  };
  const need = (ref) => { const p = target(ref); if (!p && !bail) bail = `手势目标 ${ref} 在那一刻不存在（浏览器里会一直等不到，卡死；第 ${act.autoplay.indexOf(curG)} 个手势，步骤 ${s.step ?? s.phase}，本幕 ${ctx.actTime.toFixed(2)} 秒）`; return p; };
  const up = () => { if (down) { tpl.pointer(s, { kind: 'up', id: 1, sx: at[0], sy: at[1], wx: 0, wy: 0 }, ctx); down = false; } };
  const P = (kind, x, y) => { at = [x, y]; ptr(tpl, s, ctx, kind, x, y); };
  /** 做一遍手势（list）；返回 false = 本幕已做完。 */
  const run = (list) => {
    real = 0;
    // 先等镜头停稳（浏览器的 settleCamera：本幕游戏时间 ≥ 1.8 秒）
    while (ctx.actTime < 1.8 && !tpl.done(s) && !bail) tick(0.05);
    gest: for (const g of list) {
      if (tpl.done(s) || bail) break;
      curG = g;
      if (g.kind === 'wait') { tick(g.sec); continue; }
      if (g.kind === 'tap') { const p = need(g.at); if (!p) break; P('down', p.x, p.y); down = true; tick(0.07); P('up', p.x, p.y); down = false; tick(0.09); continue; }
      if (g.kind === 'hold') { const p = need(g.at); if (!p) break; P('down', p.x, p.y); down = true; tick(g.sec); up(); continue; }
      if (g.kind === 'drag') {
        for (let rep = 0; rep < (g.repeat ?? 1); rep++) {
          if (tpl.done(s)) break gest;
          if (opts.budget !== false && real > BUDGET) { bail = `重复拖动 ${BUDGET} 秒还没做完（乱点里「做完本幕」只给 ${BUDGET} 秒；手势太长）`; break gest; }
          const a = need(g.from); if (!a) break gest;
          P('down', a.x, a.y); down = true;
          let cur = a;
          for (const ref of [...(g.via ?? []), g.to]) {
            const b = need(ref); if (!b) break gest;
            for (let i = 1; i <= 14; i++) { P('move', cur.x + ((b.x - cur.x) * i) / 14, cur.y + ((b.y - cur.y) * i) / 14); tick(0.014); }
            cur = b;
            if (ref !== g.to) tick(g.dwellSec ?? 1.5);
          }
          if (g.drop) { up(); continue; }
          for (let i = 0; i < 60 * 60 && !tpl.done(s) && !bail; i++) tick(1 / 60);
          up(); break;
        }
      }
    }
    up();
    return !tpl.done(s);
  };
  // 乱点打断：先做到第 k 个手势就停（手抬起、再让游戏走几秒），然后从头再做一遍整套手势——和 chaos-all 的「做完本幕」一样，从中间的状态接着玩
  if (opts.interruptAt !== undefined) { run(act.autoplay.slice(0, opts.interruptAt + 1)); if (!bail) tick(2); }
  if (!bail && !tpl.done(s)) run(act.autoplay);
  // 手势做完以后，浏览器再给本幕一段时间做完
  for (let i = 0; i < 60 && !tpl.done(s) && !bail; i++) tick(1);
  if (bail) { fails.push(`${label}：${bail}`); return; }
  if (!tpl.done(s)) { fails.push(`${label}：手势做完 60 秒后本幕还没做完（卡死？）`); return; }
  if (ctx.verses.join() !== act.verses.join()) fails.push(`${label}：经文 ${ctx.verses.join()} ≠ 本幕 ${act.verses.join()}`);
  if (opts.interruptAt === undefined) {
    if (ctx.actTime < act.check.minSec) fails.push(`${label}：只用了 ${ctx.actTime.toFixed(2)} 秒，check.minSec=${act.check.minSec}`);
    for (const id of act.check.mustMove) if ((moved.get(id) ?? 0) < 5) fails.push(`${label}：${id} 没有动（mustMove）`);
  }
}

// ---------- 各项检查 ----------
async function runChecks(M, ov, quiet) {
  const fails = [];
  const def = M.dev;
  const acts = eActs(def);
  const tpl = M.templateE;
  const info = [];

  // ① 配置检查
  const kinds = new Set(acts.map((a) => a.config.kind + (a.config.input ? ':' + a.config.input : '') + (a.config.ordered ? ':ordered' : '') + (a.config.targets?.some((t) => t.mover) ? ':mover' : '') + (a.config.rounds?.some((r) => r.deliver) ? ':deliver' : '') + (a.config.dots ? ':dots' : '')));
  for (const k of ['overflow:tap', 'overflow:hold', 'count:mover', 'count:ordered', 'rounds:deliver', 'rounds:dots', 'roll']) if (![...kinds].some((x) => x.startsWith(k.split(':')[0]) && k.split(':').slice(1).every((p) => x.split(':').includes(p)))) fails.push(`开发假章 99 没有覆盖变体「${k}」`);
  for (const a of acts) {
    const bad = M.checkEConfig(a.config, a.verses);
    if (bad.length) fails.push(`开发幕 ${a.id} 配置没过：${bad[0]}`);
    if (a.check.minSec > M.eMinSec(a.config) + 1e-6) fails.push(`开发幕 ${a.id} 的 check.minSec=${a.check.minSec} 高于配置下限 ${M.eMinSec(a.config)}`);
  }
  const by = (id) => acts.find((a) => a.id === id);
  const cl = (o) => JSON.parse(JSON.stringify(o));
  const bads = [
    ['天空添得没有玩家点得快（数得完）', 'sky', (c) => { c.spawnPerSec = 2; }, '数不过来'],
    ['数星一手就出经文（at=0）', 'sky', (c) => { c.verses[0].at = 0; }, '手先做'],
    ['数星经文不在本幕', 'sky', (c) => { c.verses[1].verse = 40; }, '不在本幕'],
    ['数星 cap 小于初始', 'sky', (c) => { c.cap = 5; }, 'cap'],
    ['粮堆没写位置', 'grain', (c) => { delete c.heapAt; }, 'heapAt'],
    ['input 写错', 'grain', (c) => { c.input = 'swipe'; }, 'input'],
    ['点数：数满不是最后一节（提前做完）', 'lambs', (c) => { c.verses[0].atCount = 2; }, '数满'],
    ['点数：目标不够数', 'lambs', (c) => { c.targets = c.targets.slice(0, 2); }, '不够'],
    ['点数：点击区小于 44px', 'lambs', (c) => { c.targets[0].size = 30; }, '44px'],
    ['点数：会走的目标没写终点', 'lambs', (c) => { delete c.targets[0].to; }, '没写 to'],
    ['点数：额外句比最先出的还靠后', 'lambs', (c) => { c.extra.verse = 99; }, '不在本幕'],
    ['点数：目标 id 重复', 'lambs', (c) => { c.targets[1].id = 'l0'; }, '重复'],
    ['逐项点验有多余目标', 'branches', (c) => { c.targets.push({ id: 'bx', at: { site: 'b0' } }); }, '正好等于'],
    ['按住分轮：一碰就过（holdSec=0）', 'weigh', (c) => { c.rounds[0].holdSec = 0; }, '按住'],
    ['按住分轮：要点验却没给位置', 'weigh', (c) => { delete c.verifyAt; }, 'verifyAt'],
    ['按住分轮：要拖送却没给托盘', 'weigh', (c) => { delete c.trayTo; }, '托盘|trayTo'],
    ['光点比上一轮多', 'descend', (c) => { c.rounds[1].lit = 12; }, '不能比上一轮多'],
    ['按住分轮：经文次序倒了', 'weigh', (c) => { c.rounds[0].verse = 7; c.rounds[1].verse = 6; }, '次序倒了'],
    ['名册：头是空位', 'roll', (c) => { c.houses[1].members.unshift({ ghost: true, name: '无' }); }, '头'],
    ['名册：珠数对不上经文', 'roll', (c) => { c.belt.segments[0].solid = 5; }, '珠'],
    ['名册：空位亮珠', 'roll', (c) => { c.houses[1].members[1].bead = true; }, '不能亮珠'],
    ['名册：同一个人出现两次', 'roll', (c) => { c.houses[1].members[0].mover = 'a0'; }, '两次'],
    ['做法不认识', 'sky', (c) => { c.kind = 'weighing'; }, 'kind'],
  ];
  for (const [name, actId, mut, want] of bads) {
    const a = by(actId); if (!a) { fails.push(`找不到开发幕 ${actId}`); continue; }
    const c = cl(a.config); mut(c);
    const r = M.checkEConfig(c, a.verses);
    if (!r.length) fails.push(`坏配置「${name}」没有被查出来`);
    else if (!new RegExp(want).test(r.join('；'))) fails.push(`坏配置「${name}」报错不清楚（想含「${want}」，实际：${r[0]}）`);
  }
  {
    const a = by('lambs'), c = cl(a.config); c.targets[0].size = 30;
    const ctx = makeCtx(M, def, a);
    let threw = false; try { tpl.init(ctx, c); } catch (e) { threw = String(e.message).includes('配置不合法'); }
    if (!threw) fails.push('init 遇到坏配置没有抛出「配置不合法」');
  }

  // ② 机器人：三种帧率
  for (const a of acts) {
    const ts = [60, 30, 20].map((fps) => runBot(M, def, a, 1 / fps, `${a.id}@${fps}fps`, fails));
    const [t60, t30, t20] = ts.map((x) => x.t);
    if (ts.every((x) => x.ok) && Math.max(Math.abs(t30 - t60), Math.abs(t20 - t60)) > 1.2) fails.push(`${a.id}：不同帧率用时相差太大（60fps ${t60.toFixed(2)}，30fps ${t30.toFixed(2)}，20fps ${t20.toFixed(2)}）`);
    info.push(`${a.id} ${t60.toFixed(1)}s`);
  }

  // ②b 自动通关手势：照浏览器的执行方式（目标不存在就报错），真实速度和慢一倍各一遍
  for (const a of acts) for (const rate of [1, 0.5]) playAuto(M, def, a, rate, `${a.id} autoplay@${rate}x`, fails);
  // 乱点打断后接着玩：每一幕在每个手势之后被打断一次，再从头做完整套手势，必须还能做完（真实速度与慢一倍；做完本幕只给 12 秒）
  for (const a of acts) for (const rate of [1, 0.5]) for (let k = 0; k < a.autoplay.length - 1; k++) playAuto(M, def, a, rate, `${a.id} 第 ${k + 1} 个手势后被打断@${rate}x`, fails, { interruptAt: k });
  // 手势目标只用会一直在的（mover: / site:）；唯一例外是点星（星是随机出的，hotspot:star-N 在做完之前一直都有）
  for (const a of acts) for (const g of a.autoplay) for (const ref of [g.at, g.from, g.to, ...(g.via ?? [])].filter(Boolean)) {
    if (ref.startsWith('hotspot:') && !(a.config.kind === 'overflow' && a.config.input === 'tap' && /^hotspot:star-\d+$/.test(ref))) fails.push(`开发幕 ${a.id}：手势目标 ${ref} 是热点，做完一步或被打断后会消失，要改成 mover: / site:`);
  }
  {
    // 自检本身会红：目标不存在 = 报错
    const a = cl(by('branches')); a.autoplay = [{ kind: 'tap', at: 'hotspot:不存在的目标' }];
    const f2 = []; playAuto(M, def, a, 1, 'x', f2);
    if (!f2.length) fails.push('自动通关执行器对「目标不存在」没有报错（检查有漏洞）');
  }

  // ③ 什么都不做
  for (const a of acts) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    for (let i = 0; i < 200 * 20; i++) step(tpl, s, ctx, 0.05);
    if (tpl.done(s)) fails.push(`${a.id}：什么都不做 200 秒也做完了（手没有先做）`);
    if (ctx.verses.length > 0) fails.push(`${a.id}：手没动，经文已经出现 ${ctx.verses.join()}`);
  }

  // ④ 放开手：手放回屏幕，经文计时暂停；手放开才出
  for (const a of acts.filter((x) => x.config.kind === 'overflow' && x.config.input === 'tap')) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    let w = 0;
    for (let i = 0; i < 60 * 60 && s.phase === 'work'; i++) { const hs = tpl.hotspots(s, ctx); if (w <= 0 && hs[0]) { ptr(tpl, s, ctx, 'down', cx(hs[0]), cy(hs[0])); step(tpl, s, ctx, 1 / 60); ptr(tpl, s, ctx, 'up', cx(hs[0]), cy(hs[0])); w = 0.45; } w -= 1 / 60; step(tpl, s, ctx, 1 / 60); }
    if (s.phase !== 'release') fails.push(`${a.id}：点够了也没进入「放开手」`);
    ptr(tpl, s, ctx, 'down', 200, 400);
    for (let i = 0; i < 60 * 30; i++) step(tpl, s, ctx, 1 / 60);
    if (ctx.verses.length) fails.push(`${a.id}：手一直按在屏幕上，经文却出现了（${ctx.verses.join()}）`);
    ptr(tpl, s, ctx, 'up', 200, 400);
    for (let i = 0; i < 60 * 20; i++) step(tpl, s, ctx, 1 / 60);
    if (!tpl.done(s)) fails.push(`${a.id}：手放开 20 秒还没做完`);
    // 手最快也追不上：满速点 30 秒，天空自己添的仍比点的多
    const c2 = makeCtx(M, def, a), s2 = tpl.init(c2, a.config);
    for (let i = 0; i < 60 * 30 && s2.phase === 'work'; i++) { const h = tpl.hotspots(s2, c2)[0]; if (h && i % 6 === 0) { ptr(tpl, s2, c2, 'down', cx(h), cy(h)); ptr(tpl, s2, c2, 'up', cx(h), cy(h)); } step(tpl, s2, c2, 1 / 60); }
    if (!(s2.total - a.config.initial - s2.taps * a.config.spawnPerTap > s2.taps)) fails.push(`${a.id}：满速点下去，天空自己添的比玩家点的少，数得完`);
    if (s2.taps > c2.actTime * a.config.maxTapsPerSec + 1) fails.push(`${a.id}：点得比每秒 ${a.config.maxTapsPerSec} 次还快`);
  }

  // ⑤ 次序固定：乱序点没有反应
  for (const a of acts.filter((x) => x.config.kind === 'count' && x.config.ordered)) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const last = tpl.hotspots(s, ctx).find((h) => h.id === a.config.targets[a.config.targets.length - 1].id);
    ptr(tpl, s, ctx, 'down', cx(last), cy(last)); step(tpl, s, ctx, 1 / 60); ptr(tpl, s, ctx, 'up', cx(last), cy(last));
    if (s.claimed.length) fails.push(`${a.id}：次序固定，先点最后一个竟然算数了`);
  }

  // ⑥ 乱点
  for (const a of acts) for (const seed of [1, 2, 3]) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const minSec = M.eMinSec(a.config);
    let r = seed * 7919;
    const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    let downNow = false, bad0 = null;
    for (let n = 0; n < 1500 && !bad0; n++) {
      const x = rnd() * ctx.camera.vw, y = rnd() * ctx.camera.vh, k = rnd();
      const hs = tpl.hotspots(s, ctx);
      const tx = hs.length && rnd() < 0.6 ? hs[Math.floor(rnd() * hs.length)] : null;
      const px = tx ? tx.x + tx.w / 2 : x, py = tx ? tx.y + tx.h / 2 : y;
      if (k < 0.3) { if (!downNow) { ptr(tpl, s, ctx, 'down', px, py); downNow = true; } }
      else if (k < 0.45) { if (downNow) ptr(tpl, s, ctx, 'move', px, py); }
      else if (k < 0.6) { if (downNow) { ptr(tpl, s, ctx, 'up', px, py); downNow = false; if (s.ptr) bad0 = '手指抬起后还有指针记录'; } }
      else if (k < 0.65) { if (downNow) { ptr(tpl, s, ctx, 'cancel', px, py); downNow = false; if (s.ptr) bad0 = '手指取消后还有指针记录'; } }
      else step(tpl, s, ctx, rnd() < 0.1 ? 0.05 : 1 / 30);
      if (n % 25 === 0 || k < 0.65) { const b = tpl.validate(s, ctx); if (b.length) bad0 = b[0]; }
      if (tpl.done(s) && ctx.actTime < minSec - 0.05) bad0 = `乱点 ${ctx.actTime.toFixed(2)} 秒就做完，下限 ${minSec.toFixed(2)}`;
      if (tpl.done(s)) break;
      if (n % 40 === 0) { try { drawAll(tpl, s, ctx); } catch (e) { bad0 = '画一帧抛错：' + String(e.message).slice(0, 80); } }
    }
    if (bad0) fails.push(`${a.id} 乱点（种子 ${seed}）：${bad0}`);
  }

  // ⑦ 取消：按住 / 拖送到一半取消
  for (const a of acts.filter((x) => ['rounds', 'roll'].includes(x.config.kind) || (x.config.kind === 'overflow' && x.config.input === 'hold'))) {
    const ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const h = tpl.hotspots(s, ctx).find((x) => x.id === 'hold' || x.id === 'head' || x.id === 'heap');
    ptr(tpl, s, ctx, 'down', cx(h), cy(h));
    for (let i = 0; i < 30; i++) step(tpl, s, ctx, 1 / 60);
    ptr(tpl, s, ctx, 'cancel', cx(h), cy(h));
    const snap = JSON.stringify(tpl.snapshot(s)).replace(/"t":[\d.e-]+,?/g, '');
    const pos0 = [...ctx.movers.values()].map((m) => [m.x, m.y]);
    for (let i = 0; i < 120; i++) step(tpl, s, ctx, 1 / 60);
    const snap1 = JSON.stringify(tpl.snapshot(s)).replace(/"t":[\d.e-]+,?/g, '');
    const pos1 = [...ctx.movers.values()].map((m) => [m.x, m.y]);
    // 取消以后进度（按住秒数 / 名册走到哪里）不再往前；overflow 的天空自己还在添，不比较
    if (a.config.kind !== 'overflow' && snap !== snap1) fails.push(`${a.id}：取消后状态还在变：${snap} → ${snap1}`);
    if (JSON.stringify(pos0) !== JSON.stringify(pos1)) fails.push(`${a.id}：取消后人还在走`);
    if (s.ptr || s.down) fails.push(`${a.id}：取消后还有指针记录或按住状态`);
    const bad = tpl.validate(s, ctx); if (bad.length) fails.push(`${a.id}：取消后 validate 不为空：${bad[0]}`);
  }
  {
    // 拖送拖到一半取消：弹回、仍在拖送步骤
    const a = by('weigh'), ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const run = (fn) => { for (let i = 0; i < 60 * 3; i++) { fn(); step(tpl, s, ctx, 1 / 60); } };
    const h = tpl.hotspots(s, ctx).find((x) => x.id === 'hold');
    ptr(tpl, s, ctx, 'down', cx(h), cy(h)); run(() => {}); ptr(tpl, s, ctx, 'up', 5, 5);
    const v = tpl.hotspots(s, ctx).find((x) => x.id === 'verify');
    if (!v) { fails.push('weigh：按住做完之后没有点验步骤（必须经过的步骤被跳过了）'); return fails; }
    ptr(tpl, s, ctx, 'down', cx(v), cy(v)); ptr(tpl, s, ctx, 'up', cx(v), cy(v));
    const f = tpl.hotspots(s, ctx).find((x) => x.id === 'tray-from');
    if (!f) fails.push('weigh：点验之后没有进入拖送');
    else {
      ptr(tpl, s, ctx, 'down', cx(f), cy(f)); ptr(tpl, s, ctx, 'move', cx(f) + 30, cy(f));
      ptr(tpl, s, ctx, 'cancel', cx(f) + 30, cy(f));
      if (s.drag || s.ptr) fails.push('weigh：拖送中取消后还留着拖送状态');
      if (s.step !== 'deliver' || s.slots !== 0) fails.push(`weigh：拖送中取消后状态不对（步骤 ${s.step}，槽 ${s.slots}）`);
      // 没拖到托盘就抬手：弹回，不算
      ptr(tpl, s, ctx, 'down', cx(f), cy(f)); ptr(tpl, s, ctx, 'up', 5, 5);
      if (s.slots !== 0) fails.push('weigh：没拖到托盘就算过了');
    }
  }
  {
    // 点数：按在目标上又取消，不算点中
    const a = by('lambs'), ctx = makeCtx(M, def, a), s = tpl.init(ctx, a.config);
    const h = tpl.hotspots(s, ctx)[0];
    ptr(tpl, s, ctx, 'down', cx(h), cy(h)); ptr(tpl, s, ctx, 'cancel', cx(h), cy(h));
    if (s.claimed.length || s.ptr || s.downOn) fails.push('lambs：取消的点击被当成了点中');
  }

  // ⑧ 点击区：四种屏幕尺寸
  for (const size of [[390, 844], [320, 568], [844, 390], [768, 1024]]) for (const a of acts) runBot(M, def, a, 1 / 30, `${a.id} ${size.join('x')}`, fails, { size, noExtra: true });

  // ⑨ 源码扫描
  const dir = T('e');
  const files = [T('e.ts'), ...readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f))];
  const forbid = /angel|\bwing(s|ed)?\b|messenger|voice|speech|音效|配音|天使|使者|翅膀|有翼|\bnew\s+Audio|AudioContext|drawImage|drawSheet|drawStatic|new\s+Mover|\.spawn\(|spawnHerd|flipX|face\s*[:=]|facingFrom|Math\.atan2/i;
  const colorLit = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;
  for (const f of files) {
    const code = fileText(f, ov).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    const name = f.slice(root.length + 1);
    const m = code.match(forbid);
    if (m) fails.push(`${name}：出现不允许的东西「${m[0]}」（模板 E 不造人形 / 使者 / 声音、不自己画人、不自己造会动的东西、不自己算朝向）`);
    const c = code.match(colorLit);
    if (c) fails.push(`${name}：出现字面色值「${c[0]}」（颜色只能经 layer.token 取令牌）`);
    for (const t of code.matchAll(/'(--[a-z0-9-]+)'/g)) if (!tokenNames.has(t[1])) fails.push(`${name}：令牌 ${t[1]} 不在 tokens.css 里`);
  }
  if (!quiet) console.log(`  [数据] E 开发幕 ${acts.length} 幕：${info.join('、')}；扫描源码 ${files.length} 个文件`);
  return fails;
}

// ---------- 故意破坏 ----------
const E = (f) => T(`e/${f}`);
const MUTATIONS = [
  ['做完条件提前成立（数满不等停一下就算做完）', E('count.ts'), 's.settle >= s.cfg.settleSec && s.vNext', 's.vNext'],
  ['做完条件提前成立（数星点一下就进入放开手）', E('overflow.ts'), '(s.t >= s.cfg.minSec! && s.taps >= s.cfg.minTaps!) ||', '(s.taps >= 1) ||'],
  ['经文提前出现（还没数到就出）', E('count.ts'), 's.arrived.length >= s.cfg.verses[s.vNext]!.atCount', 'true'],
  ['必须经过的步骤可以跳过（按住做完直接跳过点验）', E('rounds.ts'), '  if (rd.verify) s.step', '  if (false && rd.verify) s.step'],
  ['取消后残留（取消后还记着按住）', E('rounds.ts'), '  s.ptr = null; s.down = false; s.drag = null;\n    if (ev.kind !== \'up\') return;', '  s.ptr = null; s.drag = null;\n    if (ev.kind !== \'up\') return;'],
  ['取消后残留（点数记着按在谁身上）', E('count.ts'), '    s.ptr = null; s.downOn = null;', '    s.ptr = null;'],
  ['点击区小于 44px（下限改 20、默认改 30）', E('config.ts'), [['export const MIN_HIT = 44;', 'export const MIN_HIT = 20;'], ['export const DEFAULT_HIT = 56;', 'export const DEFAULT_HIT = 30;']]],
  ['手放回屏幕计时不暂停（放开手的计时一直走）', E('overflow.ts'), 'if (!s.down) s.quiet += dt;', 's.quiet += dt;'],
  ['天空不再自己添（数得完）', E('overflow.ts'), 's.spawnAcc += dt * s.cfg.spawnPerSec;', 's.spawnAcc += dt * 0;'],
  ['点得比上限还快（去掉每秒点数上限）', E('overflow.ts'), 'if (s.t - s.lastTap < 1 / s.cfg.maxTapsPerSec!) return;', ''],
  ['次序固定被破坏（乱序点也算）', E('count.ts'), 'if (s.cfg.ordered && id !==', 'if (false && s.cfg.ordered && id !=='],
  ['数满了还能再点（不封顶）', E('count.ts'), 'if (s.claimed.length >= s.cfg.need) {', 'if (s.claimed.length > s.cfg.need) {'],
  ['不算数的人也亮珠', E('roll.ts'), 'if (m.bead !== false) { s.lit[hs.segment]', 'if (true) { s.lit[hs.segment]'],
  ['空位变成真人走出来', E('roll.ts'), "if (m.ghost) {\n          s.ms[k] = 'done';", "if (false) {\n          s.ms[k] = 'done';"],
  ['人没按住也往前走（松手不停）', E('roll.ts'), "if (s.step === 'hold' && s.down) {", "if (s.step === 'hold') {"],
  ['配置检查放行小点击区', E('config.ts'), 'if (size !== undefined && !(num(size) && size >= MIN_HIT))', 'if (false)'],
  ['做完的步骤热点消失（放开手阶段星点不再给热点）', E('overflow.ts'), "if (s.phase === 'end') return [];\n    if (s.cfg.input === 'hold')", "if (s.phase !== 'work') return [];\n    if (s.cfg.input === 'hold')"],
  ['会动的东西的点击区罩不住脚下（mover: 目标点不中）', E('common.ts'), 'Math.max(size, Math.ceil(2 * (40 * ctx.camera.sprite + 6)))', 'size'],
  ['分轮等候时按下的手丢掉（慢机器上手比等候先到）', E('rounds.ts'), "(s.step === 'hold' || s.step === 'pause') && inside(holdSpot", "s.step === 'hold' && inside(holdSpot"],
  ['出现使者形象（源码里写进 messenger）', E('common.ts'), 'const TAU = Math.PI * 2;', 'const TAU = Math.PI * 2;\nconst messenger = 1;'],
  ['模板自己造会动的东西', E('roll.ts'), "type MS = 'wait' | 'walk' | 'done';", "type MS = 'wait' | 'walk' | 'done';\nconst zz = \"new Mover\";"],
  ['点击区小于 44px（点击区算法不再取下限、默认缩小）', E('common.ts'), 'const s = Math.max(MIN_HIT, size);', 'const s = Math.min(30, size);'],
  ['写死色值（令牌换成字面色）', E('overflow.ts'), "gold = layer.token('--ch33-gold-bright')", "gold = '#ffcc00'"],
];

const noMutate = process.argv.includes('--no-mutate');
const M0 = await bundle();
const fails = await runChecks(M0, undefined, false);
let mutOk = 0;
if (!noMutate && fails.length) console.log('  （基线检查已经红，先不做故意破坏）');
if (!noMutate && !fails.length) {
  for (const [name, file, from, to] of MUTATIONS) {
    const src = fileText(file);
    const pairs = Array.isArray(from) ? from : [[from, to]];
    if (pairs.some(([f]) => !src.includes(f))) { fails.push(`故意破坏「${name}」：源码里找不到要替换的那句（检查脚本过期，改了模板没改这里？）`); continue; }
    const out = pairs.reduce((t, [f, r]) => t.replace(f, r), src);
    let red;
    try { const M = await bundle({ [file]: out }); red = await runChecks(M, { [file]: out }, true); }
    catch (e) { red = [`（抛错）${String(e.message).split('\n')[0]}`]; }
    if (!red.length) fails.push(`故意破坏「${name}」没有让检查变红（检查有漏洞）`);
    else { mutOk++; console.log(`  [破坏] ${name} → 变红：${red[0].slice(0, 90)}`); }
  }
}
if (fails.length) {
  console.error(`模板 E 自检没过（${fails.length} 条）：\n${fails.slice(0, 20).map((f) => '  - ' + f).join('\n')}`);
  process.exit(1);
}
console.log(`模板 E 自检 ok：配置检查、三种帧率通关、不动手、放开手、乱点、取消、点击区、源码扫描全过${noMutate ? '' : `；${mutOk} 项故意破坏都变红`}`);
