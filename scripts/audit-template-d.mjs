#!/usr/bin/env node
/**
 * 模板 D「选择与让出」自己的检查（纯逻辑，不开浏览器；并入 npm run audit）：
 *  A 配置检查：开发假章 94 的每一幕配置合法；十几份故意写错的配置各自给出清楚的中文报错；第 13 章幕 3 的旧写法仍合法；
 *  B 逐条行为：按住的退回与每段重按、取消后无残留、步骤不能越序、摸一下就到边（只出原句，本幕不结束）、墙拦得住、拖出路带弹回、
 *     重物只能摸到边（拖不到、第二次一点也拖不动，也不开出「交出」）；
 *  C 自动通关：开发假章 94 每一幕按 autoplay 手势在无头引擎里玩到章末（经文次序、最短用时、该动的真的动了），全程外壳 validate() 为空、点击区 ≥ 44px、经文不早于动作；
 *  D 乱点：每幕 3 个种子 × 600 次随机动作（按下 / 移动 / 抬起 / 取消 / 多指 / 快进），每次都 validate()，乱点完重玩仍能通关。
 * 用法：node scripts/audit-template-d.mjs            跑全部（出错退出码 1）
 *       node scripts/audit-template-d.mjs --mutate=名字   把源码故意改坏一处（只在内存里，磁盘文件不动）再跑，应当变红
 *       node scripts/audit-template-d.mjs --selftest        依次跑全部故意破坏，每一个都必须变红，且不破坏时必须全绿
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
// 别的模板（A / I）的模块加载时要有 document；本检查不画画，给一个什么也不做的替身
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);

/** 故意破坏：{ 名字, 文件, 原文, 改成, 说明 }。只在内存里改，磁盘文件不动。 */
export const MUTATIONS = [
  { name: 'send-before-hand', file: 'templates/d/steps.ts', from: 'const rate = !sent ? 0 : st.drive', to: 'const rate = false ? 0 : st.drive', note: '手还没碰，要派人的按住自己走完进度（派的人一步没走）' },
  { name: 'done-hotspot-gone', file: 'templates/d/steps.ts', from: 'if (!r.done || act.has(i)) return;', to: 'return;', note: '做完的步骤热点凭空消失（乱点打断后自动通关手势找不到目标，浏览器里卡死）' },
  { name: 'lite-drift', file: 'templates/dLite.ts', from: 'update: updateGive,', to: 'update: (s, dt, c) => updateGive(s, dt * 0.99, c),', note: '老入口的最小版与完整版悄悄走偏' },
  { name: 'compat-state', file: 'templates/d/giveAct.ts', from: 'get marker() { return this.gm.marker; },', to: 'get markerX() { return this.gm.marker; },', note: '第 13 章页面按旧形状读的 marker 字段没了（浏览器剧本读到 undefined）' },
  { name: 'early-done', file: 'templates/d/steps.ts', from: 'if (s.rt.every((x) => x.done)) s.timers.after', to: 'if (s.rt.some((x) => x.done)) s.timers.after', note: '「做完」条件提前成立（一步做完就算本幕做完）' },
  { name: 'skip-step', file: 'templates/d/steps.ts', from: 'if (!g) return [first];', to: 'if (!g) return s.rt.map((_, k) => k).filter((k) => !s.rt[k].done);', note: '必须经过的步骤可以跳过（后面的步骤提前可点）' },
  { name: 'cancel-residue', file: 'templates/d/steps.ts', from: "s.ptr = null;\n  if (p.kind === 'hold') { const h = s.rt[p.step]!.hold; if (h) { h.pressing = false;", to: "s.ptr = null;\n  if (p.kind === 'hold') { const h = s.rt[p.step]!.hold; if (h && up) { h.pressing = false;", note: '手指被取消（cancel）后「按住」状态残留' },
  { name: 'small-hit', file: 'templates/d/spot.ts', from: 'export const HIT_MOVER = 56;', to: 'export const HIT_MOVER = 40;', note: '点击区小于 44px' },
  { name: 'wall-leak', file: 'templates/d/steps.ts', from: 'if (hit) { T = hit; edge = true; wall = k;', to: 'if (hit) { edge = true; wall = k;', note: '墙拦不住（走进墙里）' },
  { name: 'carry-delivers', file: 'templates/d/give.ts', from: 'const allowed = this.allowed();', to: 'const allowed = 1;', note: '只能摸到边的重物被拖到了（开出另一个结局）' },
  { name: 'verse-early', file: 'templates/d/steps.ts', from: '  fire(s, ctx, st.open);\n}', to: '  fire(s, ctx, st.open); fire(s, ctx, st.close);\n}', note: '经文早于动作出现（一开始就出做完才该出的节）' },
  { name: 'pull-leak', file: 'templates/d/steps.ts', from: 'if (beyond && dd > 1e-6) {', to: 'if (false && dd > 1e-6) {', note: '「拖得动但拖不远」的东西被拖出了边界' },
  { name: 'stopat-leak', file: 'templates/d/steps.ts', from: 'if (u > cap) {', to: 'if (false && u > cap) {', note: '「走不下去」的人走过了该停的地方' },
  { name: 'corridor-leak', file: 'templates/d/steps.ts', from: 'T = { x: r.sx + ax * u2 - ay * v2, y: r.sy + ay * u2 + ax * v2 };', to: '/* 不夹 */', note: '路带夹不住（拖出带子人就跟出去）' },
];

