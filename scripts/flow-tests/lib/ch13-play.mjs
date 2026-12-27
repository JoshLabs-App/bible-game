// 第 13 章剧本共用件（ch13-lift / ch13-full / ch13-chaos / ch13-facing 用）。
// 放在 flows/ 以外：运行器会把 flows/ 里每个 .mjs 当剧本载入，共用件不能放那里。
import { assertLog, audioLog, checkTension, installAudioProbe, probe } from './ch13-audio-check.mjs';

export const BTN = '#ch13-hint-btn';
export const SOUND_BTN = '#ch13-sound-btn';

export async function q(page, expr) { return page.evaluate(`(() => { const q = window.__ch13; return ${expr}; })()`); }

/** 通用体检：没有横向滚动、没有 Emoji 图标。 */
/**
 * 幕 4 第一帧：所有会动的东西（亚伯兰、罗得、牧人、羊、牛）都已画在画布上（读 drawn()，不读引擎上报）。
 * 牛的行走图 / 方向图是幕 3 空闲时才后台取的，走得快的玩家可能没等到；画法上有垫底（先画吃草图），所以一头牛也不许少。
 */
export async function firstFrameAllDrawn(page, label) {
  const r = await page.evaluate(() => {
    const k = window.__ch13;
    k.renderNow();
    const d = k.drawn();
    const want = k.motion().map((m) => m.id);
    const got = new Set(d.recs.map((x) => x.id));
    return { act: k.act, time: k.time, want, missing: want.filter((id) => !got.has(id)), pending: d.pending, n: d.recs.length };
  });
  if (r.act !== 4) throw new Error(`${label}：检查幕 4 第一帧时已不在幕 4（幕 ${r.act}）`);
  if (r.want.length < 6) throw new Error(`${label}：幕 4 会动的东西只有 ${r.want.length} 个，不对`);
  if (r.missing.length) throw new Error(`${label}：幕 4 第一帧（游戏时间 ${r.time.toFixed(2)} 秒）有会动的东西没画出来：${r.missing.join('、')}（共 ${r.want.length} 个，画出 ${r.n}，没取回的图 ${r.pending} 张）`);
  console.log(`  [数据] ${label}：幕 4 第一帧 ${r.want.length} 个会动的东西全部画出（没取回的图 ${r.pending} 张）`);
}

export async function basics(page, label) {
  const r = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, vw: innerWidth,
    emoji: /\p{Extended_Pictographic}/u.test(document.body.innerText),
  }));
  if (r.sw > r.vw) throw new Error(`${label}：出现横向滚动（scrollWidth=${r.sw} > ${r.vw}）`);
  if (r.emoji) throw new Error(`${label}：界面里有 Emoji 图标`);
  const cov = await page.evaluate(() => window.__ch13 && window.__ch13.coverOk);
  if (cov && !cov.ok) throw new Error(`${label}：镜头露出了地面裁片以外的边（越界 ${cov.overshoot.toFixed(1)} 像素）`);
  const stale = await page.evaluate(() => {
    const hint = document.getElementById('ch13-hint');
    const hidden = hint.classList.contains('hidden');
    const t = document.getElementById('ch13-hint-text').textContent;
    return hidden && t ? t : '';
  });
  if (stale) throw new Error(`${label}：提示条已经收起，DOM 里还残留旧提示文字（读屏会读到）：${stale}`);
  const small = await page.evaluate(() => [...document.querySelectorAll('#ch13-root *')].filter((e) => e.offsetParent !== null && e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className + ':' + getComputedStyle(e).fontSize));
  if (small.length) throw new Error(`${label}：有小于 12px 的文字 ${small}`);
}

/** 页面级体检：控制台不得出现触觉被拦截（Blocked call to navigator.vibrate）。 */
export function watchConsole(page) {
  const bad = [];
  page.on('console', (m) => { if (/Blocked call|vibrate/i.test(m.text())) bad.push(m.text()); });
  return bad;
}

/** 经文卡里每一节的文字必须和 bible.json 一模一样。 */
export async function checkCardText(page, h, verses, truth) {
  await h.waitFor(() => page.evaluate((vs) => vs.every((n) => [...document.querySelectorAll('.ch13-verse-ref')].some((e) => e.textContent.endsWith(`13:${n}`))), verses), `经文卡里没有 13:${verses}`, 3000);
  const shown = await page.evaluate(() => [...document.querySelectorAll('.ch13-verse')].map((e) => ({
    ref: e.querySelector('.ch13-verse-ref').textContent, text: e.querySelector('.ch13-verse-text').textContent,
  })));
  for (const n of verses) {
    const hit = shown.find((s) => s.ref.endsWith(`13:${n}`));
    if (!hit) throw new Error(`经文卡里没有 13:${n}`);
    if (hit.text !== truth[n - 1]) throw new Error(`13:${n} 经文和 bible.json 不一致：${hit.text}`);
  }
}

