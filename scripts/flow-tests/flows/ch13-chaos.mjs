// 第 13 章乱点剧本（协议第三节「乱点剧本」）：固定 3 个随机种子，每个 ≥ 500 次随机动作——
// 按下、移动、抬起、取消、多指、拖出屏幕、窗口缩放、切后台，外加点继续 / 再玩一次、快点、推进游戏时间、跳到别的幕。
// 通过条件：① 全程没有脚本报错；② 每 50 次动作调一次 __ch13.validate()（?qa=1），必须为空（点按钮、推进时间、刷新、缩放、切后台之后也各查一次）；
// ③ 每 50 次动作把所有手指都抬起以后，引擎不得还当有手指按着（pointerActive 为 null）、镜头不露边；
// ④ 乱点完以后同一个页面能用 ch13-full 的路径（playChapter）重玩到章末。
// 失败时打印「种子 + 动作序号 + 最近 10 个动作」，同一种子同一序号可原样复现（随机数只来自种子，不读时钟）。
import { BTN, playChapter } from '../lib/ch13-play.mjs';
import { audioLog, checkLog, installAudioProbe } from '../lib/ch13-audio-check.mjs';

const SEEDS = [20261223, 1307, 8675309];
const ACTIONS_PER_SEED = 500;
const VALIDATE_EVERY = 50;
const START_ACT = { 20261223: 3, 1307: 4, 8675309: 5 };
const SIZES = [[390, 844], [320, 568], [844, 390], [1297, 928], [768, 1024], [1280, 800], [360, 640]];

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