export async function load(mut) {
  const plugin = {
    name: 'mutate',
    setup(b) {
      b.onLoad({ filter: /\.ts$/ }, (a) => {
        let text = readFileSync(a.path, 'utf8');
        if (mut && a.path.endsWith(mut.file)) {
          if (!text.includes(mut.from)) throw new Error(`故意破坏「${mut.name}」找不到要改的那段代码（模板改过了，请更新 scripts/audit-template-d.mjs 里的 MUTATIONS）`);
          text = text.replace(mut.from, mut.to);
        }
        return { contents: text, loader: 'ts' };
      });
    },
  };
  const entry = [
    ['ShellEngine', 'src/game/shell/shell'], ['validateShell', 'src/game/shell/validate'], ['TEMPLATES', 'src/game/templates/index'],
    ['checkDConfig', 'src/game/templates/d/types'], ['templateDLite', 'src/game/templates/dLite'],
  ].map(([n, p]) => `export { ${n} } from ${JSON.stringify(join(root, p))};`).join('\n')
    + `\nexport { default as dev94 } from ${JSON.stringify(join(root, 'src/data/chapters/dev/gen94'))};`
    + `\nexport { default as ch13 } from ${JSON.stringify(join(root, 'src/data/chapters/gen13'))};`;
  const out = await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, plugins: [plugin] });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
}

