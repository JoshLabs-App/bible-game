// 检查本身的自检（不是「永远绿」）：
//  · shell-facing-selftest（纯计算，构建产物上也跑）：把一组「正确画法」的采样喂给朝向判据应为零违规，再逐种弄坏（镜像取反、直走用错行、步态帧冻结、位置画偏、羊取腾跃帧、走着画待机……），每一种都必须被报出；
//  · shell-validate-selftest（只在开发服跑）：在页面里 new 外壳引擎，开场与推进后合法，再逐条弄坏状态（幕 / 阶段 / 经文 / 镜头 / 会动的东西 / 手指 / 台账 / 模板状态），每一种都必须被 validate 报出。
import { analyse } from '../lib/facing-rules.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chaosSeeds } from '../lib/shell-chaos.mjs';
import { doGestures, isDevServer } from '../lib/shell-play.mjs';

// ---------- 朝向判据自检 ----------
const CAM = { x: 0, y: 0, zoom: 1, ax: 195, ay: 400, vw: 390, vh: 844 };
const DIRS = { right: [90, 0], left: [-90, 0], up: [0, -90], down: [0, 90] };
const ROW = { human: { right: 2, left: 2, up: 3, down: 1 }, sheep: { right: 1, left: 1, up: 2, down: 1 } };

