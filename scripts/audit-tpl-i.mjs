#!/usr/bin/env node
/**
 * 模板 I「梦与举目」自检（纯逻辑，不开浏览器；并入 npm run audit）：
 *  ① 配置检查：合法的开发幕全部通过；一组故意写坏的配置各自报出清楚的中文错误；init 遇到坏配置会抛错；
 *  ② 自动通关机器人（按热点操作，60 / 30 / 20 帧各一遍，每几帧用假画布画一遍，画法抛错也算红）：做完、经文按次序且只在步骤里出现、validate 全程为空、
 *     最短用时不低于配置给出的下限、三种帧率下用时相差不超过 0.4 秒（镜头抬起来的时长与帧率无关）、tap 步骤做完时每一项都点过；
 *  ③ 什么都不做：200 秒也做不完；
 *  ④ 乱点（3 个种子 × 3000 次动作）：validate 一直为空、最短用时之前不会做完、手指抬起 / 取消后不残留；
 *  ⑤ 取消：往上划到一半取消，进度停住、目标收回、不再往上走；
 *  ⑥ 点击区：四种屏幕尺寸里，每一步的每个热点都不小于 44px、都在画布内；
 *  ⑦ 源码扫描（模板 I 的全部文件）：没有人形 / 使者 / 翅膀 / 声音 / 直接画人，没有字面色值；用到的令牌都在 tokens.css 里；
 *  ⑧ 故意破坏自检（--mutate 默认开）：把上面各项分别在内存里破坏一遍，每一项都必须让检查变红；不改磁盘文件，所以不需要「恢复」。
 * 用法：node scripts/audit-tpl-i.mjs            跑 ①–⑧
 *       node scripts/audit-tpl-i.mjs --no-mutate  只跑 ①–⑦
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

// i.ts 里旧做法（雾 / 尘沙）的模块会在加载时碰 document；这里给一个什么都不做的假的，只为能载入。vision 做法不碰 DOM。
const blank = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : blank()), apply: () => blank() });
globalThis.document ??= blank();
globalThis.window ??= globalThis;

const root = resolve(import.meta.dirname, '..');
const T = (p) => join(root, 'src/game/templates', p);
const fileText = (abs, ov) => ov?.[abs] ?? readFileSync(abs, 'utf8');
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')).catch((e) => { throw new Error('载入打包结果失败：' + String(e.message).slice(0, 300)); });

/** 打包（可在内存里替换某些文件的内容，故意破坏用）。 */
async function bundle(ov) {
  const entry = `
    export { templateI } from ${JSON.stringify(T('i.ts'))};
    export { ShellCamera } from ${JSON.stringify(join(root, 'src/engine/shell/camera.ts'))};
    export { checkVisionConfig, visionMinSec } from ${JSON.stringify(T('i/visionConfig.ts'))};
    export { default as dev } from ${JSON.stringify(join(root, 'src/data/chapters/dev/gen95.ts'))};`;
  const plugin = { name: 'ov', setup(b) { b.onLoad({ filter: /\.ts$/ }, (a) => (ov?.[a.path] !== undefined ? { contents: ov[a.path], loader: 'ts' } : undefined)); } };
  const r = await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, plugins: [plugin], logLevel: 'silent' });
  return load(r.outputFiles[0].text);
}