/** 三种「手」：真鼠标、手指触摸（CDP 触摸事件）、合成指针事件。都是单指：按下—移动—抬起。 */
export async function makeHand(kind, page, ctx) {
  const pts = (from, to, steps) => Array.from({ length: steps }, (_, i) => [from[0] + ((to[0] - from[0]) * (i + 1)) / steps, from[1] + ((to[1] - from[1]) * (i + 1)) / steps]);
  if (kind === 'mouse') {
    return async (from, to, steps = 14, hold = 80, gap = 14) => {
      await page.mouse.move(from[0], from[1]); await page.mouse.down();
      for (const p of pts(from, to, steps)) { await page.mouse.move(p[0], p[1]); await page.waitForTimeout(gap); }
      await page.waitForTimeout(hold); await page.mouse.up();
    };
  }
  if (kind === 'touch') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1, radiusX: 10, radiusY: 10, force: 1 }] : [] });
    return async (from, to, steps = 14, hold = 80, gap = 14) => {
      await t('touchStart', from);
      for (const p of pts(from, to, steps)) { await t('touchMove', p); await page.waitForTimeout(gap); }
      await page.waitForTimeout(hold); await t('touchEnd', null);
    };
  }
  // synthetic：和别的工具直接 dispatchEvent(new PointerEvent(...)) 的做法一致
  return async (from, to, steps = 14, hold = 80, gap = 14) => {
    await page.evaluate(async ([from, to, steps, hold, gap]) => {
      const cv = document.getElementById('ch13-canvas');
      const fire = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, bubbles: true, buttons: type === 'pointerup' ? 0 : 1 }));
      fire('pointerdown', from[0], from[1]);
      for (let i = 1; i <= steps; i++) { fire('pointermove', from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps); await new Promise((r) => setTimeout(r, gap)); }
      await new Promise((r) => setTimeout(r, hold));
      fire('pointerup', to[0], to[1]);
    }, [from, to, steps, hold, gap]);
    await page.waitForTimeout(80);
  };
}


// ---------- 整章通关 ----------
const SEQ_STEPS = { 3: ['give', 'given', 'give_done'], 4: ['look', 'look_done'], 5: ['quad', 'quad_done', 'dust', 'dust_done', 'walk', 'walk_done', 'end'] };

/** 页内历史记录器：每 30ms 和每个 adv(0.1) 记一次 (幕, 步骤, 经文) 的变化，并调 validate()；违规累积到 __hist.viol。 */
async function installHistory(page) {
  await page.evaluate(() => {
    const k = window.__ch13;
    const H = (window.__hist = { log: [], viol: [], last: '' });
    const rec = () => {
      const key = k.act + '|' + k.step + '|' + k.verses.join(',');
      if (key !== H.last) { H.last = key; H.log.push({ act: k.act, step: k.step, verses: k.verses, t: k.time }); }
      const v = k.validate();
      if (v.length) H.viol.push(`幕${k.act}/${k.step} t=${k.time.toFixed(1)}：${v.join('；')}`);
    };
    H.timer = setInterval(rec, 30);
    window.__adv = (sec) => { for (let t = 0; t < sec - 1e-9; t += 0.1) { k.advance(0.1); k.renderNow(); rec(); } };
  });
}
const adv = (page, sec) => page.evaluate((s) => window.__adv(s), sec);

/**
 * 用手指事件从头玩到章末（幕 3 → 4 → 5），逐项断言；乱点之后也用它重玩（reuse: true 沿用当前页面，只 restart）。
 * 断言：每一幕都到达、步骤按次序、经文按 8..17 次序各出现一次且与 bible.json 逐字一致、让出要按住 ≥ 1.2 秒、
 * 幕 4 演满 25 秒、四向看完才出 14、两条线都走完才出 17、最后状态正确；全程每 30ms 调 validate() 必须为空。
 */
