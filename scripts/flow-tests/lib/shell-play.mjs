// 外壳章通用剧本件（facing-all / chaos-all / full-all 共用）：章登记表读取、统一钩子、三种手指通道、按章数据 autoplay 通关、乱点、朝向采样。
// 放在 lib/ 而不是 flows/（运行器会把 flows/ 里每个 .mjs 当剧本载入）。只认 window.__game（?qa=1）；第 13 章旧页面的 __ch13 钩子字段同名，作为后备。
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyse } from './facing-rules.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
// 外壳页面（第 13 章页与开发页）是同一套标记，类名沿用旧页面的 ch13- 前缀。
export const BTN = '#ch13-hint-btn';
export const CANVAS = '#ch13-canvas';

/** 登记表（scripts/gen-chapter-index.mjs 生成的 JSON）。环境变量 CHAPTERS=0,22 只跑指定的章（写某一章时自测用；合并前必须不带它整套跑）。 */
export function registry() {
  const all = JSON.parse(readFileSync(join(ROOT, 'src/data/chapters/index.gen.json'), 'utf8')).chapters;
  const only = process.env.CHAPTERS ? new Set(process.env.CHAPTERS.split(',').map(Number)) : null;
  return only ? all.filter((e) => only.has(e.id)) : all;
}

/** 统一钩子在页面里的表达式前缀。 */
export const G = '(window.__game || window.__ch13)';
export const q = (page, expr) => page.evaluate(`(() => { const g = ${G}; return ${expr}; })()`);

/** 是不是开发服（有 shell-dev.html 开发页）：构建产物里没有开发页，假章的剧本在那里如实跳过。 */
export async function isDevServer(base) {
  try { const r = await fetch(`${base}/shell-dev.html`); if (!r.ok) return false; const t = await r.text(); return t.includes('id="ch13-canvas"') && t.includes('devMain'); } catch { return false; }
}

/** 本次运行是不是用 --only 指定了剧本（没指定 = 整套跑，被委托的老剧本自己会跑，不重复）。 */
export const onlyIds = () => { const i = process.argv.indexOf('--only'); return i >= 0 ? new Set((process.argv[i + 1] || '').split(',')) : null; };

export async function openChapter(env, entry, { act = 1 } = {}) {
  // 有独立线上页面的外壳章（第 13 章）：直接用那个页面，?step=<幕 id> 指到某一幕；没有的（开发假章）用开发页。
  // 没有自己页面的线上外壳章（新章）走 chapter.html（构建产物里也有）；开发假章用开发页；旧页面章用它的旧页面。
  const stepId = entry.acts[Math.max(0, Math.min(entry.acts.length - 1, act - 1))]?.id;
  const url = entry.page ? `${entry.page.url}?step=${stepId}&qa=1`
    : entry.runtime === 'shell' ? (entry.dev ? `/shell-dev.html?ch=${entry.id}&act=${act}&qa=1` : `/chapter.html?ch=${entry.id}&step=${stepId}&qa=1`) : `${entry.legacy.page}?qa=1`;
  await env.go(url);
  await env.h.waitFor(() => env.page.evaluate(() => !!(window.__game || window.__ch13)), '没有 QA 钩子（?qa=1）');
  await env.h.waitFor(() => env.page.evaluate(() => (window.__game || window.__ch13).validate().join() !== 'validate 还没载入'), 'validate 没载入');
  await env.page.waitForTimeout(300);
}

/** 三种手指通道：down / move / up（屏幕坐标）。 */
export async function makeFinger(kind, page, ctx) {
  if (kind === 'mouse') return { down: async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); }, move: (x, y) => page.mouse.move(x, y), up: () => page.mouse.up() };
  if (kind === 'touch') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1, radiusX: 10, radiusY: 10, force: 1 }] : [] });
    return { down: (x, y) => t('touchStart', [x, y]), move: (x, y) => t('touchMove', [x, y]), up: () => t('touchEnd', null) };
  }
  const fire = (type, x, y) => page.evaluate(([type, x, y]) => document.querySelector('#ch13-canvas').dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 })), [type, x, y]);
  let at = [0, 0];
  return { down: (x, y) => { at = [x, y]; return fire('pointerdown', x, y); }, move: (x, y) => { at = [x, y]; return fire('pointermove', x, y); }, up: () => fire('pointerup', at[0], at[1]) };
}

const sleep = (page, ms) => page.waitForTimeout(ms);
async function target(page, ref, timeout = 4000) {
  const t0 = Date.now();
  for (;;) {
    const p = await q(page, `g.target(${JSON.stringify(ref)})`);
    if (p) return p;
    if (Date.now() - t0 > timeout) throw new Error(`手势目标 ${ref} 一直没出现（卡死？）`);
    await sleep(page, 80);
  }
}
const phaseOf = (page) => q(page, '[g.actIndex, g.phase]');