// ---------- 小工具 ----------
const mulberry = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export class Rig {
  constructor(M, def, startAct, seed, fails, label, templates = M.TEMPLATES) {
    this.M = M; this.def = def; this.fails = fails; this.label = label; this.events = [];
    this.e = new M.ShellEngine({ def, templates, startAct, seed, onEvent: (ev) => this.events.push(ev) });
    this.moved = new Map(); this.start = new Map();
    this.seenBad = new Set();
  }
  fail(m) { if (this.soft) { this.softFailed = m; return; } const k = `${this.label}：${m}`; if (!this.seenBad.has(k) && this.fails.length < 40) { this.seenBad.add(k); this.fails.push(k); } }
  get ts() { return this.e.templateState(); }
  get s() { return this.ts.s; }
  /** 屏幕点：hotspot:id / site:id / mover:id。 */
  at(ref) {
    const i = ref.indexOf(':'), kind = ref.slice(0, i), id = ref.slice(i + 1), e = this.e;
    if (kind === 'hotspot') { const h = e.hotspots().find((x) => x.id === id); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; }
    if (kind === 'site') { const p = e.ctxForDraw().site(id); return e.camera.toScreen(p.x, p.y); }
    if (kind === 'mover') { const m = e.movers.get(id); return m ? e.camera.toScreen(m.x, m.y) : null; }
    return null;
  }
  ev(kind, p, id = 1) { this.e.pointerEvent(kind, id, p.x, p.y); }
  /** 游戏时间走 sec 秒；每步查外壳 validate、点击区、经文不早于动作。 */
  tick(sec) {
    const e = this.e;
    for (let t = 0; t < sec - 1e-9; t += 0.04) {
      const actBefore = e.actIndex;
      e.update(Math.min(0.04, sec - t));
      for (const m of e.movers.all()) {
        const st = this.start.get(m.id) ?? (this.start.set(m.id, { x: m.x, y: m.y }), { x: m.x, y: m.y });
        this.moved.set(m.id, Math.max(this.moved.get(m.id) ?? 0, Math.hypot(m.x - st.x, m.y - st.y)));
      }
      if (e.actIndex !== actBefore) { this.start.clear(); this.moved.clear(); }
      this.check();
    }
  }
  check() {
    const e = this.e;
    for (const b of this.M.validateShell(e)) this.fail(`validate：${b}`);
    const ids = new Set();
    for (const h of e.hotspots()) {
      if (![h.x, h.y, h.w, h.h].every(Number.isFinite)) this.fail(`热点 ${h.id} 坐标不是有限数字`);
      if (h.w < 44 || h.h < 44) this.fail(`热点 ${h.id} 点击区 ${h.w}×${h.h} 小于 44px`);
      if (ids.has(h.id)) this.fail(`热点 ${h.id} 编号重复`);
      ids.add(h.id);
    }
    // 经文不早于动作：只在某一步的 close 里出现的节，那一步没做完就不该出现
    const ts = e.templateState();
    if (e.phase === 'play' && ts?.kind === 'steps') {
      const cfg = ts.s.cfg, onlyClose = new Map();
      const other = new Set();
      const add = (rs) => rs?.forEach((r) => other.add(r.verse));
      cfg.steps.forEach((st) => { add(st.open); add(st.onGrab); st.segments?.forEach((x) => add(x.reveal)); if (st.edgeVerse !== undefined) other.add(st.edgeVerse); });
      (cfg.walls ?? []).forEach((w) => w.verse !== undefined && other.add(w.verse));
      (cfg.decoys ?? []).forEach((d) => d.verse !== undefined && other.add(d.verse));
      cfg.steps.forEach((st, i) => st.close?.forEach((r) => { if (!other.has(r.verse)) onlyClose.set(r.verse, i); }));
      for (const [v, i] of onlyClose) if (e.verses.includes(v) && !ts.s.rt[i].done) this.fail(`第 ${v} 节只该在步骤 ${cfg.steps[i].id} 做完时出现，现在步骤没做完它就出现了（经文早于动作）`);
    }
  }
  /** 一笔自动通关手势；返回是否幕已结束。 */
  async gestures(list, actMaxSec = 120) {
    const e = this.e, idx = e.actIndex, t0 = e.time;
    const ended = () => e.actIndex !== idx || e.phase !== 'play';
    const need = (ref) => { const p = this.at(ref); if (p) return p; for (let i = 0; i < 40 && !ended(); i++) { this.tick(0.1); const q = this.at(ref); if (q) return q; } return null; }; // 与浏览器剧本一致：最多等 4 秒，找不到就是红
    for (const g of list) {
      if (ended()) return;
      if (g.kind === 'wait') { this.tick(g.sec); continue; }
      if (g.kind === 'tap') { const p = need(g.at); if (!p) { this.fail(`手势目标 ${g.at} 一直没出现`); return; } this.ev('down', p); this.tick(0.07); this.ev('up', p); this.tick(0.09); continue; }
      if (g.kind === 'hold') { const p = need(g.at); if (!p) { this.fail(`手势目标 ${g.at} 一直没出现`); return; } this.ev('down', p); this.tick(g.sec); this.ev('up', p); continue; }
      for (let rep = 0; rep < (g.repeat ?? 1); rep++) {
        if (ended()) return;
        if (e.time - t0 > actMaxSec) { this.fail(`重复拖动 ${actMaxSec} 秒还没做完（卡死？）`); return; }
        let a = need(g.from);
        if (!a) { if (g.advanceSec) { this.tick(g.advanceSec); continue; } this.fail(`手势目标 ${g.from} 一直没出现`); return; }
        this.ev('down', a);
        let cur = a;
        for (const ref of [...(g.via ?? []), g.to]) {
          const b = need(ref); if (!b) { this.ev('up', cur); this.fail(`手势目标 ${ref} 一直没出现（浏览器里的自动通关会卡死）`); return; }
          for (let i = 1; i <= 14; i++) { this.ev('move', { x: cur.x + ((b.x - cur.x) * i) / 14, y: cur.y + ((b.y - cur.y) * i) / 14 }); this.tick(0.014); }
          cur = b;
          if (ref !== g.to) this.tick(g.dwellSec ?? 1.5);
        }
        if (g.drop) { this.ev('up', cur); if (g.advanceSec) this.tick(g.advanceSec); continue; }
        while (!ended()) { if (e.time - t0 > actMaxSec) { this.ev('up', cur); this.fail(`拖到终点后 ${actMaxSec} 秒还没做完（卡死？）`); return; } const b = need(g.to); if (!b) { this.ev('up', cur); this.fail(`手势目标 ${g.to} 一直没出现（浏览器里的自动通关会卡死）`); return; } this.ev('move', b); this.tick(0.12); }
        this.ev('up', cur);
        break;
      }
    }
  }
  /** 按 autoplay 玩完当前幕。 */
  async playAct() {
    const e = this.e, act = e.act;
    this.tick(2); // 浏览器剧本先等镜头定住（幕内 ≥1.8 秒）才下手；这里同样先走 2 秒，免得纯逻辑比浏览器「早」
    await this.gestures(act.autoplay);
    for (let i = 0; i < 400 && e.phase === 'play'; i++) this.tick(0.1);
    if (e.phase === 'play') this.fail(`幕 ${act.id} 手势做完了，本幕却没有完成（卡死？）`);
    if (e.actTime < act.check.minSec - 1e-6) this.fail(`幕 ${act.id} 只用了 ${e.actTime.toFixed(2)} 秒，章数据要求至少 ${act.check.minSec} 秒（做完条件提前成立？）`);
    for (const id of act.check.mustMove) if ((this.moved.get(id) ?? 0) < 5) this.fail(`幕 ${act.id}：${id} 声明本幕要动，实际没动过（朝向检查会被空过）`);
    for (const v of act.verses) if (!e.verses.includes(v)) this.fail(`幕 ${act.id}：做完了经文第 ${v} 节却没出现`);
  }
}

const env = (def, act) => ({
  verses: act.verses,
  movers: new Set([...act.movers.map((m) => m.id), ...(act.herds ?? []).flatMap((h) => h.members.map((m, i) => `${h.id}-${m.species}-${i}`))]),
  siteOk: (id) => def.sites.some((s) => s.id === id) || id === 'origin',
});