const tokenNames = new Set([...readFileSync(join(root, 'src/styles/tokens.css'), 'utf8').matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

// ---------- 假的 ShellCtx ----------
function makeCtx(M, def, act, size = [390, 844]) {
  const cam = new M.ShellCamera({ x0: -3000, y0: -3000, x1: 3000, y1: 3000 });
  cam.setViewport(size[0], size[1]);
  cam.snapTo({ x: 0, y: 0, zoom: act.camera.zoom });
  cam.locked = !!act.camera.lock;
  const verses = [];
  let seed = 12345;
  const ctx = {
    def, act, camera: cam, time: 0, actTime: 0, groupTime: 0, verses, locks: 0, vibes: 0,
    site: (at) => {
      const id = typeof at === 'string' ? at : at.site;
      const s = def.sites.find((x) => x.id === id);
      const base = !s ? { x: 0, y: 0 } : s.nearSite ? { x: s.dx, y: s.dy } : { x: 0, y: 0 };
      return { x: base.x + (at.dx ?? 0), y: base.y + (at.dy ?? 0) };
    },
    mover: () => { throw new Error('模板 I vision 不应取会动的东西'); },
    herd: () => { throw new Error('模板 I vision 不应取牧群'); },
    reveal(v) {
      if (!act.verses.includes(v)) throw new Error(`经文 ${v} 不属于本幕`);
      if (verses.includes(v)) return;
      if (verses.length && v < verses[verses.length - 1]) throw new Error(`经文 ${v} 出现次序不对`);
      verses.push(v);
    },
    rand: () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; },
    emit() {}, vibrate() { ctx.vibes++; }, lockTry() { ctx.locks++; },
  };
  return ctx;
}
const visionActs = (def) => def.acts.filter((a) => a.config?.mode === 'vision');
const step = (tpl, s, ctx, dt) => { ctx.time += dt; ctx.actTime += dt; ctx.groupTime += dt; tpl.update(s, dt, ctx); ctx.camera.update(dt); };
const inside = (h, x, y) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
const ptr = (tpl, s, ctx, kind, x, y, id = 1) => tpl.pointer(s, { kind, id, sx: x, sy: y, wx: 0, wy: 0 }, ctx);

/** 机器人：按当前热点操作（和自动通关剧本同一思路）。返回 { t, ok, why }。 */
function runBot(M, def, act, dt, label, fails, handsOffAt) {
  const tpl = M.templateI, ctx = makeCtx(M, def, act);
  const s = tpl.init(ctx, act.config);
  const minSec = M.visionMinSec(act.config.vision);
  let down = false, lastIdx = 0, wait = 0, tapHold = 0;
  const maxT = 400;
  for (let n = 0; ctx.actTime < maxT; n++) {
    const hs = tpl.hotspots(s, ctx), id = (k) => hs.find((h) => h.id === k);
    const cx = (h) => h.x + h.w / 2, cy = (h) => h.y + h.h / 2;
    const vs = s.vis;
    if (handsOffAt !== undefined && vs.idx >= handsOffAt) {
      // 手离开，什么也不做：这一步需要手，不能自己往下走
      if (down) { ptr(tpl, s, ctx, 'up', 10, 10); down = false; }
      for (let i = 0; i < 100 / dt; i++) step(tpl, s, ctx, dt);
      if (tpl.done(s) || vs.idx !== handsOffAt) fails.push(`${label}：需要按住的步骤（${handsOffAt}），手不按它也往下走了（走到 ${vs.idx}，完成 ${tpl.done(s)}）`);
      return { t: ctx.actTime, ok: true };
    }
    if (down && !((id('lift-c') && act.config.vision.stages[vs.idx]?.kind === 'lift') || id('hold') || vs.idx > lastIdx)) { ptr(tpl, s, ctx, 'up', 10, 10); down = false; }
    if (wait > 0) wait -= dt;
    else if (!down && id('lift-a') && act.config.vision.stages[vs.idx]?.kind === 'lift') { const a = id('lift-a'), c = id('lift-c'); ptr(tpl, s, ctx, 'down', cx(a), cy(a)); for (let i = 1; i <= 8; i++) { ptr(tpl, s, ctx, 'move', cx(a), cy(a) + ((cy(c) - cy(a)) * i) / 8); step(tpl, s, ctx, dt); } down = true; }
    else if (!down && id('hold')) { const h = id('hold'); ptr(tpl, s, ctx, 'down', cx(h), cy(h)); down = true; }
    else if (!down && id('turn')) { const h = id('turn'); ptr(tpl, s, ctx, 'down', cx(h), cy(h)); step(tpl, s, ctx, dt); ptr(tpl, s, ctx, 'up', cx(h), cy(h)); wait = 0.2; }
    else if (!down) { const it = hs.find((h) => h.id.startsWith('item-')); if (it) { ptr(tpl, s, ctx, 'down', cx(it), cy(it)); step(tpl, s, ctx, dt); ptr(tpl, s, ctx, 'up', cx(it), cy(it)); wait = 0.1; } }
    // 做完一个 tap 步骤时，每一项都点过
    const before = { idx: vs.idx, tapped: { ...vs.tapped }, stage: act.config.vision.stages[vs.idx] };
    step(tpl, s, ctx, dt);
    if (vs.idx > before.idx && before.stage?.kind === 'tap' && !before.stage.items.every((i) => before.tapped[i])) fails.push(`${label}：逐个点的步骤没点完就算做完了`);
    lastIdx = vs.idx;
    if (n % 7 === 0) {
      // 画一帧（假画布）：画法里有拼写 / 空值错误会当场抛
      const layer = { ctx: blank(), cam: ctx.camera, time: ctx.time, token: (nm) => (tokenNames.has(nm) ? 'x' : (() => { throw new Error('用了不存在的令牌 ' + nm); })()) };
      try { tpl.draw(s, layer, ctx); tpl.drawUnder?.(s, layer, ctx); tpl.drawMid?.(s, layer, ctx); } catch (e) { fails.push(`${label}：画一帧时抛错：${String(e.message).slice(0, 120)}`); return { t: ctx.actTime, ok: false }; }
    }
    const bad = tpl.validate(s, ctx);
    if (bad.length) { fails.push(`${label}：validate 不为空：${bad[0]}`); return { t: ctx.actTime, ok: false }; }
    if (tpl.done(s)) {
      if (down) { ptr(tpl, s, ctx, 'up', 10, 10); down = false; }
      if (ctx.actTime < minSec - 0.05) fails.push(`${label}：只用了 ${ctx.actTime.toFixed(2)} 秒就做完，配置给出的下限是 ${minSec.toFixed(2)} 秒`);
      if (ctx.verses.join() !== act.verses.join()) fails.push(`${label}：经文 ${ctx.verses.join()} ≠ 本幕 ${act.verses.join()}`);
      return { t: ctx.actTime, ok: true };
    }
    void tapHold;
  }
  fails.push(`${label}：${maxT} 秒还没做完（卡死？）`);
  return { t: maxT, ok: false };
}

// ---------- 各项检查 ----------
async function runChecks(M, ov, quiet) {
  const fails = [];
  const def = M.dev;
  const acts = visionActs(def);
  const info = [];
  if (acts.length < 6) fails.push(`开发假章 95 的 vision 幕只有 ${acts.length} 幕（应覆盖 sky / ladder / frame / gaze / days / listen 六种变体）`);

  // ① 配置检查
  for (const a of acts) {
    const bad = M.checkVisionConfig(a.config.vision, a.verses);
    if (bad.length) fails.push(`开发幕 ${a.id} 配置没过：${bad[0]}`);
    if (a.check.minSec > M.visionMinSec(a.config.vision) + 1e-6) fails.push(`开发幕 ${a.id} 的 check.minSec=${a.check.minSec} 高于配置下限 ${M.visionMinSec(a.config.vision)}`);
  }
  const base = acts.find((a) => a.id === 'frame') ?? acts[0];
  const cl = (o) => JSON.parse(JSON.stringify(o));
  const bads = [
    ['点击区小于 44px', (v) => { v.scenes[0].items[0].size = 30; }, '点击区'],
    ['第一步不是手先做', (v) => { v.stages.unshift({ kind: 'still', sec: 2 }); }, '手先做'],
    ['经文一开始就出现（at=0）', (v) => { v.stages[0].marks = [{ verse: 9, at: 0 }]; }, '手先做'],
    ['经文不属于本幕', (v) => { v.stages[0].marks = [{ verse: 99 }]; }, '不在本幕'],
    ['经文次序倒了', (v) => { v.stages[2].marks = [{ verse: 9 }]; v.stages[0].marks = [{ verse: 10 }]; }, '次序倒了'],
    ['静物种类不认识（想画使者）', (v) => { v.scenes[0].items[0].kind = 'messenger'; }, '不认识'],
    ['色值写成字面', (v) => { v.scenes[0].tone = 'night'; v.scenes[0].arc = { tokens: ['#ffcc00'] }; }, '令牌'],
    ['逐个点引用了不存在的静物', (v) => { v.stages[2].items = ['b1', 'zz']; }, '不在画面'],
    ['最短升起时间过短', (v) => { v.stages[0].liftSec = 0.4; }, 'liftSec'],
    ['步骤为空', (v) => { v.stages = []; }, '步骤'],
  ];
  for (const [name, mut, want] of bads) {
    const v = cl(base.config.vision); mut(v);
    const r = M.checkVisionConfig(v, base.verses);
    if (!r.length) fails.push(`坏配置「${name}」没有被查出来`);
    else if (!r.join('；').includes(want)) fails.push(`坏配置「${name}」报错不清楚（想含「${want}」，实际：${r[0]}）`);
  }
  // init 遇到坏配置会抛错
  {
    const v = cl(base.config.vision); v.scenes[0].items[0].size = 30;
    const ctx = makeCtx(M, def, base);
    let threw = false; try { M.templateI.init(ctx, { mode: 'vision', vision: v }); } catch (e) { threw = String(e.message).includes('配置不合法'); }
    if (!threw) fails.push('init 遇到坏配置没有抛出「配置不合法」');
  }

  // ② 机器人：三种帧率
  for (const a of acts) {
    const ts = [60, 30, 20].map((fps) => runBot(M, def, a, 1 / fps, `${a.id}@${fps}fps`, fails));
    const [t60, t30, t20] = ts.map((x) => x.t);
    if (ts.every((x) => x.ok) && Math.max(Math.abs(t30 - t60), Math.abs(t20 - t60)) > 0.45) fails.push(`${a.id}：不同帧率用时相差太大（60fps ${t60.toFixed(2)}，30fps ${t30.toFixed(2)}，20fps ${t20.toFixed(2)}）`);
    info.push(`${a.id} ${t60.toFixed(1)}s`);
  }

  // ③a 需要按住的步骤：手一松，它就不往下走
  for (const a of acts) {
    const k = a.config.vision.stages.findIndex((st) => st.kind === 'hold' || (st.kind === 'unfold' && st.start === 'hold'));
    if (k >= 0) runBot(M, def, a, 1 / 30, `${a.id}（按住的步骤手松开）`, fails, k);
  }
  // ③ 什么都不做
  for (const a of acts) {
    const ctx = makeCtx(M, def, a), s = M.templateI.init(ctx, a.config);
    for (let i = 0; i < 200 * 20; i++) step(M.templateI, s, ctx, 0.05);
    if (M.templateI.done(s)) fails.push(`${a.id}：什么都不做 200 秒也做完了（手没有先做）`);
    if (ctx.verses.length > 0 && ['lift', 'hold', 'tap', 'turn'].includes(a.config.vision.stages[0].kind)) fails.push(`${a.id}：手没动，经文已经出现 ${ctx.verses.join()}`);
  }

  // ④ 乱点
  for (const a of acts) for (const seed of [1, 2, 3]) {
    const ctx = makeCtx(M, def, a), s = M.templateI.init(ctx, a.config);
    const minSec = M.visionMinSec(a.config.vision);
    let r = seed * 7919;
    const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    let downNow = false, bad0 = null;
    for (let n = 0; n < 3000 && !bad0; n++) {
      const x = rnd() * ctx.camera.vw, y = rnd() * ctx.camera.vh, k = rnd();
      const hs = M.templateI.hotspots(s, ctx);
      const tx = hs.length && rnd() < 0.5 ? hs[Math.floor(rnd() * hs.length)] : null;
      const px = tx ? tx.x + tx.w / 2 : x, py = tx ? tx.y + tx.h / 2 : y;
      if (k < 0.3) { if (!downNow) { ptr(M.templateI, s, ctx, 'down', px, py); downNow = true; } }
      else if (k < 0.5) { if (downNow) ptr(M.templateI, s, ctx, 'move', px, py); }
      else if (k < 0.65) { if (downNow) { ptr(M.templateI, s, ctx, 'up', px, py); downNow = false; } }
      else if (k < 0.7) { if (downNow) { ptr(M.templateI, s, ctx, 'cancel', px, py); downNow = false; } }
      else step(M.templateI, s, ctx, rnd() < 0.1 ? 0.05 : 1 / 60);
      if (n % 25 === 0 || k < 0.7) { const b = M.templateI.validate(s, ctx); if (b.length) bad0 = b[0]; }
      if (!downNow && s.vis.ptr) bad0 = '手指已抬起却还有指针记录';
      if (M.templateI.done(s) && ctx.actTime < minSec - 0.05) bad0 = `乱点 ${ctx.actTime.toFixed(2)} 秒就做完，下限 ${minSec.toFixed(2)}`;
      if (M.templateI.done(s)) break;
    }
    if (bad0) fails.push(`${a.id} 乱点（种子 ${seed}）：${bad0}`);
  }

  // ⑤ 取消：往上划到一半取消
  {
    const a = acts.find((x) => x.config.vision.stages[0].kind === 'lift');
    const ctx = makeCtx(M, def, a), s = M.templateI.init(ctx, a.config), tpl = M.templateI;
    const hs = tpl.hotspots(s, ctx), A = hs.find((h) => h.id === 'lift-a'), C = hs.find((h) => h.id === 'lift-c');
    ptr(tpl, s, ctx, 'down', A.x + 28, A.y + 28);
    for (let i = 1; i <= 8; i++) { ptr(tpl, s, ctx, 'move', A.x + 28, A.y + 28 + ((C.y - A.y) * i) / 8); step(tpl, s, ctx, 1 / 60); }
    for (let i = 0; i < 30; i++) step(tpl, s, ctx, 1 / 60);
    ptr(tpl, s, ctx, 'cancel', A.x + 28, C.y + 28);
    const p0 = s.vis.p;
    for (let i = 0; i < 120; i++) step(tpl, s, ctx, 1 / 60);
    if (!(p0 > 0)) fails.push('取消检查没起作用：取消前一点进度都没有');
    if (Math.abs(s.vis.p - p0) > 1e-9) fails.push(`取消后进度还在走：${p0.toFixed(3)} → ${s.vis.p.toFixed(3)}`);
    if (s.vis.ptr || s.vis.holding) fails.push('取消后还有指针记录或按住状态');
    if (Math.abs(s.vis.target - s.vis.p) > 1e-9) fails.push('取消后目标进度残留');
    const bad = tpl.validate(s, ctx); if (bad.length) fails.push(`取消后 validate 不为空：${bad[0]}`);
  }

  // ⑥ 点击区：四种屏幕尺寸里，每一步的热点
  for (const size of [[390, 844], [320, 568], [844, 390], [768, 1024]]) for (const a of acts) {
    const ctx = makeCtx(M, def, a, size), s = M.templateI.init(ctx, a.config);
    // 走一遍：用机器人的方式不好拿每一步，这里逐步骤把状态推到那一步（直接改 idx 会绕过 enterStage，所以用真实操作）
    const seen = new Set();
    for (let n = 0; n < 60 * 120 && !M.templateI.done(s); n++) {
      const hs = M.templateI.hotspots(s, ctx);
      const key = `${s.vis.idx}:${hs.map((h) => h.id).join(',')}`;
      if (!seen.has(key)) {
        seen.add(key);
        for (const h of hs) {
          if (h.w < 44 || h.h < 44) fails.push(`${a.id} ${size.join('x')}：热点 ${h.id} 只有 ${h.w}x${h.h}，小于 44px`);
          if (h.x < 0 || h.y < 0 || h.x + h.w > size[0] + 0.5 || h.y + h.h > size[1] + 0.5) fails.push(`${a.id} ${size.join('x')}：热点 ${h.id} 超出画布`);
        }
      }
      // 简单推进：有 lift-c 就按住；有 turn / item 就点
      const id = (k) => hs.find((h) => h.id === k);
      if (!s.vis.ptr) {
        const t = id('lift-a') ?? id('hold') ?? id('turn') ?? hs.find((h) => h.id.startsWith('item-'));
        if (t) { ptr(M.templateI, s, ctx, 'down', t.x + t.w / 2, t.y + t.h / 2); if (id('lift-a')) ptr(M.templateI, s, ctx, 'move', id('lift-c').x + 28, id('lift-c').y + 28); if (!id('lift-a') && !id('hold')) { step(M.templateI, s, ctx, 1 / 60); ptr(M.templateI, s, ctx, 'up', t.x + t.w / 2, t.y + t.h / 2); } }
      } else if (!id('lift-c') && !id('hold')) ptr(M.templateI, s, ctx, 'up', 5, 5);
      step(M.templateI, s, ctx, 1 / 30);
    }
  }

  // ⑦ 源码扫描
  const dir = T('i');
  const files = [T('i.ts'), ...readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f))];
  const forbid = /angel|wing(s|ed)?\b|messenger|voice|speech|音效|配音|天使|使者|翅膀|有翼|\bnew\s+Audio|AudioContext|drawImage|drawSheet|drawStatic|new\s+Mover|\.spawn\(|facing|flipX|face\s*[:=]/i;
  const colorLit = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;
  const tokensCss = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');
  const tokenSet = new Set([...tokensCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  for (const f of files) {
    const code = fileText(f, ov).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    const name = f.slice(root.length + 1);
    const m = code.match(forbid);
    if (m) fails.push(`${name}：出现不允许的东西「${m[0]}」（模板 I 只看不造：不画人形 / 使者 / 翅膀、不发声、不自己画人和算朝向）`);
    const c = code.match(colorLit);
    if (c) fails.push(`${name}：出现字面色值「${c[0]}」（颜色只能经 layer.token 取令牌）`);
    for (const t of code.matchAll(/token\(\s*'(--[a-z0-9-]+)'\s*\)/g)) if (!tokenSet.has(t[1])) fails.push(`${name}：令牌 ${t[1]} 不在 tokens.css 里`);
  }
  for (const a of acts) for (const sc of a.config.vision.scenes) for (const t of sc.arc?.tokens ?? []) if (!tokenSet.has(t)) fails.push(`开发幕 ${a.id}：虹的令牌 ${t} 不在 tokens.css 里`);
  if (!quiet) console.log(`  [数据] vision 开发幕 ${acts.length} 幕：${info.join('、')}；扫描源码 ${files.length} 个文件`);
  return fails;
}

// ---------- 故意破坏 ----------
const V = (f) => T(`i/${f}`);
const MUTATIONS = [
  ['做完条件提前成立（往上划到一半就算完成）', V('vision.ts'), "case 'lift': return clamp01(s.p);", "case 'lift': return clamp01(s.p * 2);"],
  ['必须经过的步骤可以跳过（逐个点少点一项也算完）', V('vision.ts'), [['st.items.filter((id) => s.tapped[id]).length / st.items.length', 'st.items.filter((id) => s.tapped[id]).length / Math.max(1, st.items.length - 1)'], ["if (st.kind === 'tap' && st.items.some((id) => (s.lit[id] ?? 0) < 1)) return false;", '']]],
  ['取消后残留（抬起 / 取消后目标进度不收回）', V('vision.ts'), '  s.target = s.p;\n  s.ptr = null;', '  s.ptr = null;'],
  ['点击区小于 44px（静物默认点击区改 30）', V('visionConfig.ts'), 'export const DEFAULT_HIT = 56;', 'export const DEFAULT_HIT = 30;'],
  ['去掉升起速度上限（一划到顶）', V('vision.ts'), 'const cap = dt / st.liftSec;', 'const cap = 1;'],
  ['经文提前出现（不等步骤做到约定的完成度）', V('vision.ts'), 'if (!final && f < (m.at ?? 1)) break;', 'if (!final && false) break;'],
  ['最短阅读时间不管了（读完点一下，没到时间也翻）', V('vision.ts'), "st.kind === 'turn' && s.st >= st.dwell && p.moved < 12", "st.kind === 'turn' && p.moved < 12"],
  ['出现使者形象（源码里写进 messenger）', V('visionDraw.ts'), 'const TAU = Math.PI * 2;', 'const TAU = Math.PI * 2;\nconst messenger = 1;'],
  ['出现声音（神的声音事件）', V('vision.ts'), 'ctx.vibrate(14);', "ctx.vibrate(14); ctx.emit({ t: 'voice' });"],
  ['写死色值（令牌换成字面色）', V('visionDraw.ts'), "layer.token('--gold-soft')", "'#ffcc00'"],
  ['手没动也往下走（虹不按住也开始）', V('vision.ts'), "(st.start === 'auto' || s.holding)", '(true)'],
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
  console.error(`模板 I 自检没过（${fails.length} 条）：\n${fails.slice(0, 20).map((f) => '  - ' + f).join('\n')}`);
  process.exit(1);
}
console.log(`模板 I 自检 ok：配置检查、三种帧率通关、不动手、乱点、取消、点击区、源码扫描全过${noMutate ? '' : `；${mutOk} 项故意破坏都变红`}`);
