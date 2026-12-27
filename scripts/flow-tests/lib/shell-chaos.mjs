// 外壳章通用乱点（chaos-all 用）：固定种子，随机按下 / 移动 / 抬起 / 取消 / 多指 / 拖出屏幕 / 缩放 / 切后台 / 点按钮 / 推进时间 / 刷新到别的幕。
// 通过条件：无脚本报错；每 50 次动作及每次离散状态转移后 __game.validate() 为空；手指全抬起后 pointerActive 为 null、镜头不露边；
// 乱点之后同一页面能按章数据 autoplay 重玩到章末（卡死会在重玩里露出来）。失败打印「种子 + 动作序号 + 最近 10 个动作」，同一种子同一序号可复现。
import { BTN, CANVAS, doGestures, makeFinger, openChapter, q } from './shell-play.mjs';

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SIZES = [[390, 844], [320, 568], [844, 390], [1297, 928], [768, 1024], [360, 640]];
const WEIGHTS = [['down', 22], ['move', 30], ['up', 14], ['cancel', 6], ['tap', 6], ['multi', 5], ['dragOff', 4], ['resize', 3], ['background', 3], ['button', 6], ['advance', 8], ['wait', 3], ['finish', 4], ['jump', 3], ['touch', 4], ['solve', 4]];

/** 乱点默认的三个固定种子（chaos-all 不设环境变量时就跑这三个，覆盖断言按三个合起来算）。 */
export const DEFAULT_CHAOS_SEEDS = [20261223, 1307, 8675309];

/**
 * 乱点要跑的种子。环境变量 CHAOS_SEEDS（逗号分隔的非负整数，如 1307 或 1307,8675309）只跑指定的种子，用于在快车道里分种子复现（单种子约 70 秒）；
 * 不设（或设成空串）= 默认三个种子，行为与以前一模一样。写错（空项、非数字、小数、负数、过大）直接报错，不静默退回默认。
 * custom = true 表示只跑了指定的种子：覆盖断言仍按「所跑种子合起来是否经过每幕的 between 与章末」判，不放宽。
 */
export function chaosSeeds(env = process.env) {
  const raw = env.CHAOS_SEEDS;
  if (raw === undefined || raw.trim() === '') return { seeds: [...DEFAULT_CHAOS_SEEDS], custom: false };
  const parts = raw.split(',').map((x) => x.trim());
  const bad = parts.filter((x) => !/^\d{1,15}$/.test(x));
  if (bad.length) throw new Error(`CHAOS_SEEDS=${JSON.stringify(raw)} 不合法：${bad.map((x) => JSON.stringify(x)).join('、')} 不是非负整数（写法：CHAOS_SEEDS=1307 或 CHAOS_SEEDS=1307,8675309）`);
  return { seeds: [...new Set(parts.map(Number))], custom: true };
}