// ---------- A 配置 ----------
function checkConfigs(M, fails) {
  const f = (m) => fails.push(`配置：${m}`);
  for (const act of M.dev94.acts) {
    const errs = M.checkDConfig(act.config, env(M.dev94, act));
    if (errs.length) f(`开发幕 ${act.id} 的配置应当合法，却报：${errs.join('；')}`);
  }
  const g13 = M.ch13.acts.find((a) => a.id === 'give');
  const e13 = M.checkDConfig(g13.config, env(M.ch13, g13));
  if (e13.length) f(`第 13 章幕 3 的旧写法应当仍然合法，却报：${e13.join('；')}`);
  const base = M.dev94.acts.find((a) => a.id === 'lead'), en = env(M.dev94, base);
  const mod = (fn) => { const c = JSON.parse(JSON.stringify(base.config)); fn(c); return c; };
  const bad = [
    ['没有步骤', (c) => { c.steps = []; }, 'steps 至少要有一步'],
    ['步骤 id 重复', (c) => { c.steps[1].id = 'l1'; }, 'l1 重复'],
    ['who 没声明', (c) => { c.steps[0].who = 'nobody'; }, 'nobody 没有在本幕'],
    ['经文节号不在本幕', (c) => { c.steps[1].close = [{ verse: 99 }]; }, '第 99 节不在本幕'],
    ['经文倒序', (c) => { c.steps[1].close = [{ verse: 6 }]; c.steps[0].open = [{ verse: 7 }]; }, '必须升序'],
    ['半径为 0', (c) => { c.steps[0].radius = 0; }, 'radius 必须是大于 0'],
    ['go 没写 commit', (c) => { delete c.steps[1].commit; }, '必须写 commit'],
    ['pace 倒序', (c) => { c.steps[0].pace = [[0.8, 1], [0.2, 1]]; }, 'pace 的进度必须从小到大'],
    ['站点没声明', (c) => { c.steps[0].to = { at: { site: 'nowhere' } }; }, '站点 nowhere'],
    ['墙半径负数', (c) => { c.walls[0].r = -3; }, '墙 1 的 r'],
    ['未知 kind', (c) => { c.steps[0].kind = 'swim'; }, '未知的 kind'],
    ['doneAfter 缺', (c) => { delete c.doneAfter; }, 'doneAfter'],
    ['settle 太大', (c) => { c.settle = 99; }, 'settle'],
    ['group 只有一步', (c) => { c.steps[0].group = 'x'; }, '只有一步，不成组'],
  ];
  for (const [name, fn, want] of bad) {
    const errs = M.checkDConfig(mod(fn), en);
    if (!errs.length) f(`故意写错「${name}」却没有报错`);
    else if (!errs.some((e) => e.includes(want))) f(`故意写错「${name}」报的是「${errs.join('；')}」，没有指出「${want}」`);
  }
  const gcfg = JSON.parse(JSON.stringify(g13.config));
  for (const [name, fn, want] of [
    ['让出者与接收者相同', (c) => { c.receiver = c.giver; }, '不能是同一个'],
    ['beats 倒序', (c) => { c.beats = [{ verse: 9, after: 0 }, { verse: 8, after: 1 }]; }, '严格升序'],
    ['doneAfter 比最后一节还早', (c) => { c.doneAfter = 1; }, '比最后一节出现的时刻'],
  ]) { const c = JSON.parse(JSON.stringify(gcfg)); fn(c); const errs = M.checkDConfig(c, env(M.ch13, g13)); if (!errs.some((e) => e.includes(want))) f(`让出写法故意写错「${name}」报的是「${errs.join('；')}」，没有指出「${want}」`); }
  // 引擎进入一幕时遇到坏配置：清楚地抛出
  const broken = JSON.parse(JSON.stringify(M.dev94)); broken.acts[2].config.steps[0].who = 'nobody';
  try { new M.ShellEngine({ def: broken, templates: M.TEMPLATES, startAct: 2 }); f('配置写错，进入幕时却没有抛错'); }
  catch (e) { if (!String(e.message).includes('模板 D 的配置不合法')) f(`配置写错，抛出的错不清楚：${e.message}`); }
}