/**
 * 等镜头真的停稳再拖：游戏时间走够开场缓动（1.8 秒），且 250 毫秒内缩放和镜头位置不再变。
 * 不用固定毫秒数：开场镜头缓动按游戏时间走（每帧最多 0.05 秒），机器忙遇到长帧时固定等待不保证走完；
 * 缩放没走完时同样拖一笔对应的世界距离会短一截（与 ch13-play.mjs 的 WIDE-FIX 同一个道理）。
 * 超时不算失败（有的幕镜头一直跟着走路的人动，手势本身会等热点出现），照常往下做。
 */
export async function settleCamera(page, actIndex, timeoutMs = 8000) {
  const t0 = Date.now();
  const read = () => q(page, '[g.actIndex, g.actTime, g.camera.zoom, g.camera.x, g.camera.y]');
  for (;;) {
    const a = await read();
    await sleep(page, 250);
    const b = await read();
    if (a[0] !== actIndex || b[0] !== actIndex) return;
    if (b[1] >= 1.8 && Math.abs(a[2] - b[2]) < 1e-4 && Math.abs(a[3] - b[3]) < 0.5 && Math.abs(a[4] - b[4]) < 0.5) return;
    if (Date.now() - t0 > timeoutMs) return;
  }
}

/** 执行一幕的自动通关手势。drag：按在起点、拖到终点后不抬手，直到本幕做完（或超时）再抬起。 */
export async function doGestures(page, f, gestures, actIndex, actMaxMs) {
  const t0 = Date.now();
  const ended = async () => { const [a, ph] = await phaseOf(page); return a !== actIndex || ph !== 'play'; };
  if (gestures.some((g) => g.kind !== 'wait')) await settleCamera(page, actIndex);
  for (const g of gestures) {
    if (await ended()) return;
    if (g.kind === 'wait') { await sleep(page, g.sec * 1000); continue; }
    if (g.kind === 'tap') { const p = await target(page, g.at); await f.down(p.x, p.y); await sleep(page, 70); await f.up(); await sleep(page, 90); continue; }
    if (g.kind === 'hold') { const p = await target(page, g.at); await f.down(p.x, p.y); await sleep(page, g.sec * 1000); await f.up(); continue; }
    if (g.kind === 'drag') {
      // repeat：同一笔重复最多 n 次，本幕做完就停；drop：到终点就抬手；advanceSec：每笔之后把游戏时间快进几秒（长路程的幕省时间）
      for (let rep = 0; rep < (g.repeat ?? 1); rep++) {
        if (await ended()) return;
        if (Date.now() - t0 > actMaxMs) throw new Error(`幕 ${actIndex + 1} 重复拖动 ${Math.round(actMaxMs / 1000)} 秒还没做完（卡死？）`);
        // 长路程的幕（advanceSec）：起点热点暂时没有（最后一笔之后等「走完」的计时，机器忙时真实时间走得慢）= 把游戏时间快进再看，不干等
        let a = null;
        for (let tries = 0; tries < 40 && !a; tries++) {
          a = await target(page, g.from, g.advanceSec ? 300 : 4000).catch((e) => { if (!g.advanceSec) throw e; return null; });
          if (!a) { await q(page, `(g.advance(${g.advanceSec}), g.renderNow())`); if (await ended()) return; }
        }
        if (!a) throw new Error(`手势目标 ${g.from} 一直没出现（卡死？）`);
        await f.down(a.x, a.y);
        let cur = a;
        for (const ref of [...(g.via ?? []), g.to]) {
          // 停留 / 拖动期间本幕可能已经做完（幕一结束热点全消失）：合法，抬手结束这一笔；目标真没出现、幕又没做完才是卡死
          if (await ended()) { await f.up(); return; }
          const b = await target(page, ref).catch(async (e) => { if (await ended()) return null; throw e; }), steps = 14;
          if (!b) { await f.up(); return; }
          for (let i = 1; i <= steps; i++) { await f.move(cur.x + ((b.x - cur.x) * i) / steps, cur.y + ((b.y - cur.y) * i) / steps); await sleep(page, 14); }
          cur = b;
          if (ref !== g.to) await sleep(page, (g.dwellSec ?? 1.5) * 1000);
        }
        if (g.drop) {
          await f.up();
          if (g.advanceSec) await q(page, `(g.advance(${g.advanceSec}), g.renderNow())`);
          continue;
        }
        while (!(await ended())) {
          if (Date.now() - t0 > actMaxMs) { await f.up(); throw new Error(`幕 ${actIndex + 1} 拖到终点后 ${Math.round(actMaxMs / 1000)} 秒还没做完（卡死？）`); }
          const b = await target(page, g.to).catch(async (e) => { if (await ended()) return null; throw e; });
          if (!b) break;
          await f.move(b.x, b.y); await sleep(page, 120);
        }
        await f.up();
        break;
      }
    }
  }
}

/**
 * 按章数据 autoplay 从头玩到章末（外壳章）。页内每 30ms 记 (幕, 阶段, 经文) 并调 validate()。
 * 断言：每一幕按次序到达；经文第一次出现的次序 = 各幕 verses 依次相接；每幕最短用时 ≥ check.minSec；章末阶段为 end、台账有记；全程 validate 为空；任何一幕 60 秒还没完 = 卡死。
 * sample = true 时同时 10Hz 采样 motion() 与 drawn() 给朝向检查用，返回 rows。
 */