export async function chaosChapter(env, entry, seed, actions = 400, every = 50) {
  const { page, ctx, h } = env;
  const rnd = mulberry32(seed);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const errs = [];
  const onErr = (e) => errs.push(String(e.message || e).split('\n')[0]);
  page.on('pageerror', onErr);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await openChapter(env, entry, { act: 1 });
  let vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  let hs = [];
  const synth = new Map();
  const mouse = { down: false, x: 0, y: 0 };
  const log = [];
  let i = 0;
  let lastCheck = '（还没做过检查）';
  const fail = (msg) => { console.log(`      乱点失败现场：${entry.title}（第 ${entry.id} 章）种子 ${seed}，动作 #${i}，最近一次 validate()：${lastCheck}，最近动作：\n        ` + log.slice(-10).join('\n        ')); throw new Error(`第 ${entry.id} 章 种子 ${seed} 动作 #${i}：${msg}`); };
  const randPt = () => [rnd() * vp.w, rnd() * vp.h];
  const nearHot = () => { if (!hs.length) return randPt(); const t = pick(hs); return [t.x + t.w / 2 + (rnd() - 0.5) * 24, t.y + t.h / 2 + (rnd() - 0.5) * 24]; };
  const somePt = () => (rnd() < 0.4 ? nearHot() : randPt());
  const offPt = () => pick([[-60 - rnd() * 200, rnd() * vp.h], [vp.w + 60 + rnd() * 200, rnd() * vp.h], [rnd() * vp.w, -80 - rnd() * 100], [rnd() * vp.w, vp.h + 80 + rnd() * 100]]);
  const fire = (type, id, x, y, pt) => page.evaluate(([type, id, x, y, pt, sel]) => {
    document.querySelector(sel).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: pt, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1 }));
  }, [type, id, x, y, pt, CANVAS]);

  const ops = {
    async down() {
      const [x, y] = somePt();
      if (rnd() < 0.6) { const id = ri(1, 3), pt = pick(['touch', 'mouse', 'pen']); synth.set(id, { x, y, pt }); await fire('pointerdown', id, x, y, pt); return `synth 按下 id${id} ${pt} (${x | 0},${y | 0})`; }
      mouse.down = true; mouse.x = x; mouse.y = y; try { await page.mouse.move(x, y); await page.mouse.down(); } catch { /* */ } return `鼠标按下 (${x | 0},${y | 0})`;
    },
    async move() {
      const near = rnd() < 0.6, [x, y] = rnd() < 0.7 ? randPt() : offPt(), dx = (rnd() - 0.5) * 80, dy = (rnd() - 0.5) * 80;
      if (synth.size && rnd() < 0.6) { const id = pick([...synth.keys()]), s = synth.get(id); s.x = near ? s.x + dx : x; s.y = near ? s.y + dy : y; await fire('pointermove', id, s.x, s.y, s.pt); return `synth 移动 id${id} → (${s.x | 0},${s.y | 0})`; }
      if (mouse.down) { mouse.x = near ? mouse.x + dx : x; mouse.y = near ? mouse.y + dy : y; try { await page.mouse.move(mouse.x, mouse.y, { steps: ri(1, 4) }); } catch { /* */ } return `鼠标移动 → (${mouse.x | 0},${mouse.y | 0})`; }
      return '移动（没有按着的手指，跳过）';
    },
    async up() {
      if (synth.size && rnd() < 0.6) { const id = pick([...synth.keys()]), s = synth.get(id); synth.delete(id); await fire('pointerup', id, s.x, s.y, s.pt); return `synth 抬起 id${id}`; }
      if (mouse.down) { mouse.down = false; try { await page.mouse.up(); } catch { /* */ } return '鼠标抬起'; }
      const id = ri(1, 3); await fire('pointerup', id, 50, 50, 'touch'); return `synth 抬起（没按过的 id${id}，应被忽略）`;
    },
    async cancel() {
      if (synth.size) { const id = pick([...synth.keys()]), s = synth.get(id); synth.delete(id); await fire('pointercancel', id, s.x, s.y, s.pt); return `synth 取消 id${id}`; }
      return '取消（没有按着的手指，跳过）';
    },
    async tap() { const [x, y] = somePt(); const id = ri(1, 3); await fire('pointerdown', id, x, y, 'touch'); await fire('pointerup', id, x, y, 'touch'); return `快点 (${x | 0},${y | 0})`; },
    async multi() {
      const [x, y] = somePt(); const [x2, y2] = somePt();
      for (const [id, px, py] of [[1, x, y], [2, x2, y2], [3, x, y2]]) { synth.set(id, { x: px, y: py, pt: 'touch' }); await fire('pointerdown', id, px, py, 'touch'); }
      return '三指几乎同时按下';
    },
    async dragOff() {
      const [x, y] = nearHot(); const id = ri(1, 3); const [ox, oy] = offPt();
      synth.set(id, { x, y, pt: 'touch' }); await fire('pointerdown', id, x, y, 'touch');
      for (let k = 1; k <= 4; k++) await fire('pointermove', id, x + ((ox - x) * k) / 4, y + ((oy - y) * k) / 4, 'touch');
      const s = synth.get(id); s.x = ox; s.y = oy;
      if (rnd() < 0.5) { synth.delete(id); await fire('pointerup', id, ox, oy, 'touch'); }
      return `拖出屏幕 → (${ox | 0},${oy | 0})`;
    },
    async touch() { // 真触摸通道（CDP）：一指按下—移动—抬起
      const [x, y] = somePt(), [x2, y2] = randPt();
      const t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1, radiusX: 10, radiusY: 10, force: 1 }] : [] }).catch(() => {});
      await t('touchStart', [x, y]); await t('touchMove', [x2, y2]); await t(rnd() < 0.3 ? 'touchCancel' : 'touchEnd', null);
      return `触摸一笔 (${x | 0},${y | 0}) → (${x2 | 0},${y2 | 0})`;
    },
    async resize() {
      const [w, hh] = pick(SIZES);
      await page.setViewportSize({ width: w, height: hh }); await page.waitForTimeout(60);
      vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      return `窗口缩放 ${w}×${hh}`;
    },
    async background() {
      const set = (hidden) => page.evaluate((hid) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hid ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
      await set(true); await page.waitForTimeout(ri(20, 200)); await set(false);
      return '切后台再切回';
    },
    async button() {
      const ok = await page.evaluate((sel) => { const b = document.querySelector(sel); if (b && b.offsetParent !== null && !b.classList.contains('hidden')) { b.click(); return true; } return false; }, BTN);
      return ok ? '点了按钮（继续 / 再玩一次）' : '点按钮（按钮没显示，跳过）';
    },
    async advance() { const s = pick([0.05, 0.2, 0.5, 1, 2, 3.5, 6, 8]); await page.evaluate((s) => { const g = window.__game; g.advance(s); g.renderNow(); }, s); return `游戏时间推进 ${s} 秒`; },
    async finish() {
      const sec = pick([8, 14, 26]);
      await page.evaluate((s) => { const g = window.__game; g.advance(s); g.renderNow(); }, sec);
      if (rnd() < 0.8) { const ok = await ops.button(); return `快进 ${sec} 秒；${ok}`; }
      return `快进 ${sec} 秒`;
    },
    async solve() { // 把当前幕按章数据手势做完（让乱点能走到幕间和章末）；乱点之后的状态可能做不到，做不到不算错
      // 先把乱点留下的手指都抬起：合成手指用 1 号指针，残留的 1 号按着会让整套手势被当成没按过而白做
      await releaseAll();
      const f = await makeFinger('synthetic', page, ctx);
      const [act, ph] = await q(page, '[g.actIndex, g.phase]');
      if (ph !== 'play') return `做完本幕（已经是 ${ph}，跳过）`;
      const auto = await q(page, 'g.autoplay()');
      try {
        await doGestures(page, f, auto.gestures, act, 12000);
        // 手势刚做完，本幕往往还差一两帧才进幕间（例如走完最后一笔后经文卡要再过约 1 秒才出）：等它落到幕间 / 章末再返回，
        // 紧接着的检查点才会记到「幕N/between」；否则这个状态一闪而过，覆盖要靠后面碰巧的一次快进才补得上
        for (let k = 0; k < 30; k++) { const [a2, ph2] = await q(page, '[g.actIndex, g.phase]'); if (a2 !== act || ph2 !== 'play') break; await page.waitForTimeout(100); }
        return `做完幕 ${act + 1}（手势执行完）`;
      } catch (e) { return `做完幕 ${act + 1}（没做成：${String(e.message).slice(0, 30)}）`; }
    },
    async wait() { const ms = ri(16, 250); await page.waitForTimeout(ms); return `等 ${ms} 毫秒`; },
    async jump() {
      const a = ri(1, entry.acts.length);
      await openChapter(env, entry, { act: a });
      synth.clear(); mouse.down = false;
      return `刷新到幕 ${a}`;
    },
  };
  const total = WEIGHTS.reduce((a, [, w]) => a + w, 0);
  const chooseOp = () => { let r = rnd() * total; for (const [k, w] of WEIGHTS) { if ((r -= w) < 0) return k; } return 'wait'; };
  const releaseAll = async () => {
    for (const [id, s] of synth) await fire('pointerup', id, s.x, s.y, s.pt);
    synth.clear();
    if (mouse.down) { mouse.down = false; try { await page.mouse.up(); } catch { /* */ } }
  };
  const covered = new Set();
  const checkpoint = async (tag) => {
    if (errs.length) fail(`脚本报错：${errs[0]}`);
    const r = await page.evaluate(() => ({ v: window.__game.validate(), a: window.__game.actIndex, p: window.__game.phase }));
    covered.add(`幕${r.a + 1}/${r.p}`);
    lastCheck = `动作 #${i}（${tag}）幕${r.a + 1}/${r.p} 违规 ${JSON.stringify(r.v)}`;
    if (r.v.length) fail(`${tag} validate() 报违规：${r.v.join('；')}`);
  };
  const counts = {}, solveStat = {};
  for (i = 1; i <= actions; i++) {
    const op = chooseOp();
    counts[op] = (counts[op] || 0) + 1;
    let desc;
    try { desc = await ops[op](); } catch (e) { fail(`动作 ${op} 本身抛错：${String(e.message).split('\n')[0]}`); }
    log.push(`#${i} ${op}：${desc}`);
    if (op === 'solve') solveStat[desc.replace(/幕 ?\d+/, '幕N').slice(0, 24)] = (solveStat[desc.replace(/幕 ?\d+/, '幕N').slice(0, 24)] || 0) + 1;
    if (i % 10 === 0) hs = await page.evaluate(() => window.__game.hotspots());
    if (['button', 'advance', 'finish', 'jump', 'resize', 'background', 'solve'].includes(op)) await checkpoint(`动作 ${op} 之后`);
    if (i % every === 0) {
      await checkpoint('乱点中途（手指可能还按着）');
      await releaseAll(); await page.waitForTimeout(30);
      await checkpoint('手指全抬起后');
      const left = await page.evaluate(() => ({ p: window.__game.pointerActive, cov: window.__game.camera }));
      if (left.p !== null) fail(`所有手指都抬起了，引擎还当 ${left.p} 号指针按着（之后点什么都没反应）`);
      if (!left.cov.ok) fail(`镜头露出地图以外 ${left.cov.overshoot.toFixed(1)} 像素`);
    }
  }
  await releaseAll();
  await checkpoint('收尾');
  page.off('pageerror', onErr);
  console.log(`  [数据] 第 ${entry.id} 章 种子 ${seed}：${actions} 次动作，分布 ${JSON.stringify(counts)}，做完本幕结果 ${JSON.stringify(solveStat)}，经过 ${[...covered].sort().join('、')}`);
  return covered;
}