// ---------- B 逐条行为 ----------
const actIdx = (def, id) => def.acts.findIndex((a) => a.id === id);
async function behaviours(M, fails) {
  const D = M.dev94;
  // 1 按住：退回、每段重按、取消后无残留
  {
    const r = new Rig(M, D, actIdx(D, 'hold'), 3, fails, '行为·按住');
    const hp = r.at('hotspot:h1'), h1 = () => hp;
    r.tick(0.3);
    r.ev('down', h1()); r.tick(0.6);
    const p1 = r.s.rt[0].hold.prog;
    if (!(p1 > 0.45 && p1 < 0.75)) r.fail(`按住 0.6 秒，进度应约 0.6，实际 ${p1.toFixed(2)}`);
    r.ev('up', h1()); r.tick(0.4);
    if (!(r.s.rt[0].hold.prog < p1 - 0.1)) r.fail('松手之后进度没有退回');
    r.ev('down', h1()); r.tick(3);
    if (r.s.rt[0].hold.seg !== 1 || r.e.verses.includes(4)) r.fail(`每段要重新按：连按 3 秒只该合上第一段，实际合上 ${r.s.rt[0].hold.seg} 段，第 4 节${r.e.verses.includes(4) ? '已' : '未'}出现`);
    if (!r.e.verses.includes(3)) r.fail('第一段合上，第 3 节应已出现');
    r.e.pointerEvent('cancel', 1, 0, 0); r.tick(0.1); // 取消
    if (r.s.rt[0].hold.pressing) r.fail('取消（cancel）之后按住的状态还残留');
    r.ev('down', h1()); r.tick(1.5); r.ev('up', h1()); r.tick(0.2);
    if (!r.s.rt[0].done || !r.e.verses.includes(4)) r.fail('第二次按满，这一步应做完并出现第 4 节');
  }
  // 2 步骤不能越序；摸一下就到边只出原句、本幕不结束
  {
    const r = new Rig(M, D, actIdx(D, 'hold'), 4, fails, '行为·越序与摸到边');
    r.tick(0.3);
    const door = r.at('site:door');
    r.ev('down', door); r.tick(0.07); r.ev('up', door); r.tick(0.3);
    if (r.s.rt[1].done || r.e.verses.includes(5)) r.fail('第一步还没做，点后面一步（门）就做完了：必须经过的一步被跳过');
    const cur = r.at('site:curtain');
    r.ev('down', cur); r.tick(0.07); r.ev('up', cur); r.tick(1.4);
    if (r.s.edges !== 1) r.fail(`摸一下不该碰的东西应记一次到边，实际 ${r.s.edges}`);
    if (!r.e.verses.includes(3)) r.fail('摸到边之后应出现经文原句（第 3 节）');
    if (r.e.phase !== 'play') r.fail('摸到边不该结束本幕');
    if (!r.events.some((x) => x.t === 'edge')) r.fail('摸到边没有发 edge 事件');
    if (r.events.some((x) => /fail|error|penalty|score/i.test(String(x.t)))) r.fail('出现了失败 / 扣分类事件');
  }
  // 3 墙拦得住；路带夹得住；松手走回；取消后无残留
  {
    const r = new Rig(M, D, actIdx(D, 'rings'), 5, fails, '行为·墙');
    r.tick(1.3);
    const ka = r.at('hotspot:ka'), rb = r.at('site:ringB'), wb = r.e.ctxForDraw().site('ringB');
    r.ev('down', ka);
    for (let i = 1; i <= 14; i++) { r.ev('move', { x: ka.x + ((rb.x - ka.x) * i) / 14, y: ka.y + ((rb.y - ka.y) * i) / 14 }); r.tick(0.05); }
    for (let t = 0; t < 6; t += 0.2) { r.ev('move', rb); r.tick(0.2); const m = r.e.movers.get('ka'); if (Math.hypot(m.x - wb.x, m.y - wb.y) < 45 - 3) r.fail(`被拖向别人的环，ka 走进了墙里（离环心 ${Math.hypot(m.x - wb.x, m.y - wb.y).toFixed(0)} < 45）`); }
    if (r.s.edges < 1) r.fail('顶着墙拖了几秒，应记到边');
    if (r.s.rt[1].done) r.fail('ka 被拖进了别人的环，却算做完');
    if (!r.events.some((x) => x.t === 'echo' || x.t === 'edge')) r.fail('摸到墙边没有任何回应事件');
    r.e.pointerEvent('cancel', 1, 0, 0); r.tick(0.2);
  }
  {
    const r = new Rig(M, D, actIdx(D, 'lead'), 6, fails, '行为·路带与松手');
    r.tick(0.3);
    const a = r.at('hotspot:l1'), far = { x: a.x - 120, y: a.y - 330 };
    const st = { ...r.e.movers.get('adam') };
    r.ev('down', a);
    for (let i = 1; i <= 10; i++) { r.ev('move', { x: a.x + ((far.x - a.x) * i) / 10, y: a.y + ((far.y - a.y) * i) / 10 }); r.tick(0.1); }
    for (let t = 0; t < 4; t += 0.2) { r.ev('move', far); r.tick(0.2); }
    if (r.s.edges < 1) r.fail('把人拖出路带并顶着，应记到边');
    r.ev('up', far); r.tick(8);
    const m = r.e.movers.get('adam');
    if (Math.hypot(m.x - st.x, m.y - st.y) > 3) r.fail(`松手之后（onRelease: back）人应走回起点，实际离起点 ${Math.hypot(m.x - st.x, m.y - st.y).toFixed(1)}`);
    r.ev('down', r.at('hotspot:l1')); r.tick(0.3); r.e.pointerEvent('cancel', 1, 0, 0); r.tick(0.2);
    if (r.s.rt[0].lead.mode === 'drag') r.fail('取消之后「在被拖」的状态还残留');
  }
  // 3b 拖得动但拖不远（pull）与「拖一道线」（tap.drag）
  {
    const r = new Rig(M, D, actIdx(D, 'hold'), 8, fails, '行为·拉不远');
    r.tick(0.3);
    const a = r.at('hotspot:h1'), home = { ...r.e.movers.get('speaker') };
    r.ev('down', a);
    for (let i = 1; i <= 10; i++) { r.ev('move', { x: a.x + 8 * i, y: a.y - 22 * i }); r.tick(0.1); }
    for (let t = 0; t < 3; t += 0.2) { r.ev('move', { x: a.x + 80, y: a.y - 220 }); r.tick(0.2); }
    const m = r.e.movers.get('speaker');
    if (Math.hypot(m.x - home.x, m.y - home.y) > 45 + 3) r.fail(`被拉的人离原位 ${Math.hypot(m.x - home.x, m.y - home.y).toFixed(0)}，最多只能 45`);
    if (Math.hypot(m.x - home.x, m.y - home.y) < 20) r.fail('被拉的人应当跟着手指走出一段');
    if (r.s.edges < 1) r.fail('顶着边拉了几秒，应记到边');
    if (r.s.rt[0].hold.pressing) r.fail('拉开以后不该还算「按住」');
    r.ev('up', a); r.tick(6);
    if (Math.hypot(m.x - home.x, m.y - home.y) > 3) r.fail('松手之后被拉的人应走回原位');
  }
  {
    const r = new Rig(M, D, actIdx(D, 'tap'), 9, fails, '行为·拖一道线');
    r.tick(0.3);
    const a = r.at('hotspot:t_door');
    for (let k = 0; k < 3; k++) { r.ev('down', a); for (let i = 1; i <= 6; i++) { r.ev('move', { x: a.x + 10 * i, y: a.y + 40 * i }); r.tick(0.05); } r.ev('up', { x: a.x + 60, y: a.y + 240 }); r.tick(0.1); }
    if (r.s.rt[0].tapSent) r.fail('没拖到她那里，不该算数');
    if (r.s.edges !== 1) r.fail(`落空 3 次应出一次原句（记 1 次到边），实际 ${r.s.edges}`);
    r.tick(1.2);
    const maid = r.at('mover:maid');
    r.ev('down', a); for (let i = 1; i <= 8; i++) { r.ev('move', { x: a.x + ((maid.x - a.x) * i) / 8, y: a.y + ((maid.y - a.y) * i) / 8 }); r.tick(0.05); }
    r.ev('up', maid); r.tick(0.2);
    if (!r.s.rt[0].tapSent) r.fail('拖到她那里以后应派她走过来');
    r.tick(6);
    if (!r.s.rt[0].done) r.fail('她走到以后这一步应做完');
  }
  // 3c 憋不住（drive）、派人（hold.send）、走不下去（stopAt）
  { // 手永远先做：没碰过，进度不走、人不派、不自己做完（浏览器剧本先等镜头定住再下手，曾因此把派人那步空过）
    const r = new Rig(M, D, actIdx(D, 'limit'), 9, fails, '行为·不碰就不动');
    r.tick(8);
    if (r.s.rt[0].done || r.s.rt[0].hold.prog > 0) r.fail('没碰过「按住」的步骤，进度不该走、更不该自己做完');
    if ((r.moved.get('friend') ?? 0) > 1) r.fail('没碰过，派的人不该自己走');
  }
  {
    const r = new Rig(M, D, actIdx(D, 'limit'), 10, fails, '行为·憋不住与走不下去');
    r.tick(0.3);
    const a = r.at('hotspot:k1');
    const before = r.s.rt[0].hold.prog;
    r.ev('down', a); r.tick(0.8);
    const pressed = r.s.rt[0].hold.prog - before;
    const mid = r.s.rt[0].hold.prog;
    r.ev('up', a); r.tick(0.4);
    const after = r.s.rt[0].hold.prog - mid;
    if (!(pressed > 0.6 && pressed < 1.0)) r.fail(`按着 0.8 秒，进度应约 0.8，实际 ${pressed.toFixed(2)}`);
    if (!(after > 0.55 && after < 0.9)) r.fail(`松手后 0.4 秒应走得更快（约 +0.72），实际 ${after.toFixed(2)}`);
    r.tick(2);
    if (!r.s.rt[0].done) r.fail('不管按不按，憋不住的这一步最终都应做完');
    if (!r.e.verses.includes(16)) r.fail('憋不住崩开以后应出现第 16 节');
    if ((r.moved.get('friend') ?? 0) < 20) r.fail('按住的时候派的人应当自己走过来');
    r.tick(1);
    const w = r.e.movers.get('walker'), st = { x: w.x, y: w.y }, far = r.e.ctxForDraw().site('far');
    const k2 = r.at('hotspot:k2'), fs = r.e.camera.toScreen(far.x, far.y);
    r.ev('down', k2);
    for (let i = 1; i <= 14; i++) { r.ev('move', { x: k2.x + ((fs.x - k2.x) * i) / 14, y: k2.y + ((fs.y - k2.y) * i) / 14 }); r.tick(0.05); }
    for (let t = 0; t < 5 && !r.s.rt[1].done; t += 0.2) { r.ev('move', fs); r.tick(0.2); }
    const L = Math.hypot(far.x - st.x, far.y - st.y), got = Math.hypot(w.x - st.x, w.y - st.y) / L;
    if (got > 0.5) r.fail(`走不下去的人走到了全程的 ${(got * 100).toFixed(0)}%，应停在四成左右`);
    if (!r.s.rt[1].done) r.fail('顶着边几秒，这一步应做完（摸到边）');
    if (!r.e.verses.includes(17) && r.e.phase === 'play') r.tick(1.2);
    if (!r.e.verses.includes(17)) r.fail('摸到边之后应出现第 17 节原句');
    r.ev('up', fs);
  }
  // 4 重物只能摸到边：拖不到、第二次一点也拖不动、不开出「交出」
  {
    const r = new Rig(M, D, actIdx(D, 'carry'), 7, fails, '行为·重物摸到边');
    r.tick(0.3);
    const home = r.at('hotspot:c1'), to = r.at('hotspot:c1.to'), carry = () => r.s.rt[0].carry;
    let maxProg = 0;
    const drag = (sec) => { r.ev('down', r.at('hotspot:c1')); for (let t = 0; t < sec; t += 0.1) { r.ev('move', to); r.tick(0.1); const m = carry().marker, sc = r.e.camera.toScreen(m.x, m.y); maxProg = Math.max(maxProg, ((sc.x - home.x) * (to.x - home.x) + (sc.y - home.y) * (to.y - home.y)) / Math.max(1, (to.x - home.x) ** 2 + (to.y - home.y) ** 2)); } r.ev('up', to); };
    drag(4);
    if (carry().delivered) r.fail('只能摸到边的重物被拖到了接收者身上（开出了另一个结局）');
    if (maxProg > 0.5) r.fail(`第一次尝试拖到了全程的 ${(maxProg * 100).toFixed(0)}%，应被拉在三成附近`);
    if (carry().attempts < 1) r.fail('拖到边以后重物没有回弹');
    r.tick(2);
    maxProg = 0; drag(3);
    if (maxProg > 0.12) r.fail(`第二次尝试应一点也拖不动，实际拖到了 ${(maxProg * 100).toFixed(0)}%`);
    r.tick(2.5);
    if (carry().delivered) r.fail('第二次尝试之后重物竟被交出');
    if (!r.s.rt[0].done) r.fail('尝试用尽之后这一步应做完');
    if (!r.e.verses.includes(12)) r.fail('摸到边之后应出现原句（第 12 节）');
  }
}