/** 一个东西匀速走 3 秒（10Hz），按「正确画法」生成采样；mut(rec, mo, i) 可弄坏某一项。 */
function walk(kind, dir, mut = () => {}) {
  const [vx, vy] = DIRS[dir];
  const body = kind === 'human' ? 70 : 28, ref = kind === 'human' ? 0.17 : 0.22;
  const out = [];
  for (let i = 0; i < 30; i++) {
    const t = i * 0.1, x = 195 + vx * t, y = 400 + vy * t;
    const gait = ((Math.hypot(vx, vy) * t) / (ref * body));
    const col = kind === 'human' ? Math.floor(gait) % 6 : Math.floor(gait) % 2 === 0 ? 1 : 3;
    const row = ROW[kind][dir], mirrored = dir === 'left';
    const rec = { id: 'a', src: kind === 'human' ? 'patriarch' : 'sheep', row, col, mirrored, x, y, h: body, rot: 0 };
    const mo = { id: 'a', kind, t, body, gait, band: dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side', flipX: mirrored, row, col, sx: x, sy: y };
    mut(rec, mo, i);
    out.push({ mo: [mo], dr: { time: t, seq: i, cam: CAM, recs: [rec], pending: 0 } });
  }
  return out;
}
/** 站着不动 3 秒（10Hz，钟从 0 起）：接在别的段前面，模拟「前一界面幕里它站着、换幕后钟归零、下一幕里它在走」。 */
function standStill() {
  return Array.from({ length: 30 }, (_, i) => {
    const t = i * 0.1;
    const rec = { id: 'a', src: 'patriarch', row: 0, col: 0, mirrored: false, x: 195, y: 700, h: 70, rot: 0 };
    const mo = { id: 'a', kind: 'human', t, body: 70, gait: 0, band: 'front', flipX: false, row: 0, col: 0, sx: 195, sy: 700 };
    return { mo: [mo], dr: { time: t, seq: i, cam: CAM, recs: [rec], pending: 0 } };
  });
}
const CASES = [
  ['换界面幕（钟归零）后第二段里走着画成待机', () => [...standStill(), ...walk('human', 'right', (r, m) => { r.row = 0; m.row = 0; })], 'R1'],
  ['向右走，渲染端把镜像取反', () => walk('human', 'right', (r, m) => { r.mirrored = true; m.flipX = true; }), 'R1'],
  ['向左走，渲染端没镜像', () => walk('human', 'left', (r, m) => { r.mirrored = false; m.flipX = false; }), 'R1'],
  ['向下走用了侧面行', () => walk('human', 'down', (r, m) => { r.row = 2; m.row = 2; }), 'R1'],
  ['向上走没用背影行', () => walk('human', 'up', (r, m) => { r.row = 1; m.row = 1; }), 'R1'],
  ['步态帧冻结（渲染端，上报不变）', () => walk('human', 'right', (r) => { r.col = 2; }), 'R7'],
  ['画出的位置偏了 5 像素（上报不变）', () => walk('human', 'right', (r) => { r.x += 5; }), 'R8'],
  ['羊行走取了第 0 列（腾跃帧）', () => walk('sheep', 'right', (r, m, i) => { if (i % 2) { r.col = 0; m.col = 0; } }), 'R4'],
  ['走着却画成待机行', () => walk('human', 'right', (r, m) => { r.row = 0; m.row = 0; }), 'R1'],
  ['上报有它、画布没画出来', () => walk('human', 'right').map((s) => ({ ...s, dr: { ...s.dr, recs: [] } })), 'D'],
];

// ---------- validate 自检用例：[说明, 起始幕下标（'last' = 章里真正的最后一幕，从章数据读，不写死；假章加幕后不会错位）, 弄坏的函数体（e = 引擎, s = 模板状态）, 应报出的关键字] ----------
// 全章经文节号（1 到 verseRange 末）：「做完」的幕要求经文出齐，从章数据读，不写死「两节」。
const ALL_VERSES = 'Array.from({ length: e.def.verseRange[1] }, (_, i) => i + 1)';
const VCASES = [
  ['幕号越界', 0, 'e.actIndex = 9', '不存在'],
  ['阶段不存在', 0, "e.phase = 'bogus'", '阶段'],
  ['最后一幕做完却是幕间', 'last', `e.phase = 'between'; e.verses = ${ALL_VERSES}`, '最后一幕'],
  ['没到最后一幕就进章末', 0, "e.phase = 'end'; e.verses = [1]", '没到最后一幕'],
  ['经文降序', 1, 'e.verses = [2, 1]', '严格升序'],
  ['经文重复', 1, 'e.verses = [1, 1]', '严格升序'],
  ['经文节号越界', 0, 'e.verses = [7]', '不在本章范围'],
  ['经文属于还没到的幕', 0, 'e.verses = [2]', '不属于已到的幕'],
  ['已过的幕经文没出齐', 1, 'e.verses = []', '应已出现'],
  ['本幕做完经文没出齐', 0, "e.phase = 'between'; e.verses = []", '应已出现'],
  ['游戏时间为 NaN', 0, 'e.time = NaN', 'time'],
  ['游戏时间为负', 0, 'e.time = -1', '为负'],
  ['本幕用时超过游戏时间', 0, 'e.time = 1; e.actTime = 5', '本幕用时'],
  ['镜头 x 为 NaN', 0, 'e.camera.x = NaN', 'camera.x'],
  ['镜头缩放过小', 0, 'e.camera.zoom = 1e-4', '最小缩放'],
  ['镜头飞出地图', 0, 'e.camera.x = 1e7', '地图限位'],
  ['会动的东西位置 NaN', 1, "e.movers.get('walker').x = NaN", 'walker.x'],
  ['会动的东西速度无穷', 1, "e.movers.get('walker').vy = Infinity", 'walker.vy'],
  ['牧群步态相位 NaN', 1, "e.movers.get('flock-sheep-0').gait = NaN", 'gait'],
  ['会动的东西编号重复', 1, "e.movers.get('flock-sheep-1').id = 'flock-sheep-0'", '编号重复'],
  ['多出一个没声明的会动的东西', 0, "e.movers.spawn('ghost', 'sheep', 0, 0)", '没有声明|不是章数据声明'],
  ['声明了的东西没创建', 1, 'e.movers.clear()', '没有创建'],
  ['幕间还有手指按着', 0, "e.phase = 'between'; e.verses = [1]; e.pointer = 3", '不该还有手指'],
  ['章末台账没记', 'last', `e.phase = 'end'; e.verses = ${ALL_VERSES}; e.ledger.clear()`, '台账'],
  ['模板：点亮数组长度不对', 0, 's.lit = [true]', '长度'],
  ['模板：按住的亮点编号越界', 0, 's.down = 7', '编号'],
  ['模板：按住的是已点亮的', 0, 's.lit[1] = true; s.down = 1', '已点亮'],
  ['模板：目标点 NaN', 1, 's.target = { x: NaN, y: 0 }', '有限数字'],
  ['模板：已到终点还有追随目标', 1, 's.reached = true; s.target = { x: 0, y: 0 }', '追随'],
  ['模板：标记到达，人不在终点', 1, 's.reached = true', '不在终点'],
];

// ---------- 手势执行器自检（FLOW-2）：假页面 + 假手指，纯计算，构建产物上也跑 ----------
// 假页面只回答 doGestures 会问的三件事：g.target(ref)（幕在 play 且热点在场才有）、[actIndex, phase]、镜头读数（已停稳）。
// endAfterMs：手指按下后过多久幕自己做完（play → between，所有热点消失）；null = 永远做不完。
function fakeGesturePage({ hotspots, endAfterMs }) {
  let downAt = null;
  const play = () => endAfterMs == null || downAt == null || Date.now() - downAt < endAfterMs;
  const calls = [];
  const page = {
    waitForTimeout: (ms) => new Promise((r) => setTimeout(r, ms)),
    evaluate: async (expr) => {
      const m = /g\.target\((".*?")\)/.exec(expr);
      if (m) return play() && hotspots.includes(JSON.parse(m[1])) ? { x: 100, y: 100 } : null;
      if (expr.includes('[g.actIndex, g.phase]')) return [0, play() ? 'play' : 'between'];
      if (expr.includes('g.actTime')) return [0, 5, 1, 0, 0];
      throw new Error(`假页面不认识：${expr}`);
    },
  };
  const finger = { down: async () => { downAt = Date.now(); calls.push('down'); }, move: async () => { calls.push('move'); }, up: async () => { calls.push('up'); } };
  return { page, finger, calls };
}
const LIFT = [{ kind: 'drag', from: 'hotspot:lift-a', via: ['hotspot:lift-b'], dwellSec: 0.6, to: 'hotspot:lift-c', drop: true }];
const ALL3 = ['hotspot:lift-a', 'hotspot:lift-b', 'hotspot:lift-c'];
const GESTURE_CASES = [
  // [说明, 假页面参数, 期望：'ok' 或 抛错里要有的字, 抬手次数]
  ['带 via 的拖动：幕在停留期间已做完（热点全消失）→ 正常结束、抬手，不报「一直没出现」', { hotspots: ALL3, endAfterMs: 300 }, 'ok', 1],
  ['带 via 的拖动：幕在最后一个目标出现前做完 → 同样正常结束', { hotspots: ALL3, endAfterMs: 100 }, 'ok', 1],
  ['带 via 的拖动：幕没做完、终点热点真的不存在 → 仍报「一直没出现」（卡死要红）', { hotspots: ['hotspot:lift-a', 'hotspot:lift-b'], endAfterMs: null }, '一直没出现', 0],
  ['带 via 的拖动：幕没做完、热点都在 → 照常拖完抬手（不能被修成什么都不做）', { hotspots: ALL3, endAfterMs: null }, 'ok', 1],
];

export default [
  {
    id: 'chaos-seeds-selftest',
    name: '乱点种子开关自检（FLOW-2，纯计算）：不设 CHAOS_SEEDS = 三个固定种子；设了 = 只跑指定的；写错给清楚的报错；chaos-all 真的在用它',
    async run() {
      const fails = [];
      const eq = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(`${name}：期望 ${JSON.stringify(want)}，实际 ${JSON.stringify(got)}`); };
      eq('不设变量', chaosSeeds({}), { seeds: [20261223, 1307, 8675309], custom: false });
      eq('设成空串 = 不设', chaosSeeds({ CHAOS_SEEDS: '' }), { seeds: [20261223, 1307, 8675309], custom: false });
      eq('只跑一个', chaosSeeds({ CHAOS_SEEDS: '1307' }), { seeds: [1307], custom: true });
      eq('跑两个（按写的次序，容许空格）', chaosSeeds({ CHAOS_SEEDS: '8675309, 1307' }), { seeds: [8675309, 1307], custom: true });
      eq('重复的只跑一次', chaosSeeds({ CHAOS_SEEDS: '1307,1307' }), { seeds: [1307], custom: true });
      eq('不在默认三个里的种子也认', chaosSeeds({ CHAOS_SEEDS: '42' }), { seeds: [42], custom: true });
      for (const bad of ['abc', '1307,', ',1307', '13.5', '-3', '1307;42', '1e3', ' , ', '99999999999999999999']) {
        let msg = '';
        try { chaosSeeds({ CHAOS_SEEDS: bad }); } catch (e) { msg = e.message; }
        if (!msg.includes('CHAOS_SEEDS') || !msg.includes('不合法')) fails.push(`写错 ${JSON.stringify(bad)}：应报「CHAOS_SEEDS … 不合法」，实际 ${msg || '没报错（静默放过）'}`);
      }
      // chaos-all 真的在用它：源码里不能还留着写死的种子表，也不能绕开开关
      const src = readFileSync(fileURLToPath(new URL('./shell-all.mjs', import.meta.url)), 'utf8');
      if (!src.includes('chaosSeeds()')) fails.push('shell-all.mjs 没有调用 chaosSeeds()（chaos-all 没接开关）');
      if (/const SEEDS = \[/.test(src)) fails.push('shell-all.mjs 里还有写死的 SEEDS 表');
      if (fails.length) { console.log('      种子开关自检不对：\n        ' + fails.join('\n        ')); throw new Error(`乱点种子开关 ${fails.length} 项不对，第一条：${fails[0]}`); }
      console.log('  [数据] 乱点种子开关自检：不设 / 空串 = 三个固定种子；设了只跑指定的（去重、保序）；9 种写错都报「不合法」；chaos-all 已接开关');
    },
  },
  {
    id: 'shell-gesture-selftest',
    name: '手势执行器自检（FLOW-2，纯计算）：带 via 的拖动在停留期间幕已做完 = 正常结束；目标真没出现且幕没做完 = 仍报「一直没出现」',
    async run() {
      const fails = [];
      for (const [name, opts, want, ups] of GESTURE_CASES) {
        const { page, finger, calls } = fakeGesturePage(opts);
        let got = 'ok';
        try { await doGestures(page, finger, LIFT, 0, 20000); } catch (e) { got = e.message; }
        const okRes = want === 'ok' ? got === 'ok' : got.includes(want);
        const gotUps = calls.filter((c) => c === 'up').length;
        if (!okRes) fails.push(`${name}：期望 ${want}，实际 ${got}`);
        else if (want === 'ok' && gotUps !== ups) fails.push(`${name}：应抬手 ${ups} 次，实际 ${gotUps}`);
      }
      if (fails.length) { console.log('      手势执行器自检不对：\n        ' + fails.join('\n        ')); throw new Error(`手势执行器 ${fails.length}/${GESTURE_CASES.length} 项不对，第一条：${fails[0]}`); }
      console.log(`  [数据] 手势执行器自检：${GESTURE_CASES.length} 项全对（幕先做完 2 种不报错、真卡死仍报错、正常拖完照常）`);
    },
  },
  {
    id: 'shell-facing-selftest',
    name: '朝向判据自检（纯计算）：正确画法零违规；镜像取反 / 直走用错行 / 步态帧冻结 / 位置画偏 / 羊取腾跃帧 / 走着画待机 / 画布没画出，每一种都必须被报出',
    async run() {
      const log = console.log; console.log = () => {};
      let base, missed = [];
      try {
        base = ['human', 'sheep'].flatMap((k) => Object.keys(DIRS).flatMap((d) => analyse(walk(k, d), `${k}-${d}`).bad));
        // 换界面幕钟归零：前一段站着、后一段走着，按钟面混排会被误判成滑行 / 走停闪；按段判必须零违规
        base.push(...analyse([...standStill(), ...walk('human', 'right')], '换幕两段').bad, ...analyse([...walk('human', 'right'), ...standStill(), ...walk('human', 'down')], '换幕三段').bad);
        for (const [name, make, rule] of CASES) {
          const bad = analyse(make(), name).bad;
          if (!bad.some((b) => b.includes(` ${rule} `) || b.includes(`${rule} `))) missed.push(`${name}：期望含 ${rule}，实际 ${bad.length ? bad[0] : '空（没报）'}`);
        }
      } finally { console.log = log; }
      if (base.length) throw new Error(`正确画法被误报：${base[0]}`);
      if (missed.length) { console.log('      漏报：\n        ' + missed.join('\n        ')); throw new Error(`朝向判据漏报 ${missed.length}/${CASES.length} 种，第一条：${missed[0]}`); }
      console.log(`  [数据] 朝向判据自检：8 个方向 × 人 / 羊的正确画法零违规、换界面幕钟归零的两段 / 三段拼接零违规；${CASES.length} 种弄坏全部报出`);
    },
  },
  {
    id: 'shell-validate-selftest',
    name: '外壳 validate() 自检（开发服）：假章各幕开场与推进后合法；逐条弄坏状态（幕 / 阶段 / 经文 / 镜头 / 会动的东西 / 手指 / 台账 / 模板状态）都必须被报出',
    async run({ page, h, step, go, base }) {
      if (!(await isDevServer(base))) { console.log('      [跳过] 构建产物里没有开发页与源码模块，validate 自检只在开发服跑，不算失败'); return; }
      step('打开开发页，动态载入外壳引擎与假章（开发服）');
      await go('/shell-dev.html?ch=0&qa=1');
      await h.waitFor(() => page.evaluate(() => !!window.__game), '没有 QA 钩子（?qa=1）');
      const res = await page.evaluate(async (cases) => {
        const S = await import(/* @vite-ignore */ '/src/game/shell/shell.ts');
        const V = await import(/* @vite-ignore */ '/src/game/shell/validate.ts');
        const L = await import(/* @vite-ignore */ '/src/game/shell/ledger.ts');
        const T = await import(/* @vite-ignore */ '/src/game/templates/dev.ts');
        const D = (await import(/* @vite-ignore */ '/src/data/chapters/dev/gen00.ts')).default;
        const mk = (start) => new S.ShellEngine({ def: D, templates: T.DEV_TEMPLATES, startAct: start === 'last' ? D.acts.length - 1 : start, ledger: new L.Ledger(null) });
        const out = { base: [], missed: [], n: 0 };
        for (const start of [0, 1, D.acts.length - 1]) {
          const e = mk(start);
          let v = V.validateShell(e);
          if (v.length) out.base.push(`幕 ${start + 1} 开场：${v.join('；')}`);
          for (let t = 0; t < 6; t += 0.04) e.update(0.04);
          v = V.validateShell(e);
          if (v.length) out.base.push(`幕 ${start + 1} 推进 6 秒后：${v.join('；')}`);
        }
        for (const [name, start, body, kw] of cases) {
          const e = mk(start);
          for (let t = 0; t < 0.2; t += 0.04) e.update(0.04);
          new Function('e', 's', body)(e, e.ts);
          const v = V.validateShell(e);
          out.n++;
          if (!v.some((x) => new RegExp(kw).test(x))) out.missed.push(`${name}：期望含「${kw}」，实际 ${v.length ? v.join('；') : '空（没报）'}`);
        }
        return out;
      }, VCASES);
      if (res.base.length) throw new Error(`合法状态被误报：${res.base[0]}`);
      if (res.missed.length) { console.log('      validate 漏报：\n        ' + res.missed.join('\n        ')); throw new Error(`validate 漏报 ${res.missed.length}/${res.n} 种弄坏，第一条：${res.missed[0]}`); }
      console.log(`  [数据] 外壳 validate 自检：${res.n} 种弄坏全部报出，假章各幕开场与推进后均合法`);
    },
  },
];
