#!/usr/bin/env node
/**
 * 模板 C「建造与立记」自检（纯逻辑，不开浏览器；并入 npm run audit）：
 *  ① 配置检查：所有章数据里用到模板 C 的幕（含开发假章 93）配置都合法；一批故意写坏的配置各自给出清楚的中文报错；
 *  ② 逐幕自动通关：外壳引擎（真的 ShellEngine）+ 章数据的 autoplay 手势，由假手指一笔一笔执行；全程每 0.04 秒 validateShell()（含模板 validate）必须为空；
 *     经文次序对、手先做经文后出、每幕用时 ≥ minSec、mustMove 的人真的动过、点击区全程 ≥ 44 像素；
 *  ③ 行为：次序不对点了没反应（画面静一下）、取消 / 抬起没有残留、按住松手各按 release 退回、试着做数够了才走完、闲着不会自己推进；
 *  ④ 乱点：每幕 3 个种子 × 400 次随机动作（按下 / 移动 / 抬起 / 取消 / 第二根手指 / 推进时间），每 10 次 validate，乱完重玩一遍能通关；
 *  ⑤ 源码门禁：模板 C 源码里没有失败 / 重试 / 扣分字眼、没有神的形象字眼、没有字面色值、没有 Emoji、没有自己 new Mover / 直接画精灵；
 *  ⑥ 故意破坏：对模板源码打 8 个补丁（做完条件提前、必经的一步可跳过、取消后残留、点击区缩小、经文提前出现、配置检查关掉、失败字眼放行、必经一步被跳），
 *     每个补丁都必须让上面的检查变红；补丁只在内存里打，不改文件。
 *   node scripts/audit-template-c.mjs            全部（并入 audit）
 *   node scripts/audit-template-c.mjs --no-mutate 只跑 ①–⑤
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, transform } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const NO_MUTATE = process.argv.includes('--no-mutate');
const ENTRY = `
import { ShellEngine } from './src/game/shell/shell.ts';
import { validateShell } from './src/game/shell/validate.ts';
import { validateConfig } from './src/game/templates/c/config.ts';
import { HIT, QUIET, partsOf, templateC } from './src/game/templates/c.ts';
const TEMPLATES = { C: templateC };
import def from './src/data/chapters/dev/gen93.ts';
export { ShellEngine, validateShell, TEMPLATES, validateConfig, HIT, QUIET, partsOf, def };
`;

/** 在内存里给模板 C 源码打补丁（find 必须恰好命中一次，否则补丁本身有误）。 */
async function bundle(patches = []) {
  const r = await build({
    stdin: { contents: ENTRY, resolveDir: root, loader: 'ts', sourcefile: 'entry.ts' },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    plugins: [{
      name: 'mutate',
      setup(b) {
        b.onLoad({ filter: /templates[\\/]c(?:[\\/][^\\/]+)?\.ts$/ }, (a) => {
          let src = readFileSync(a.path, 'utf8');
          for (const p of patches) {
            if (!a.path.endsWith(p.file)) continue;
            const n = src.split(p.find).length - 1;
            if (n !== 1) throw new Error(`补丁「${p.name}」在 ${p.file} 里命中 ${n} 次（应为 1 次）`);
            src = src.replace(p.find, () => p.to);
          }
          return { contents: src, loader: 'ts' };
        });
      },
    }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64') + '#' + Math.random());
}

// ---------- 假手指 ----------
function robot(B, seed, actIdx) {
  const eng = new B.ShellEngine({ def: B.def, templates: B.TEMPLATES, seed, startAct: actIdx });
  const R = { eng, bad: [], touched: false, moved: {}, last: {}, minHit: 1e9, idx: actIdx };
  const note = (m) => { if (R.bad.length < 8) R.bad.push(`幕 ${B.def.acts[R.idx].id}：${m}`); };
  R.note = note;
  const sample = () => {
    const v = B.validateShell(eng);
    if (v.length) note(`validate：${v[0]}`);
    if (eng.actIndex === R.idx && eng.phase === 'play') for (const h of eng.hotspots()) { R.minHit = Math.min(R.minHit, h.w, h.h); if (h.w < 44 || h.h < 44) note(`点击区 ${h.id} 只有 ${h.w}×${h.h}，小于 44 像素`); }
    const av = B.def.acts[R.idx].verses;
    if (!R.touched && eng.actIndex === R.idx && eng.verses.some((x) => av.includes(x))) note(`玩家还没动手，经文 ${eng.verses.filter((x) => av.includes(x)).join(',')} 就出现了`);
    for (const m of eng.moverList()) { const l = R.last[m.id]; if (l) R.moved[m.id] = (R.moved[m.id] ?? 0) + Math.hypot(m.x - l[0], m.y - l[1]); R.last[m.id] = [m.x, m.y]; }
  };
  R.step = (sec) => { for (let t = 0; t < sec - 1e-9; t += 0.04) { eng.update(Math.min(0.04, sec - t)); sample(); } if (sec <= 0) sample(); };
  R.ev = (kind, id, x, y) => { if (kind === 'down') R.touched = true; eng.pointerEvent(kind, id, x, y); sample(); };
  R.target = (ref) => {
    const i = ref.indexOf(':'), k = ref.slice(0, i), id = ref.slice(i + 1);
    if (k === 'hotspot') { const h = eng.hotspots().find((x) => x.id === id); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; }
    if (k === 'site') { const p = eng.ctxForDraw().site(id); return eng.camera.toScreen(p.x, p.y); }
    if (k === 'mover') { const m = eng.movers.get(id); return m ? eng.camera.toScreen(m.x, m.y) : null; }
    return null;
  };
  R.wait = (ref, maxSec = 6) => { for (let t = 0; t < maxSec; t += 0.1) { const p = R.target(ref); if (p) return p; R.step(0.1); } throw new Error(`幕 ${B.def.acts[R.idx].id}：手势目标 ${ref} 一直没出现（卡死？）`); };
  R.ended = () => eng.actIndex !== R.idx || eng.phase !== 'play';
  R.gestures = (gs) => {
    for (const g of gs) {
      if (R.ended()) return;
      if (g.kind === 'wait') { R.step(g.sec); continue; }
      if (g.kind === 'tap') { const p = R.wait(g.at); R.ev('down', 1, p.x, p.y); R.step(0.07); R.ev('up', 1, p.x, p.y); R.step(0.09); continue; }
      if (g.kind === 'hold') { const p = R.wait(g.at); R.ev('down', 1, p.x, p.y); R.step(g.sec); R.ev('up', 1, p.x, p.y); continue; }
      for (let rep = 0; rep < (g.repeat ?? 1); rep++) {
        if (R.ended()) return;
        let cur = R.wait(g.from);
        R.ev('down', 1, cur.x, cur.y);
        for (const ref of [...(g.via ?? []), g.to]) {
          const b = R.wait(ref);
          for (let i = 1; i <= 14; i++) { R.ev('move', 1, cur.x + ((b.x - cur.x) * i) / 14, cur.y + ((b.y - cur.y) * i) / 14); R.step(0.014); }
          cur = b;
          if (ref !== g.to) R.step(g.dwellSec ?? 1.5);
        }
        if (g.drop) { R.ev('up', 1, cur.x, cur.y); R.step(0.05); continue; }
        for (let t = 0; !R.ended(); t += 0.12) { if (t > 120) throw new Error(`幕 ${B.def.acts[R.idx].id}：拖到终点后 120 秒还没做完`); const b = R.wait(g.to); R.ev('move', 1, b.x, b.y); R.step(0.12); }
        R.ev('up', 1, cur.x, cur.y);
        break;
      }
    }
  };
  return R;
}

/** 从某一幕自动通关到幕做完。 */
function playAct(B, seed, actIdx, fails) {
  const R = robot(B, seed, actIdx), a = B.def.acts[actIdx], w = `幕 ${a.id}`;
  try {
    R.gestures(a.autoplay);
    R.step(1.2);
    if (R.eng.phase === 'play' && R.eng.actIndex === actIdx) { fails.push(`${w}：手势做完了本幕却没完成（卡死？）${JSON.stringify(R.eng.tpl.snapshot(R.eng.ts))}`); return R; }
    if (R.eng.actTime < a.check.minSec - 1e-6) fails.push(`${w}：只用了 ${R.eng.actTime.toFixed(2)} 秒，章数据要求至少 ${a.check.minSec} 秒（被跳过了？）`);
    if (R.eng.verses.filter((v) => a.verses.includes(v)).join() !== a.verses.join()) fails.push(`${w}：经文 ${R.eng.verses.join()} ≠ 本幕 ${a.verses.join()}`);
    for (const id of a.check.mustMove) if (!((R.moved[id] ?? 0) > 5)) fails.push(`${w}：${id} 声明要动，却没动过`);
  } catch (e) { fails.push(`${w}：${e.message}`); }
  for (const m of R.bad) fails.push(m);
  return R;
}

const snap = (R) => R.eng.tpl.snapshot(R.eng.ts);
const mulberry = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function suite(B, loadReal) {
  const fails = [];
  const guard = (name, fn) => { try { fn(); } catch (e) { fails.push(`${name}：检查运行出错：${e.message}`); } };
  const def = B.def;
  const idx = (id) => def.acts.findIndex((a) => a.id === id);

  // ① 配置检查：假章每幕合法；故意写坏的配置各给清楚的报错
  for (const a of def.acts) { const v = B.validateConfig(a.config, a); if (v.length) fails.push(`配置：幕 ${a.id}：${v.join('；')}`); }
  for (const c of loadReal) for (const a of c.acts) if (a.template === 'C') { const v = B.validateConfig(a.config, a); if (v.length) fails.push(`配置：第 ${c.id} 章幕 ${a.id}：${v.join('；')}`); }
  const base = def.acts[idx('altar-carry')], clone = () => JSON.parse(JSON.stringify(base.config));
  const badCases = [
    ['没有步骤', (c) => { c.steps = []; }, /至少要有一步/],
    ['步骤种类写错', (c) => { c.steps[0].kind = 'dig'; }, /kind 要写/],
    ['东西样子写错', (c) => { c.build.kind = 'castle'; }, /build\.kind/],
    ['块数超过 parts', (c) => { c.build.parts = 3; }, /一共要放 4 块/],
    ['经文不在本幕', (c) => { c.steps[0].reveal = { verse: 9 }; }, /不在本幕 verses/],
    ['经文次序倒了', (c) => { c.steps[0].reveal = { verse: 2 }; c.steps[1].reveal = { verse: 1 }; }, /次序不对/],
    ['提示条写了失败', (c) => { c.steps[0].hint = '失败了，再试一次'; }, /失败 \/ 重来类字眼/],
    ['提示条写了天使', (c) => { c.steps[1].hint = '天使来了'; }, /失败 \/ 重来类字眼/],
    ['from 个数对不上 count', (c) => { c.steps[0].from = c.steps[0].from.slice(0, 2); }, /from 给了 2 个位置/],
    ['驴不在 movers 里', (c) => { c.steps[0].from = [{ mover: 'ghost' }, { mover: 'ghost' }, { mover: 'ghost' }, { mover: 'ghost' }]; }, /不是本幕 movers 里声明过的/],
    ['速度是负数', (c) => { c.steps[0].speed = -3; }, /speed 要在/],
    ['步 id 重复', (c) => { c.steps[1].id = c.steps[0].id; }, /步 id 缺失或重复/],
  ];
  for (const [name, mut, re] of badCases) {
    const c = clone(); mut(c);
    const v = B.validateConfig(c, base);
    if (!v.some((m) => re.test(m))) fails.push(`配置检查没认出「${name}」（应报 ${re}，实际：${v.join('；') || '无'}）`);
  }
  {
    const c = clone(); c.steps[0].to = { site: 'nowhere' };
    const R = robot(B, 1, 0);
    let msg = '';
    try { const tpl = R.eng.tpl; tpl.init(R.eng.ctxForDraw(), { ...c, build: { ...c.build } }); msg = '没抛错'; } catch (e) { msg = e.message; }
    if (!/模板 C 配置有误.*nowhere/s.test(msg)) fails.push(`位置写了没声明的站点，应抛「模板 C 配置有误……nowhere」，实际：${msg}`);
    const c2 = clone(); c2.steps = [];
    let m2 = '没抛错';
    try { R.eng.tpl.init(R.eng.ctxForDraw(), c2); } catch (e) { m2 = e.message; }
    if (!/模板 C 配置有误/.test(m2)) fails.push(`空配置 init 应抛「模板 C 配置有误」，实际：${m2}`);
  }

  // ② 逐幕自动通关（每幕 2 个种子）
  for (let i = 0; i < def.acts.length; i++) for (const seed of [1, 2]) playAct(B, seed, i, fails);
  { // 整章一口气（幕间点继续）
    const R = robot(B, 3, 0);
    for (let i = 0; i < def.acts.length; i++) {
      R.idx = i; R.touched = false; R.gestures(def.acts[i].autoplay); R.step(1.2);
      if (R.eng.phase === 'play') { fails.push(`整章：幕 ${def.acts[i].id} 没做完`); break; }
      if (i < def.acts.length - 1) { R.eng.action(); R.step(0.1); }
    }
    if (R.eng.phase !== 'end') fails.push(`整章：最后应是章末，实际 ${R.eng.phase}`);
    if (!R.eng.ledger.isDone(def.id)) fails.push('整章：章末台账没有记');
    for (const m of R.bad) fails.push(m);
  }

  // ③ 行为
  guard('次序不对', () => { // 次序不对：先点最上面一层，没有反应、画面静一下；静完再依次点能通
    const ia = idx('ark-build'), R = robot(B, 1, ia);
    R.step(2);
    const t2 = R.target('hotspot:t2');
    R.ev('down', 1, t2.x, t2.y); R.step(0.05); R.ev('up', 1, t2.x, t2.y);
    const s = snap(R);
    if (s.parts !== 0 || !(s.quiet > 0)) fails.push(`次序不对的点按应当没有反应并静一下（parts=${s.parts} quiet=${s.quiet}）`);
    if (s.p[0] !== 0) fails.push('次序不对的点按不该有进度');
    R.step(B.QUIET + 0.1);
    R.gestures(def.acts[ia].autoplay.slice(0, 3));
    if (snap(R).step !== 1) fails.push('静完以后依次点三层应走到下一步');
    for (const m of R.bad) fails.push(m);
  });
  guard('取消 / 圈外松手', () => { // 取消 / 圈外松手：东西不留在手上；圈内松手落进去
    const R = robot(B, 1, idx('altar-carry'));
    R.step(2);
    const it = R.target('hotspot:item'), zn = R.target('hotspot:zone');
    R.ev('down', 1, it.x, it.y); R.ev('move', 1, zn.x, zn.y); R.step(0.8); R.ev('cancel', 1, zn.x, zn.y);
    if (snap(R).items[0] === 'drag') fails.push('取消以后东西还停在「被拖着」');
    R.step(2.5);
    if (snap(R).items[0] !== 'rest' || snap(R).parts !== 0) fails.push(`取消以后东西应滑回原处（items=${snap(R).items[0]} parts=${snap(R).parts}）`);
    const it2 = R.target('hotspot:item');
    R.ev('down', 1, it2.x, it2.y); R.ev('move', 1, it2.x + 5, it2.y + 150); R.step(0.5); R.ev('up', 1, it2.x + 5, it2.y + 150); R.step(3);
    if (snap(R).parts !== 0 || snap(R).items[0] !== 'rest') fails.push('圈外松手东西应滑回原处、不算放下');
    R.gestures([def.acts[idx('altar-carry')].autoplay[0]]); R.step(2.5);
    if (snap(R).parts !== 4) fails.push(`圈内松手四块都放下后应有 4 块，实际 ${snap(R).parts}`);
    for (const m of R.bad) fails.push(m);
  });
  guard('按住松手', () => { // 按住松手：reset 退回、keep 不退
    const R = robot(B, 1, idx('altar-carry'));
    R.step(1); R.gestures([def.acts[idx('altar-carry')].autoplay[0]]); R.step(0.5);
    const h = R.wait('hotspot:hold');
    R.ev('down', 1, h.x, h.y); R.step(0.6); const mid = snap(R).p[1]; R.ev('up', 1, h.x, h.y);
    if (!(mid > 0.2)) fails.push(`按住 0.6 秒后进度应有，实际 ${mid}`);
    R.step(1.2);
    if (snap(R).p[1] !== 0) fails.push(`release=reset 的按住松手后应退回起点，实际 ${snap(R).p[1]}`);
    const K = robot(B, 1, idx('altar-hold'));
    K.step(1); const hk = K.target('hotspot:hold');
    K.ev('down', 1, hk.x, hk.y); K.step(0.8); K.ev('up', 1, hk.x, hk.y); const kept = snap(K).p[0]; K.step(1.5);
    if (!(kept > 0.1) || Math.abs(snap(K).p[0] - kept) > 1e-6) fails.push(`release=keep 的按住松手后进度应保持（${kept} → ${snap(K).p[0]}）`);
    if (snap(K).parts <= 0) fails.push('按住垒坛应随进度一块块长出来');
    for (const m of [...R.bad, ...K.bad]) fails.push(m);
  });
  guard('试着做', () => { // 试着做：拖得不够远不算一次；够了三次才走完，之前没有经文
    const R = robot(B, 1, idx('tower-bricks'));
    R.gestures(def.acts[idx('tower-bricks')].autoplay.slice(0, 3)); R.step(2.5);
    if (snap(R).kind !== 'try') { fails.push('试着做：前三步做完应轮到「试着做」'); }
    else {
      const it = R.target('hotspot:item');
      R.ev('down', 1, it.x, it.y); R.ev('move', 1, it.x + 3, it.y + 3); R.step(0.2); R.ev('up', 1, it.x + 3, it.y + 3); R.step(1);
      if (snap(R).p[3] !== 0) fails.push('试着做：几乎没拖动不该算一次');
      R.gestures([def.acts[idx('tower-bricks')].autoplay[3]]);
    }
    R.step(1.2);
    if (R.eng.phase === 'play') fails.push('试着做：三次之后应走完');
    for (const m of R.bad) fails.push(m);
  });
  guard('闲着 60 秒', () => { // 闲着 60 秒：不自己推进、不出经文、不立东西
    const R = robot(B, 1, idx('altar-carry'));
    R.step(60);
    if (R.eng.phase !== 'play' || R.eng.verses.length || snap(R).parts !== 0) fails.push('闲着不动 60 秒，本幕不该自己推进或出经文');
    for (const m of R.bad) fails.push(m);
  });

  guard('跟着前沿在中间', () => { // follow 不是最后一步时也能走过（前沿走完手指抬起，后面还有「手放开」）
    const ia = idx('ark-build'), a = def.acts[ia];
    const d2 = JSON.parse(JSON.stringify({ ...def, acts: [a] }));
    d2.verseRange = [1, 20];
    const cfg = d2.acts[0].config;
    cfg.steps = cfg.steps.slice(0, 4).concat([{ ...cfg.steps[4], reveal: undefined }, { id: 'calm', kind: 'rest', sec: 1.5, hint: '手放开', reveal: { verse: 19 } }]);
    cfg.build.parts = 6;
    d2.acts[0].autoplay = [...a.autoplay.slice(0, 6), { kind: 'hold', at: 'hotspot:front', sec: 9 }, { kind: 'wait', sec: 4 }];
    const B2 = { ...B, def: d2 };
    const f = [];
    playAct(B2, 1, 0, f);
    for (const m of f) fails.push(`follow 在中间：${m}`);
  });

  // ④ 乱点
  for (let ai = 0; ai < def.acts.length; ai++) for (const seed of [11, 12, 13]) {
    const R = robot(B, seed, ai), rnd = mulberry(seed * 977 + ai), eng = R.eng;
    R.allowStartVerses = false;
    for (let n = 0; n < 400 && eng.phase === 'play' && eng.actIndex === ai; n++) {
      const hs = eng.hotspots(), r = rnd();
      const pt = () => { if (hs.length && rnd() < 0.7) { const h = hs[Math.floor(rnd() * hs.length)]; return [h.x + h.w / 2 + (rnd() - 0.5) * 30, h.y + h.h / 2 + (rnd() - 0.5) * 30]; } return [rnd() * 390, 80 + rnd() * 520]; };
      const [x, y] = pt();
      if (r < 0.22) R.ev('down', 1, x, y);
      else if (r < 0.5) R.ev('move', 1, x, y);
      else if (r < 0.66) R.ev('up', 1, x, y);
      else if (r < 0.74) R.ev('cancel', 1, x, y);
      else if (r < 0.8) R.ev('down', 2, x, y);
      else if (r < 0.84) R.ev('move', 2, x, y);
      else R.step(0.02 + rnd() * 1.2);
    }
    R.ev('cancel', 1, 10, 10); R.ev('cancel', 2, 10, 10); R.step(1);
    if (eng.pointer !== null) R.note('乱点后手指记录没清掉');
    for (const m of R.bad) fails.push(`乱点 seed ${seed}：${m}`);
    const again = playAct(B, seed, ai, []);   // 重玩一遍必须能通关（用全新引擎的同一幕，等价于外壳 restart 后重玩）
    if (again.eng.phase === 'play') fails.push(`乱点后重玩 幕 ${def.acts[ai].id} 没能通关`);
  }
  return fails;
}

// ---------- 源码门禁 ----------
function sourceScan() {
  const fails = [];
  const files = ['src/game/templates/c.ts', ...readdirSync(join(root, 'src/game/templates/c')).map((f) => `src/game/templates/c/${f}`)];
  for (const f of files) {
    let t = readFileSync(join(root, f), 'utf8');
    t = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ .*$/gm, '');
    t = t.split('\n').filter((l) => !l.includes('BANNED_HINT')).join('\n');
    for (const [re, why] of [[/失败|再试|重试|重来|扣分|惩罚|错误提示/, '做不到时不弹失败框、不扣分、不重来'], [/天使|使者|神的声音|angel|voice of god/i, '神的话只以经文原句出现，不做使者 / 神的声音'], [/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, '颜色只用令牌'], [/\p{Extended_Pictographic}/u, '界面不用 Emoji'], [/new Mover\(|drawSheet\(|drawStatic\(|drawImage\(/, '人和牲畜只经外壳 Mover / moverDraw']]) {
      const m = t.match(re);
      if (m) fails.push(`源码门禁：${f} 含「${m[0]}」——${why}`);
    }
  }
  return fails;
}

async function loadRealChapters() {
  const out = [];
  const dir = join(root, 'src/data/chapters');
  for (const f of readdirSync(dir).filter((x) => /^gen\d{2}\.ts$/.test(x))) {
    const js = await transform(readFileSync(join(dir, f), 'utf8'), { loader: 'ts', format: 'esm' });
    out.push((await import('data:text/javascript;base64,' + Buffer.from(js.code).toString('base64'))).default);
  }
  return out;
}

// ---------- 主流程 ----------
const MUTATIONS = [
  { name: '「做完」条件提前成立（最后一步没做完就算做完）', file: 'c.ts', find: "    if (s.i >= s.cfg.steps.length) {\n      s.endAt", to: "    if (s.i >= s.cfg.steps.length - 1) {\n      s.endAt" },
  { name: '次序不对的点按也生效（必须依次点的可以跳）', file: 'c.ts', find: "(st as TapStep).order === 'seq' && k !== r.hit.indexOf(false)", to: "false && k !== r.hit.indexOf(false)" },
  { name: '取消之后东西还留在手上', file: 'c.ts', find: "it.state = inside ? 'fly' : 'back';", to: "if (!cancel) it.state = inside ? 'fly' : 'back';" },
  { name: '点击区缩到 30 像素', file: 'c.ts', find: 'export const HIT = 56;', to: 'export const HIT = 30;' },
  { name: '经文在玩家动手之前就出现', file: 'c.ts', find: 'if (at >= 1 ? r.done : p > 0 && p >= at) {', to: 'if (j <= s.i) {' },
  { name: '配置检查被关掉（坏配置照样进游戏）', file: 'c.ts', find: 'if (bad.length) throw new Error(`模板 C 配置有误（幕 ${ctx.act.id}）：\\n  ${bad.join(\'\\n  \')}`);', to: '' },
  { name: '失败字眼放行', file: 'config.ts', find: 'else if (BANNED_HINT.test(st.hint))', to: 'else if (false)' },
  { name: '必经的一步（手放开）被跳过', file: 'c.ts', find: 'while (s.i < s.cfg.steps.length && s.runs[s.i]!.done) {', to: "while (s.i < s.cfg.steps.length && (s.runs[s.i]!.done || s.runs[s.i]!.k === 'rest')) {" },
];

const t0 = Date.now();
const real = await loadRealChapters();
const all = [...sourceScan()];
const B0 = await bundle();
all.push(...(await suite(B0, real)));
let ok = true;
if (all.length) { ok = false; console.error(`模板 C 自检不通过（${all.length} 条）：\n  - ${all.slice(0, 30).join('\n  - ')}`); }
else console.log(`模板 C 自检通过：${B0.def.acts.length} 种变体，配置 / 通关 / 行为 / 乱点 / 源码门禁全绿（${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);

if (ok && !NO_MUTATE) {
  let red = 0;
  for (const m of MUTATIONS) {
    let fails;
    try { fails = await suite(await bundle([m]), real); } catch (e) { fails = [`运行时抛错：${e.message}`]; }
    if (/补丁「/.test(fails[0] ?? '')) { console.error(`补丁本身有误：${fails[0]}`); ok = false; continue; }
    if (fails.length) { red++; console.log(`  故意破坏「${m.name}」→ 变红（${fails.length} 条，首条：${fails[0].slice(0, 70)}）`); }
    else { console.error(`  故意破坏「${m.name}」→ 没有变红！检查有漏洞`); ok = false; }
  }
  console.log(`故意破坏 ${red}/${MUTATIONS.length} 个让检查变红`);
}
process.exit(ok ? 0 : 1);