// ---------- C 自动通关 / D 乱点 ----------
async function autoplays(M, fails) {
  const D = M.dev94;
  const r = new Rig(M, D, 0, 1, fails, '通关');
  for (let i = 0; i < D.acts.length; i++) {
    r.label = `通关·幕 ${D.acts[i].id}`;
    await r.playAct();
    if (i < D.acts.length - 1) { if (r.e.phase !== 'between') r.fail('做完应进入幕间'); r.e.action(); r.tick(0.1); }
  }
  if (r.e.phase !== 'end') fails.push('通关：最后一幕做完应进入章末');
  // 第 13 章幕 3「让出」的旧写法：同一份引擎里玩一遍
  const g = new Rig(M, M.ch13, actIdx(M.ch13, 'give'), 1, fails, '通关·第13章幕3让出');
  // 第 13 章页面与 QA 钩子按旧形状读模板状态（ch13Compat / ch13Qa / ch13-play 剧本）：step、marker 及其各字段、热点 marker 不能丢，只能加
  const compat = (when) => {
    const ts = g.ts, m = ts?.marker;
    const want = when === 'start' ? 'give' : 'given';
    if (ts?.step !== want) g.fail(`第 13 章旧形状：${when} 时 templateState().step 应是 ${want}，实际 ${ts?.step}`);
    for (const k of ['mode', 'x', 'y', 'strain', 'held', 'gaveAfter', 'landT']) if (typeof m?.[k] !== 'number' && !(k === 'mode' && typeof m?.[k] === 'string')) g.fail(`第 13 章旧形状：${when} 时 marker.${k} 应有值（剧本会对它 toFixed / 比较），实际 ${m?.[k]}`);
    if (!('finger' in (m ?? {}))) g.fail(`第 13 章旧形状：${when} 时 marker.finger 字段丢了`);
  };
  g.tick(0.3); compat('start');
  if (!g.e.hotspots().some((h) => h.id === 'marker')) g.fail('第 13 章旧形状：幕 3 开场没有热点 marker（ch13 剧本按它起手）');
  await g.playAct();
  compat('end');
  // 第 13 章老入口只带最小版（dLite）：同一幕同样的手势，最小版与完整版逐项一致（经文、时间、标记、事件）
  const lite = new Rig(M, M.ch13, actIdx(M.ch13, 'give'), 1, fails, '通关·第13章幕3（最小版 dLite）', { D: M.templateDLite });
  lite.tick(0.3);
  await lite.playAct();
  const sig = (r) => JSON.stringify({ v: r.e.verses, t: +r.e.time.toFixed(3), m: r.ts.marker, ev: r.events.map((x) => x.t) });
  if (sig(lite) !== sig(g)) g.fail(`第 13 章幕 3：最小版 dLite 与完整版 D 玩出来不一致（老入口与线上其它页面会不同步）：${sig(lite).slice(0, 120)} ≠ ${sig(g).slice(0, 120)}`);
  const steps13 = JSON.parse(JSON.stringify(M.dev94.acts[1]));
  try { new M.ShellEngine({ def: { ...M.dev94, acts: [steps13] }, templates: { D: M.templateDLite }, startAct: 0, seed: 1, onEvent: () => {} }); g.fail('最小版 dLite 碰到分步写法应当明确报错，却没有'); } catch (e) { if (!String(e.message).includes('最小版')) g.fail(`最小版碰到分步写法的报错不清楚：${e.message}`); }
}