async function chaosSeed(env, seed, covered) {
  const { page, ctx, h } = env;
  const rnd = mulberry32(seed);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const errs = [];
  const onErr = (e) => errs.push(String(e.message || e).split('\n')[0]);
  page.on('pageerror', onErr);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await installAudioProbe(ctx);
  // 乱点可能点中右上角的声音按钮（状态存 localStorage，会带到下一个种子）：每次加载页面前都恢复成「开」，保证每个种子都有声音可查
  await ctx.addInitScript(() => { try { localStorage.removeItem('bibgame_audio_v1'); } catch { /* */ } });
  await page.goto(env.base + `/ch13.html?act=${START_ACT[seed]}&qa=1`, { waitUntil: 'load', timeout: 30000 });
  await h.waitFor(() => page.evaluate(() => !!window.__ch13 && window.__ch13.validate().join() !== 'validate 还没载入'), '没有 QA 钩子 / validate');
  await h.waitFor(() => page.evaluate(() => !!window.__ch13.audioState), '声音层没有按需加载出来', 8000);
  await page.waitForTimeout(600);

  let vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  let hs = [];
  const synth = new Map(); // 合成指针 id → { x, y, pt }
  const touch = new Map(); // CDP 触摸 id → { x, y }
  const mouse = { down: false, x: 0, y: 0 };
  const log = [];
  let i = 0;
  const fail = (msg) => {
    console.log(`      乱点失败现场：种子 ${seed}，动作 #${i}，最近动作：\n        ` + log.slice(-10).join('\n        '));
    throw new Error(`种子 ${seed} 动作 #${i}：${msg}`);
  };

  const randPt = () => [rnd() * vp.w, rnd() * vp.h];
  const nearHot = () => { if (!hs.length) return randPt(); const t = pick(hs); return [t.x + t.w / 2 + (rnd() - 0.5) * 24, t.y + t.h / 2 + (rnd() - 0.5) * 24]; };
  const somePt = () => (rnd() < 0.3 ? nearHot() : randPt());
  const offPt = () => pick([[-60 - rnd() * 200, rnd() * vp.h], [vp.w + 60 + rnd() * 200, rnd() * vp.h], [rnd() * vp.w, -80 - rnd() * 100], [rnd() * vp.w, vp.h + 80 + rnd() * 100]]);
  const fire = (type, id, x, y, pt) => page.evaluate(([type, id, x, y, pt]) => {
    document.getElementById('ch13-canvas').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: pt, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1 }));
  }, [type, id, x, y, pt]);
  const T = async (type, extra = {}) => {
    const pts = [...touch].map(([id, p]) => ({ x: p.x, y: p.y, id, radiusX: 10, radiusY: 10, force: 1 }));
    try { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts, ...extra }); } catch { /* CDP 不认的乱序事件不算页面错误 */ }
  };

  const ops = {
    async down() {
      const ch = pick(['synth', 'touch', 'mouse']); const [x, y] = somePt();
      if (ch === 'synth') { const id = ri(1, 3), pt = pick(['touch', 'mouse', 'pen']); synth.set(id, { x, y, pt }); await fire('pointerdown', id, x, y, pt); return `synth 按下 id${id} ${pt} (${x | 0},${y | 0})`; }
      if (ch === 'touch') { if (touch.size >= 4) return '触摸已满 4 指（跳过）'; const id = ri(10, 14); if (touch.has(id)) return '触摸 id 重复（跳过）'; touch.set(id, { x, y }); await T('touchStart'); return `触摸按下 id${id} (${x | 0},${y | 0})`; }
      mouse.down = true; mouse.x = x; mouse.y = y; try { await page.mouse.move(x, y); await page.mouse.down(); } catch { /* */ } return `鼠标按下 (${x | 0},${y | 0})`;
    },
    async move() {
      const far = rnd();
      const [x, y] = far < 0.55 ? [0, 0] : far < 0.8 ? randPt() : offPt(); // far < 0.55：在原位置附近小幅挪动（用 dx、dy）；其余跳到新位置
      const ch = pick(['synth', 'touch', 'mouse']);
      const dx = (rnd() - 0.5) * 80, dy = (rnd() - 0.5) * 80;
      if (ch === 'synth' && synth.size) { const id = pick([...synth.keys()]), s = synth.get(id); s.x = far < 0.55 ? s.x + dx : x; s.y = far < 0.55 ? s.y + dy : y; await fire('pointermove', id, s.x, s.y, s.pt); return `synth 移动 id${id} → (${s.x | 0},${s.y | 0})`; }
      if (ch === 'touch' && touch.size) { const id = pick([...touch.keys()]), p = touch.get(id); p.x = far < 0.55 ? p.x + dx : x; p.y = far < 0.55 ? p.y + dy : y; await T('touchMove'); return `触摸移动 id${id} → (${p.x | 0},${p.y | 0})`; }
      if (ch === 'mouse' && mouse.down) { mouse.x = far < 0.55 ? mouse.x + dx : x; mouse.y = far < 0.55 ? mouse.y + dy : y; try { await page.mouse.move(mouse.x, mouse.y, { steps: ri(1, 4) }); } catch { /* */ } return `鼠标移动 → (${mouse.x | 0},${mouse.y | 0})`; }
      return '移动（没有按着的手指，跳过）';
    },
    async up() {
      const ch = pick(['synth', 'touch', 'mouse']);
      if (ch === 'synth' && synth.size) { const id = pick([...synth.keys()]), s = synth.get(id); synth.delete(id); await fire('pointerup', id, s.x, s.y, s.pt); return `synth 抬起 id${id}`; }
      if (ch === 'touch' && touch.size) { const id = pick([...touch.keys()]); touch.delete(id); await T('touchEnd'); return `触摸抬起 id${id}`; }
      if (ch === 'mouse' && mouse.down) { mouse.down = false; try { await page.mouse.up(); } catch { /* */ } return '鼠标抬起'; }
      if (ch === 'synth') { const id = ri(1, 3); await fire('pointerup', id, 50, 50, 'touch'); return `synth 抬起（没按过的 id${id}，应被忽略）`; }
      return '抬起（没有按着的手指，跳过）';
    },
    async cancel() {
      if (synth.size && rnd() < 0.5) { const id = pick([...synth.keys()]), s = synth.get(id); synth.delete(id); await fire('pointercancel', id, s.x, s.y, s.pt); return `synth 取消 id${id}`; }
      if (touch.size) { touch.clear(); await T('touchCancel'); return '触摸取消（全部）'; }
      return '取消（没有按着的手指，跳过）';
    },
    async tap() { const [x, y] = somePt(); const id = ri(1, 3); await fire('pointerdown', id, x, y, 'touch'); await fire('pointerup', id, x, y, 'touch'); return `快点 (${x | 0},${y | 0})`; },
    async multi() { // 一指按着时再按第二、第三指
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
    async resize() {
      const [w, hh] = pick(SIZES);
      await page.setViewportSize({ width: w, height: hh }); await page.waitForTimeout(60);
      vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      return `窗口缩放 ${w}×${hh}`;
    },
    async background() {
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); });
      await page.waitForTimeout(ri(20, 200));
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
      return '切后台再切回';
    },
    async button() {
      const r = await page.evaluate(([sel]) => { const b = document.querySelector(sel); if (b && b.offsetParent !== null && !b.classList.contains('hidden')) { b.click(); return true; } const r = document.getElementById('ch13-restart-btn'); if (r && r.offsetParent !== null) { r.click(); return 'restart'; } return false; }, [BTN]);
      return r === true ? '点了「继续」' : r === 'restart' ? '点了「再玩一次」' : '点按钮（按钮没显示，跳过）';
    },
    async advance() { const s = pick([0.05, 0.2, 0.5, 1, 2, 3.5, 6, 8]); await page.evaluate((s) => { window.__ch13.advance(s); window.__ch13.renderNow(); }, s); return `游戏时间推进 ${s} 秒`; },
    async finish() { // 快进到这一步演完，再（多数时候）点「继续」：让乱点能走到更深的步骤，不总困在幕 3 开头
      const sec = pick([8, 14, 26, 30]);
      await page.evaluate((s) => { window.__ch13.advance(s); window.__ch13.renderNow(); }, sec);
      await page.waitForTimeout(40);
      if (rnd() < 0.8) {
        const clicked = await page.evaluate(([sel]) => { const b = document.querySelector(sel); if (b && b.offsetParent !== null && !b.classList.contains('hidden')) { b.click(); return true; } return false; }, [BTN]);
        return `快进 ${sec} 秒${clicked ? '并点了「继续」' : '（没有按钮）'}`;
      }
      return `快进 ${sec} 秒`;
    },
    async wait() { const ms = ri(16, 250); await page.waitForTimeout(ms); return `等 ${ms} 毫秒`; },
    async jump() { // 跳到别的幕（等于玩家刷新 / 直接打开另一幕的链接）
      const a = pick([3, 4, 5]);
      await page.goto(env.base + `/ch13.html?act=${a}&qa=1`, { waitUntil: 'load', timeout: 30000 });
      await h.waitFor(() => page.evaluate(() => !!window.__ch13 && window.__ch13.validate().join() !== 'validate 还没载入'), '跳幕后没有 QA 钩子');
      await h.waitFor(() => page.evaluate(() => !!window.__ch13.audioState), '跳幕后声音层没有按需加载出来', 8000);
      synth.clear(); touch.clear(); mouse.down = false; await page.waitForTimeout(300);
      return `刷新到幕 ${a}`;
    },
  };
  const WEIGHTS = [['down', 22], ['move', 30], ['up', 14], ['cancel', 6], ['tap', 5], ['multi', 5], ['dragOff', 4], ['resize', 3], ['background', 3], ['button', 6], ['advance', 8], ['wait', 3], ['finish', 4], ['jump', 3]];
  const total = WEIGHTS.reduce((a, [, w]) => a + w, 0);
  const chooseOp = () => { let r = rnd() * total; for (const [k, w] of WEIGHTS) { if ((r -= w) < 0) return k; } return 'wait'; };

  const releaseAll = async () => {
    for (const [id, s] of synth) await fire('pointerup', id, s.x, s.y, s.pt);
    synth.clear();
    if (touch.size) { touch.clear(); await T('touchEnd'); }
    if (mouse.down) { mouse.down = false; try { await page.mouse.up(); } catch { /* */ } }
  };
  const checkpoint = async (tag) => {
    if (errs.length) fail(`脚本报错：${errs[0]}`);
    const r = await page.evaluate(() => ({ v: window.__ch13.validate(), a: window.__ch13.act, s: window.__ch13.step }));
    covered.add(`幕${r.a}/${r.s}`);
    if (r.v.length) fail(`${tag} validate() 报违规：${r.v.join('；')}`);
    // 声音：乱点之后发声日志无风暴（每秒发声数封顶）、同名 100 毫秒内不连发、名字都在登记表里
    const lg = await audioLog(page);
    const bad = checkLog(lg);
    if (bad.length) fail(`${tag} 发声日志不合格：${bad.join('；')}`);
    audioSeen.n += lg ? lg.filter((e) => e.audible).length : 0;
  };

  const counts = {};
  const audioSeen = { n: 0 };
  for (i = 1; i <= ACTIONS_PER_SEED; i++) {
    const op = chooseOp();
    counts[op] = (counts[op] || 0) + 1;
    let desc;
    try { desc = await ops[op](); } catch (e) { fail(`动作 ${op} 本身抛错：${String(e.message).split('\n')[0]}`); }
    log.push(`#${i} ${op}：${desc}`);
    if (process.env.CH13_CHAOS_TRACE && (op === 'button' || op === 'jump' || op === 'finish')) console.log(`      [trace] 种子 ${seed} #${i} ${desc} → ${JSON.stringify(await page.evaluate(() => ({ a: window.__ch13.act, s: window.__ch13.step })))}`);
    if (i % 10 === 0) { const s = await page.evaluate(() => ({ a: window.__ch13.act, s: window.__ch13.step })); covered.add(`幕${s.a}/${s.s}`); hs = await page.evaluate(() => window.__ch13.hotspots()); }
    // 离散的状态转移（点按钮、推进时间、刷新、缩放、切后台）之后立刻再查一次：非法组合只存在一两帧，等到每 50 次再查就看不到了
    if (['button', 'advance', 'finish', 'jump', 'resize', 'background'].includes(op)) await checkpoint(`动作 ${op} 之后`);
    if (i % VALIDATE_EVERY === 0) {
      await checkpoint('乱点中途（手指可能还按着）');
      await releaseAll(); await page.waitForTimeout(30);
      await checkpoint('手指全抬起后');
      const left = await page.evaluate(() => ({ p: window.__ch13.pointerActive, cov: window.__ch13.coverOk }));
      if (left.p !== null) fail(`所有手指都抬起了，引擎还当 ${left.p} 号指针按着（之后点什么都没反应）`);
      if (!left.cov.ok) fail(`镜头露出地面裁片以外 ${left.cov.overshoot.toFixed(1)} 像素`);
    }
  }
  await releaseAll();
  await checkpoint('收尾');
  page.off('pageerror', onErr);
  console.log(`  [数据] 种子 ${seed}：发声日志体检通过（检查点累计看到 ${audioSeen.n} 条真发声记录）`);
  console.log(`  [数据] 种子 ${seed}：${ACTIONS_PER_SEED} 次动作，分布 ${JSON.stringify(counts)}`);
}

export default [
  {
    id: 'ch13-chaos',
    name: '第 13 章乱点（3 个固定种子 × 500 次随机动作：按下 / 移动 / 抬起 / 取消 / 多指 / 拖出屏幕 / 缩放 / 切后台）：无脚本报错、每 50 次 validate() 为空、手指抬起后无残留、乱点之后能重玩到章末',
    async run(env) {
      const covered = new Set();
      for (const seed of SEEDS) await chaosSeed(env, seed, covered);
      console.log(`  [数据] 乱点经过的状态：${[...covered].sort().join('、')}`);
      for (const need of ['幕3/give', '幕4/look', '幕5/quad']) if (![...covered].some((x) => x === need)) throw new Error(`乱点没有经过「${need}」，覆盖不够（种子或动作需要调整）`);
      env.step('乱点之后：窗口恢复手机竖屏，同一个页面重玩到章末');
      await env.page.setViewportSize({ width: 390, height: 844 });
      await env.page.waitForTimeout(300);
      await playChapter(env, 'touch', '乱点之后重玩', { reuse: true });
    },
  },
];