export async function playChapter({ page, ctx, h, step, go }, handKind, label, { reuse = false, drag: dragIn = null } = {}) {
  const drag = dragIn ?? (await makeHand(handKind, page, ctx));
  const blocked = watchConsole(page);
  if (reuse) await page.evaluate(() => window.__ch13.restart());
  else { await installAudioProbe(ctx); await go('/ch13.html?act=3&qa=1'); }
  await h.waitFor(() => page.evaluate(() => !!window.__ch13 && window.__ch13.validate().join() !== 'validate 还没载入'), `${label}：没有 QA 钩子 / validate（?qa=1）`);
  await h.waitFor(() => page.evaluate(() => !!window.__ch13.audioState), `${label}：声音层没有按需加载出来`, 8000);
  const truth = await page.evaluate(async () => (await (await fetch('/scripture/bible.json')).json()).GEN['13']);
  const vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  await page.waitForTimeout(900);
  await installHistory(page);
  // 声音：每幕结束时体检一次发声日志并清空（日志只留最近 500 条），累计各提示音「真发出声」的次数
  const tally = {};
  const auditAudio = async (tag) => {
    const log = await audioLog(page);
    await assertLog(page, `${label} ${tag}`);
    for (const e of log) if (e.audible) tally[e.name] = (tally[e.name] || 0) + 1;
    await page.evaluate(() => window.__game.clearAudioLog());
  };
  if (!reuse) {
    const p0 = await probe(page);
    if (p0.ctx !== 0) throw new Error(`${label}：还没有任何触摸，就创建了 ${p0.ctx} 个音频上下文（应为 0）`);
  }
  const isMuted = async () => (await probe(page)).muted;
  if (await isMuted()) await page.locator(SOUND_BTN).click(); // 上一轮若停在静音，先打开
  await page.evaluate(() => { window.__game.clearAudioLog(); window.__ch13.clearAudioTrace(); });
  const must = async (cond, msg) => { if (!(await cond())) throw new Error(`${label}：${msg}`); };
  const Q = (e) => q(page, e);

  step(`${label} 幕 3：开场状态合法、一节经文都没有`);
  await must(async () => (await Q('q.act')) === 3 && (await Q('q.step')) === 'give' && (await Q('q.verses.length')) === 0, `开场应是幕 3 / give / 无经文，实际 ${await Q('[q.act,q.step,q.verses]')}`);
  const v0 = await Q('q.validate()');
  if (v0.length) throw new Error(`${label}：开场 validate() 不为空：${v0.join('；')}`);
  await basics(page, `${label} 幕 3 开头`);

  step(`${label} 幕 3：快划 8 步（约 1.1 秒）手指不松——不得交出；慢拖按住够久才交出`);
  const hs = await Q('q.hotspots()');
  const c = (id) => { const t = hs.find((x) => x.id === id); return [t.x + t.w / 2, t.y + t.h / 2]; };
  const [mx, my] = c('marker');
  const ms0 = await Q('q.markerScreen()');
  const Ld = Math.hypot(ms0.lot.x - ms0.home.x, ms0.lot.y - ms0.home.y);
  const beyond = [ms0.lot.x + ((ms0.lot.x - ms0.home.x) / Ld) * 60, ms0.lot.y + ((ms0.lot.y - ms0.home.y) / Ld) * 60];
  // 快划：8 步（约 0.1–0.2 秒）到罗得身后，手指再按 0.6 秒就抬起（总共不到 1 秒，留足余量给机器忙时的耽搁）：此时不得交出
  await drag([mx, my], beyond, 8, 600, 12);
  await must(async () => (await Q("q.step")) === 'give' && (await Q('q.verses.length')) === 0, `快划不到 1 秒就交出了（按下到交出 ${(await Q('q.marker.gaveAfter')).toFixed(2)} 秒，应 ≥ 1.2）`);
  // 先挑回家是按游戏时间走的动画（慢机器上真实 4 秒走不完）：边推进游戏时间边等状态，不按真实时间
  await h.waitFor(async () => { if ((await Q("q.marker.mode")) === 'home') return true; await adv(page, 0.2); return false; }, '快划松手后先挑没有回家（推进 30 秒游戏时间仍没回家）', 30000, 20);
  await drag([mx, my], beyond, 70, 3500, 28);
  await h.waitFor(() => Q('q.verses.includes(8)'), '慢拖到罗得身后没出 13:8', 6000);
  await page.waitForTimeout(500);
  {
    const trace = await page.evaluate(() => window.__ch13.audioTrace());
    const bad = checkTension(trace);
    if (bad) throw new Error(`${label}：让出的张力声不合格：${bad}`);
    const lg = (await audioLog(page)).filter((e) => e.audible);
    const gl = lg.filter((e) => e.name === 'give_land').length;
    if (gl !== 1) throw new Error(`${label}：交出时应恰好一声落点（give_land），实际 ${gl} 声`);
    if (!lg.some((e) => e.name === 'drag_release')) throw new Error(`${label}：快划松手应有一声回落（drag_release），日志里没有`);
    if (!lg.some((e) => e.name === 'drag_tension')) throw new Error(`${label}：拖动时应有张力声（drag_tension），日志里没有`);
    const iv = lg.findIndex((e) => e.name === 'give_land'), it = lg.map((e) => e.name).lastIndexOf('drag_tension');
    if (it > iv) throw new Error(`${label}：次序不对，落点声之前应先有张力声`);
    console.log(`  [数据] ${label}：让出张力声更新 ${trace.length} 次（强度 ${trace[0].strength.toFixed(2)}→${trace[trace.length - 1].strength.toFixed(2)}），落点声 1 声`);
  }
  const gave = await Q('q.marker.gaveAfter');
  if (gave < 1.2) throw new Error(`${label}：按下到交出只用了 ${gave.toFixed(2)} 秒（应 ≥ 1.2）`);
  await adv(page, 5.5);
  await h.waitFor(() => Q('q.verses.includes(9)'), '没出 13:9');
  await adv(page, 2);
  await h.waitFor(() => Q("q.step === 'give_done'"), '幕 3 没走到可继续');
  await checkCardText(page, h, [8, 9], truth);
  await basics(page, `${label} 幕 3 结尾`);
  await auditAudio('幕 3');

  step(`${label} 幕 4：点继续，演满 25 秒才出 13:13 并可继续`);
  await page.locator(BTN).click();
  await h.waitFor(() => Q('q.act === 4'), '没进幕 4');
  await firstFrameAllDrawn(page, label);
  {
    // 静音：点声音按钮后，推进 6 秒游戏时间，日志不得新增、不得有新的声源启动、上下文必须挂起；再点一下恢复，环境声重新铺开
    await page.locator(SOUND_BTN).click();
    // 静音生效是异步的（上下文挂起、声源销毁在下一帧 / 下一个微任务）：先等到「已静音且上下文不再运行、环境声层销毁」这个状态，再以它为基线推进 6 秒游戏时间，
    // 之后日志、声源启动数都不得再增加（判据不变，只是基线取在静音真正生效之后，不按真实毫秒等）
    await h.waitFor(async () => { const q0 = await probe(page); return q0.muted && q0.ctxState !== 'running' && !q0.ambience.length; }, `${label}：点声音按钮后静音没有生效（状态仍是开 / 上下文仍在运行 / 环境声层没销毁）`, 8000, 50);
    const before = await probe(page), n0 = (await audioLog(page)).length;
    await adv(page, 6);
    await page.waitForTimeout(500);
    const after = await probe(page), n1 = (await audioLog(page)).length;
    if (!after.muted) throw new Error(`${label}：点声音按钮后状态仍是开`);
    if (n1 !== n0) throw new Error(`${label}：静音后发声日志新增 ${n1 - n0} 条`);
    if (after.starts !== before.starts) throw new Error(`${label}：静音后仍有 ${after.starts - before.starts} 个声源启动`);
    if (after.ctxState === 'running') throw new Error(`${label}：静音后音频上下文仍在运行`);
    if (after.ambience.length) throw new Error(`${label}：静音后环境声层没有销毁：${after.ambience}`);
    await page.locator(SOUND_BTN).click();
    // 取消静音后声音恢复也是异步的：等状态（不再静音、有新声源启动、水声回来），不按真实 800 毫秒
    await h.waitFor(async () => { const b0 = await probe(page); return !b0.muted && b0.starts > after.starts && b0.ambience.includes('river'); }, `${label}：取消静音后声音没有恢复（水声 / 新声源）`, 10000, 50);
    const back = await probe(page);
    if (back.muted || back.starts <= after.starts) throw new Error(`${label}：取消静音后声音没有恢复（starts ${after.starts}→${back.starts}）`);
    if (!back.ambience.includes('river')) throw new Error(`${label}：幕 4 取消静音后没有水声：${back.ambience}`);
    console.log(`  [数据] ${label}：静音 6 秒日志与声源零新增，上下文 ${after.ctxState}；取消静音后环境声 ${back.ambience}`);
  }
  await adv(page, 12);
  if (await Q("q.step === 'look_done'")) throw new Error(`${label}：幕 4 才演了 12 秒就演完了`);
  await adv(page, 14);
  await h.waitFor(() => Q("q.step === 'look_done'"), '幕 4 没演完');
  await checkCardText(page, h, [10, 11, 12, 13], truth);
  await basics(page, `${label} 幕 4 结尾`);
  await auditAudio('幕 4');

  step(`${label} 幕 5：四向看完才出 13:14、13:15；继续出 13:16；走遍两条线才出 13:17`);
  await page.locator(BTN).click();
  await h.waitFor(() => Q('q.act === 5'), '没进幕 5');
  // 等镜头真的停稳再拖（开场镜头拉远是游戏时间 1.6 秒的缓动，游戏时钟每帧最多走 0.05 秒；
  // 换幕时声音层要建环境声，偶有长帧，固定等 1.8 秒真实时间不保证缓动走完——超宽屏上拖一次的距离随缩放变，会差一点够不到「东」）
  // 开场镜头缓动是按游戏时间走的，帧慢（超宽屏 + 慢机器）时真实 15 秒也走不到 1.8 秒游戏时间：自己推进游戏时间（每次 0.25 秒）再看，
  // 游戏时间走够且相邻两次（间隔 0.25 秒游戏时间）缩放和镜头位置不再变，才算停稳；不按真实毫秒
  await h.waitFor(async () => {
    const a = await Q('[q.time, q.camera.zoom, q.camera.x, q.camera.y]');
    await adv(page, 0.25);
    const b = await Q('[q.time, q.camera.zoom, q.camera.x, q.camera.y]');
    return b[0] >= 1.8 && Math.abs(a[1] - b[1]) < 1e-4 && Math.abs(a[2] - b[2]) < 0.5 && Math.abs(a[3] - b[3]) < 0.5;
  }, `${label}：幕 5 开场镜头没有停稳（推进 30 秒游戏时间仍在动）`, 30000, 20);
  const cx = vp.w / 2, cy = vp.h * 0.4;
  await drag([cx, cy], [cx - 170, cy]);
  await drag([cx, cy], [cx + 170, cy]);
  await drag([cx, cy], [cx + 170, cy]);
  await drag([cx, cy], [cx, cy - 250]);
  await page.waitForTimeout(300);
  await must(async () => (await Q('q.verses.length')) === 0, '三个方向就出了经文');
  await drag([cx, cy], [cx, cy + 250]);
  await drag([cx, cy], [cx, cy + 250]);
  await h.waitFor(() => Q('q.verses.includes(14)'), '四向看完没出 13:14', 8000);
  await adv(page, 5.5);
  await h.waitFor(() => Q('q.verses.includes(15)'), '没出 13:15');
  await checkCardText(page, h, [14, 15], truth);
  await page.locator(BTN).click();
  await h.waitFor(() => Q('q.verses.includes(16)'), '没出 13:16', 4000);
  await adv(page, 5);
  await h.waitFor(() => Q("q.step === 'dust_done'"), '尘沙没铺满');
  await checkCardText(page, h, [16], truth);
  await page.locator(BTN).click();
  await h.waitFor(() => Q("q.step === 'walk'"), '没进走遍');
  await auditAudio('幕 5 看与尘沙');
  const lens = await Q('q.walkLengths');
  const w0 = await Q('q.time');
  const lineWalk = async (idx, from, to, name) => {
    for (let n = 0; n < 40 && !(await Q(`q.walk.done[${idx}]`)); n++) {
      for (let k = 0; k < 60 && (await Q('q.walk.auto')); k++) { await adv(page, 0.5); await page.waitForTimeout(20); }
      await drag(from, to, 8, 60, 12);
      if (!(await Q(`q.walk.done[${idx}]`)) && (await Q('q.verses.includes(17)'))) throw new Error(`${label}：${name}没走完就出了 13:17`);
      await adv(page, 0.8);
    }
    await h.waitFor(() => Q(`q.walk.done[${idx}]`), `${label}：${name}没走完`, 4000);
  };
  await lineWalk(0, [cx, 150], [cx, 480], '纵线');
  if (await Q('q.verses.includes(17)')) throw new Error(`${label}：纵线走完就出了 13:17`);
  await lineWalk(1, [cx - 120, vp.h * 0.45], [cx + 120, vp.h * 0.45], '横线');
  const total = (await Q('q.time')) - w0;
  if (total < 44) throw new Error(`${label}：走遍只用了 ${total.toFixed(1)} 秒（应 ≥ 44 秒）`);
  await must(async () => (await Q('q.step')) === 'walk_done' && !(await Q('q.verses.includes(17)')), '走完应先拉回镜头（walk_done），此时不出 13:17');
  await adv(page, 4);
  await h.waitFor(() => Q('q.verses.includes(17)'), '两条线走完没出 13:17', 8000);
  await checkCardText(page, h, [17], truth);
  await h.waitFor(() => page.locator('#ch13-closing').isVisible(), '没出现收尾卡');
  await basics(page, `${label} 收尾`);
  await page.waitForTimeout(1500);
  await auditAudio('幕 5 走遍与收尾');

  step(`${label} 章末：最后状态正确、历史次序正确、全程 validate 为空`);
  const end = await Q('({ act: q.act, step: q.step, verses: q.verses, walked: q.walked, done: q.walk.done })');
  if (end.act !== 5 || end.step !== 'end' || end.verses.join() !== '14,15,16,17') throw new Error(`${label}：章末状态不对：${JSON.stringify(end)}`);
  if (!end.done[0] || !end.done[1]) throw new Error(`${label}：两条线没有都标记走完：${JSON.stringify(end.done)}`);
  end.walked.forEach((w, i) => { if (w < lens[i] * 0.99) throw new Error(`${label}：第 ${i} 条线只走了 ${w.toFixed(0)} / ${lens[i].toFixed(0)}`); });
  const hist = await page.evaluate(() => ({ log: window.__hist.log, viol: window.__hist.viol }));
  if (hist.viol.length) throw new Error(`${label}：通关途中 validate() 报违规 ${hist.viol.length} 次，第一条：${hist.viol[0]}`);
  // 幕次序、每幕的步骤次序（去掉连续重复后必须正好等于表）、经文第一次出现的次序必须是 8..17 各一次
  const acts = [...new Set(hist.log.map((e) => e.act))];
  if (acts.join() !== '3,4,5') throw new Error(`${label}：幕的到达次序不是 3,4,5：${acts}`);
  for (const a of [3, 4, 5]) {
    const steps = hist.log.filter((e) => e.act === a).map((e) => e.step).filter((s, i, arr) => s !== arr[i - 1]);
    if (steps.join() !== SEQ_STEPS[a].join()) throw new Error(`${label}：幕 ${a} 的步骤次序应为 ${SEQ_STEPS[a]}，实际 ${steps}`);
  }
  const order = [];
  let prev = [], prevAct = 0;
  for (const e of hist.log) { if (e.act !== prevAct) { prev = []; prevAct = e.act; } for (const n of e.verses) if (!prev.includes(n)) order.push(n); prev = e.verses; }
  if (order.join() !== '8,9,10,11,12,13,14,15,16,17') throw new Error(`${label}：经文出现的次序应为 8..17，实际 ${order}`);
  const lookDone = hist.log.find((e) => e.act === 4 && e.step === 'look_done');
  if (lookDone.t < 25) throw new Error(`${label}：幕 4 在 ${lookDone.t.toFixed(1)} 秒就演完了（应 ≥ 25 秒）`);
  const need = { give_land: [1, 1], direction_light: [4, 4], chapter_end: [1, 1], tent_pitch: [1, 3], verse_card: [4, 20], mark_left: [3, 40], wind_rise: [3, 5], step: [10, 400] };
  for (const [k, [lo, hi]] of Object.entries(need)) if ((tally[k] || 0) < lo || (tally[k] || 0) > hi) throw new Error(`${label}：整章「${k}」真发声 ${tally[k] || 0} 次，应在 ${lo}–${hi} 之间；全章 ${JSON.stringify(tally)}`);
  console.log(`  [数据] ${label}：全章真发声的提示音 ${JSON.stringify(tally)}`);
  console.log(`  [数据] ${label}：幕次序 ${acts}，经文次序 ${order}，让出按住 ${gave.toFixed(2)} 秒，走遍 ${total.toFixed(0)} 秒，历史 ${hist.log.length} 条、validate 全程为空`);
  await page.evaluate(() => clearInterval(window.__hist.timer));

  step(`${label} 再玩一次：点按钮回到幕 3、状态合法`);
  await page.locator('#ch13-restart-btn').click();
  await h.waitFor(() => Q("q.act === 3 && q.step === 'give' && q.verses.length === 0"), '点「再玩一次」没回到幕 3 开头');
  const v1 = await Q('q.validate()');
  if (v1.length) throw new Error(`${label}：重玩后 validate() 不为空：${v1.join('；')}`);
  if (blocked.length) throw new Error(`${label}：控制台出现触觉被拦截：${blocked[0]}`);
}