async function chaos(M, fails) {
  const D = M.dev94;
  for (let ai = 0; ai < D.acts.length; ai++) {
    for (const seed of [11, 22, 33]) {
      const rnd = mulberry(seed * 977 + ai);
      const r = new Rig(M, D, ai, seed, fails, `乱点·幕 ${D.acts[ai].id}#${seed}`);
      const pick = (a) => a[Math.floor(rnd() * a.length)];
      let down = new Set(), last = { x: 200, y: 300 }, attempts = 0, solved = 0; const notes = new Set();
      for (let n = 0; n < 600; n++) {
        const hs = r.e.hotspots();
        const near = () => { const h = hs.length ? pick(hs) : null; return h && rnd() < 0.75 ? { x: h.x + h.w / 2 + (rnd() - 0.5) * 50, y: h.y + h.h / 2 + (rnd() - 0.5) * 50 } : { x: rnd() * 390, y: 60 + rnd() * 600 }; };
        const op = rnd();
        if (op < 0.26) { last = near(); const id = rnd() < 0.15 ? 2 : 1; r.ev('down', last, id); down.add(id); }
        else if (op < 0.62) { last = { x: last.x + (rnd() - 0.5) * 160, y: last.y + (rnd() - 0.5) * 160 }; if (rnd() < 0.3) last = near(); r.ev('move', last, pick([1, 1, 1, 2])); }
        else if (op < 0.80) { r.ev('up', last, pick([1, 1, 2])); down = new Set(); }
        else if (op < 0.86) { r.ev('cancel', last, pick([1, 2])); down = new Set(); }
        else if (op < 0.93) r.tick(0.5 + rnd() * 3);
        else if (op < 0.96) r.tick(6 + rnd() * 10);
        r.tick(0.03 + rnd() * 0.25);
        if (r.e.phase !== 'play') { if (r.e.actIndex < D.acts.length - 1) r.e.action(); else break; if (r.e.actIndex !== ai) break; }
        if (n % 50 === 0) r.check();
        // 乱点之后「做完本幕」（浏览器 chaos-all 的 solve 动作）：手指先全抬起，再按章数据的自动通关手势玩；做不到的原因要能说清
        if (n % 100 === 99 && r.e.phase === 'play' && r.e.actIndex === ai) {
          for (const id of [1, 2]) r.e.pointerEvent('up', id, last.x, last.y);
          down = new Set(); r.soft = true; r.softFailed = null;
          const before = r.e.actIndex; await r.gestures(r.e.act.autoplay, 30);
          for (let i = 0; i < 40 && r.e.phase === 'play' && r.e.actIndex === before; i++) r.tick(0.1);
          r.soft = false; attempts++;
          if (r.e.actIndex !== before || r.e.phase !== 'play') solved++; else notes.add(r.softFailed ?? '手势做完了本幕仍没完成');
        }
      }
      r.ev('up', last); r.e.pointerEvent('cancel', 1, 0, 0); r.tick(0.1);
      if (attempts && !solved) r.fail(`乱点中途 ${attempts} 次「做完本幕」一次都没做成（浏览器 chaos-all 会走不到幕间）：${[...notes].join('；').slice(0, 160)}`);
      if (process.env.D_VERBOSE) console.log(`幕 ${D.acts[ai].id}#${seed}：乱点中途做完本幕 ${solved}/${attempts}`, [...notes].join('；').slice(0, 200));
      if (r.e.pointer !== null) r.fail('乱点之后手指有残留（外壳）');
      // 乱点完重玩，仍能通关
      r.e.restart(ai); r.tick(0.1);
      await r.playAct();
    }
  }
}