export async function playShellChapter(env, entry, handKind, label, { sample = false, reuse = false } = {}) {
  const { page, ctx } = env;
  if (!reuse) await openChapter(env, entry);
  else { await q(page, 'g.restart(0)'); await sleep(page, 200); }
  await page.evaluate((sample) => {
    window.__trace = { acts: [], verses: [], bad: [], minAct: {} };
    const T = window.__trace, g = window.__game || window.__ch13;
    let lastKey = '', lastVerses = '';
    window.__traceTimer = setInterval(() => {
      const key = `${g.actIndex}:${g.phase}`;
      if (key !== lastKey) { T.acts.push(key); lastKey = key; }
      const vs = g.verses.join(',');
      if (vs !== lastVerses) { for (const v of g.verses) if (!T.verses.includes(v)) T.verses.push(v); lastVerses = vs; }
      T.minAct[g.actIndex] = Math.max(T.minAct[g.actIndex] ?? 0, g.actTime); // 幕做完后幕时钟停住不再走：连幕间 / 章末的读数一起记，最后一次在「做完」之前的采样会少一个采样间隔
      const bad = g.validate(); if (bad.length && T.bad.length < 5) T.bad.push(`${key} ${bad.join('；')}`);
    }, 30);
    window.__rows = [];
    if (sample) window.__sampleTimer = setInterval(() => { g.renderNow(); window.__rows.push({ mo: g.motion(), dr: g.drawn() }); }, 100);
  }, sample);
  const f = await makeFinger(handKind, page, ctx);
  const def = entry.acts;
  for (let i = 0; i < def.length; i++) {
    const auto = await q(page, 'g.autoplay()');
    await doGestures(page, f, auto.gestures, i, 120000);
    await env.h.waitFor(async () => { const [a, ph] = await phaseOf(page); return a === i && ph !== 'play'; }, `幕 ${i + 1} 手势做完了，本幕却没有完成（卡死？）`, 8000);
    const [, ph] = await phaseOf(page);
    if (i < def.length - 1) {
      if (ph !== 'between') throw new Error(`${label} 幕 ${i + 1} 做完应进入「幕间」，实际 ${ph}`);
      await page.locator(BTN).click();
      await env.h.waitFor(async () => (await phaseOf(page))[0] === i + 1, '点继续后没进下一幕', 4000);
    } else if (ph !== 'end') throw new Error(`${label} 最后一幕做完应进入「章末」，实际 ${ph}`);
  }
  const T = await page.evaluate(() => {
    clearInterval(window.__traceTimer); clearInterval(window.__sampleTimer);
    // 最后补一次采样：游戏时间被快进时，最后一节经文出现与幕结束可能落在两次采样之间
    const g = window.__game || window.__ch13, T = window.__trace;
    for (const v of g.verses) if (!T.verses.includes(v)) T.verses.push(v);
    return T;
  });
  const want = def.flatMap((a) => a.verses);
  if (T.bad.length) throw new Error(`${label} 状态不合法：${T.bad[0]}`);
  if (T.verses.join() !== want.join()) throw new Error(`${label} 经文出现次序 ${T.verses.join()} ≠ 章数据 ${want.join()}`);
  const seq = T.acts.map((k) => k.split(':')[0]);
  def.forEach((_, i) => { if (!seq.includes(String(i))) throw new Error(`${label} 没到过幕 ${i + 1}`); });
  def.forEach((a, i) => { if ((T.minAct[i] ?? 0) < a.minSec - 1e-6) throw new Error(`${label} 幕 ${i + 1} 只用了 ${(T.minAct[i] ?? 0).toFixed(2)} 秒，章数据要求至少 ${a.minSec} 秒（被跳过了？）`); });
  const lg = await q(page, 'g.ledger()');
  if (!lg.done.includes(entry.id)) throw new Error(`${label} 章末台账里没有第 ${entry.id} 章`);
  const rows = sample ? await page.evaluate(() => window.__rows) : [];
  return { rows, trace: T };
}

/** 朝向：用已采样的行判 R1–R8，并要求每幕声明的 mustMove 真的动过。 */
export function judgeFacing(entry, rows, label) {
  const res = analyse(rows, label);
  const bad = [...res.bad];
  const moved = (id) => (res.stats[id]?.moving ?? 0) > 0;
  const must = new Set(entry.acts.flatMap((a) => a.mustMove));
  for (const id of must) if (!moved(id)) bad.push(`${label} 覆盖 ${id} 声明要动，采样里没见它动过（朝向检查被空过）`);
  const declared = new Set(entry.acts.flatMap((a) => a.mustMove));
  const seen = res.ids;
  console.log(`  [数据] ${label}：采样到 ${seen.length} 个会动的东西（${seen.join('、')}），声明必须动 ${declared.size} 个`);
  return bad;
}