export async function runAll(mut) {
  const fails = [];
  let M;
  try { M = await load(mut); } catch (e) { return [`装配失败：${e.message}`]; }
  const guard = async (name, fn) => { try { await fn(M, fails); } catch (e) { fails.push(`${name} 抛错：${e.stack?.split('\n').slice(0, 3).join(' | ') ?? e}`); } };
  await guard('A 配置', async (m, f) => checkConfigs(m, f));
  await guard('B 行为', behaviours);
  await guard('C 通关', autoplays);
  await guard('D 乱点', chaos);
  return fails;
}

const main = async () => {
  const sel = arg('mutate');
  if (process.argv.includes('--selftest')) {
    const clean = await runAll(null);
    let ok = clean.length === 0;
    console.log(clean.length ? `✗ 不破坏时就有 ${clean.length} 处红：\n  ${clean.slice(0, 5).join('\n  ')}` : '✓ 不破坏：全绿');
    for (const m of MUTATIONS) {
      const r = await runAll(m);
      if (r[0]?.startsWith('装配失败')) { console.log(`✗ 破坏「${m.name}」没能装配（改的那段代码找不到）：${r[0].slice(0, 100)}`); ok = false; continue; }
      console.log(r.length ? `✓ 破坏「${m.name}」（${m.note}）→ 变红 ${r.length} 处，例：${r[0].slice(0, 90)}` : `✗ 破坏「${m.name}」（${m.note}）→ 仍然全绿，这条检查拦不住它`);
      if (!r.length) ok = false;
    }
    process.exit(ok ? 0 : 1);
  }
  const mut = sel ? MUTATIONS.find((m) => m.name === sel) : null;
  if (sel && !mut) { console.error(`没有这个故意破坏：${sel}（可选：${MUTATIONS.map((m) => m.name).join('、')}）`); process.exit(2); }
  const fails = await runAll(mut);
  if (fails.length) { console.error(`模板 D 检查没过（${fails.length} 处${mut ? `，已故意破坏「${mut.name}」` : ''}）：\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
  console.log('模板 D 检查 ok：配置、逐条行为、开发假章 94 七幕自动通关、乱点 18 轮（每轮 600 次）');
};
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('audit-template-d.mjs')) await main();
