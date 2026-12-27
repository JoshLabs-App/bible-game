// 第 13 章试玩样板（ch13.html）剧本。测的是 ch13.html，不是主站 index.html。
// ch13-lift（手机宽 + 鼠标）、ch13-lift-touch（手机宽 + 手指触摸）、ch13-lift-desktop（电脑宽 + 鼠标 + 合成指针事件）：
// 三条走同一套「两次举目」流程（含让出手感、锁镜头、走遍线长等细节断言）；整章通关与乱点见 ch13-full.mjs、ch13-chaos.mjs，
// 手 / 体检 / 经文比对等共用件在 ../lib/ch13-play.mjs。以后加 ch13-front（幕 1–2）。
import { BTN, q, basics, firstFrameAllDrawn, watchConsole, checkCardText, makeHand } from '../lib/ch13-play.mjs';

/** 幕 3 → 5 完整一遍。 */
async function playLoop({ page, ctx, h, step, go }, hand, { desktopExtra = false } = {}) {
  const drag = await makeHand(hand, page, ctx);
  const blocked = watchConsole(page);
  await go('/ch13.html?act=3&qa=1');
  await h.waitFor(() => page.evaluate(() => !!window.__ch13), '没有 QA 钩子（?qa=1）');
  const truth = await page.evaluate(async () => (await (await fetch('/scripture/bible.json')).json()).GEN['13']);
  const vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  await page.waitForTimeout(900);
  await basics(page, '幕 3 开头');
  // 开场地面：首屏瓦片先合成好再淡入（不露低清块）；空闲时后几幕的镜头瓦片也预热好
  await h.waitFor(() => q(page, 'q.groundRevealed >= 1'), '地面 8 秒内没有淡入完成', 8000);
  await h.waitFor(() => q(page, 'q.groundWarm'), '下一幕的地面瓦片 25 秒内没有预热完（或停）', 25000);

  step('幕 3：点空处没有反应');
  await page.mouse.click(vp.w * 0.7, vp.h * 0.3);
  if ((await q(page, 'q.verses.length')) !== 0) throw new Error('没拖给罗得就出了经文');

  step('幕 3：拖到一半松手，先挑缓缓回到亚伯兰身边，不弹失败提示');
  const hs = await q(page, 'q.hotspots()');
  const c = (id) => { const t = hs.find((x) => x.id === id); return [t.x + t.w / 2, t.y + t.h / 2]; };
  const [mx, my] = c('marker');
  const [lx, ly] = c('lot');
  const ms0 = await q(page, 'q.markerScreen()');
  const Ld = Math.hypot(ms0.lot.x - ms0.home.x, ms0.lot.y - ms0.home.y);
  const ux = (ms0.lot.x - ms0.home.x) / Ld, uy = (ms0.lot.y - ms0.home.y) / Ld;
  const half = [ms0.home.x + ux * Ld * 0.5, ms0.home.y + uy * Ld * 0.5];
  // 橡皮筋：手指拖到半途的那一刻（还没停满 0.35 秒），标记至少落后手指 40 屏幕像素；
  // 手指停住以后标记会继续朝手指靠拢（见下面「停在罗得身上」一步），所以要在手指刚到、还没停满时量
  const halfDrag = drag([mx, my], half, 20, 2200, 25);
  halfDrag.catch(() => {});
  // 拖动期间和手指刚到半途的 0.3 秒内每 40 毫秒量一次，取最大落后量（手指停满 0.35 秒以后标记才会开始靠拢）
  let lag = 0;
  for (let t = 0; t < 20 * 25 + 300; t += 40) {
    const m1 = await q(page, 'q.markerScreen()');
    const fg = m1.finger ?? { x: m1.x, y: m1.y };
    lag = Math.max(lag, Math.hypot(fg.x - m1.x, fg.y - m1.y));
    await page.waitForTimeout(40);
  }
  console.log(`  [数据] 幕 3 手指拖到半途时标记最多落后手指 ${lag.toFixed(1)} 像素（全程 ${Ld.toFixed(0)} 像素）`);
  if (lag < 40) throw new Error(`半途标记只落后手指 ${lag.toFixed(1)} 像素（应 ≥ 40）`);
  if (await q(page, "q.step !== 'give'")) throw new Error('才拖到半途就交出了');
  await halfDrag;
  await h.waitFor(() => q(page, "q.marker.mode === 'home'"), '松手后先挑没有回家', 4000);
  if ((await q(page, 'q.verses.length')) !== 0) throw new Error('只拖了一半就出了经文');
  if (/失败|不对|再试/.test(await page.evaluate(() => document.getElementById('ch13-hint-text').textContent))) throw new Error('提前松手弹出了失败提示');

  step('幕 3：快划 8 步直到罗得身后，手指不松——1.2 秒内不得交出');
  const beyond = [ms0.lot.x + ux * 60, ms0.lot.y + uy * 60];
  const tFast = Date.now();
  let fastGave = null;
  const watch = (async () => { while (Date.now() - tFast < 1150) { if (await q(page, "q.step !== 'give'")) { fastGave = Date.now() - tFast; return; } await page.waitForTimeout(20); } })();
  await Promise.all([drag([mx, my], beyond, 8, 1000, 12), watch]);
  console.log(`  [数据] 幕 3 快划 8 步（手指约 0.1 秒到位）后 1.15 秒内${fastGave === null ? '没有交出' : '交出了，用时 ' + fastGave + ' 毫秒'}`);
  if (fastGave !== null) throw new Error(`快划 8 步 ${fastGave} 毫秒就交出了（1.2 秒内不得交出）`);
  await h.waitFor(() => q(page, "q.marker.mode === 'home'"), '快划松手后先挑没有回家', 4000);

  step('幕 3：手指停在罗得身上按住不动——先挑自己走过去，合理时间内交出；等待时提示是「按住别松手」；不早于 1.2 秒');
  {
    const onLot = [ms0.lot.x, ms0.lot.y];
    const t0 = Date.now();
    let gaveMs = null;
    const hints = new Set();
    const markerFrac = [];
    const watchHold = (async () => {
      while (Date.now() - t0 < 7500) {
        if (await q(page, "q.step !== 'give'")) { gaveMs = Date.now() - t0; return; }
        hints.add(await page.evaluate(() => document.getElementById('ch13-hint-text').textContent));
        const m = await q(page, 'q.markerScreen()');
        markerFrac.push(Math.hypot(m.x - ms0.home.x, m.y - ms0.home.y) / Ld);
        await page.waitForTimeout(60);
      }
    })();
    await Promise.all([drag([mx, my], onLot, 10, 6500, 15), watchHold]);
    console.log(`  [数据] 幕 3 手指停在罗得身上不动：${gaveMs === null ? '7.5 秒内没有交出' : '交出用时 ' + gaveMs + ' 毫秒'}；等待中见过的提示：${[...hints].join(' | ')}；标记最远走到全程的 ${(Math.max(...markerFrac) * 100).toFixed(0)}%`);
    if (gaveMs === null) throw new Error('手指停在罗得身上按住不动，7.5 秒内标记没有走过去交出');
    if (gaveMs < 1200) throw new Error(`手指停在罗得身上不动 ${gaveMs} 毫秒就交出了（不得早于 1.2 秒）`);
    if (gaveMs > 6500) throw new Error(`手指停在罗得身上不动 ${gaveMs} 毫秒才交出（应在 6.5 秒内）`);
    if (!hints.has('按住别松手，它正慢慢过去')) throw new Error(`手指停在罗得身上等待时，提示应是「按住别松手，它正慢慢过去」，实际见到：${[...hints].join(' | ')}`);
    if (!(Math.max(...markerFrac) > 0.7)) throw new Error('等待期间标记没有明显朝罗得靠拢');
    // 重来一遍，后面接着测慢拖
    await q(page, 'q.restart()');
    await page.waitForTimeout(500);
    await h.waitFor(() => q(page, "q.step === 'give' && q.marker.mode === 'home'"), '重置后先挑没有回到家');
  }

  step('幕 3：慢拖到罗得才交出（出 13:8），再出 13:9');
  await drag([mx, my], beyond, 70, 3500, 28);
  await h.waitFor(() => q(page, 'q.verses.includes(8)'), '慢拖到罗得身后没出 13:8', 6000);
  const slowGa = await q(page, 'q.marker.gaveAfter');
  console.log(`  [数据] 幕 3 慢拖交出用时 ${slowGa.toFixed(2)} 秒`);
  if (slowGa < 1.2) throw new Error(`按下到交出只用了 ${slowGa} 秒（应 ≥ 1.2）`);
  await q(page, 'q.advance(5.5)');
  await h.waitFor(() => q(page, 'q.verses.includes(9)'), '没出 13:9');
  await checkCardText(page, h, [8, 9], truth);
  await h.waitFor(() => q(page, "q.step === 'give_done'"), '幕 3 没有走到可继续');
  await basics(page, '幕 3 结尾');

  step('幕 4：点继续，罗得举目，镜头被锁住');
  await page.locator(BTN).click();
  await h.waitFor(() => q(page, 'q.act === 4'), '没进幕 4');
  await firstFrameAllDrawn(page, '幕 4 开头');
  if (!(await q(page, 'q.camera.locked'))) throw new Error('幕 4 镜头没有锁定');
  await q(page, 'q.advance(26)');
  await page.waitForTimeout(500);
  await h.waitFor(() => q(page, "q.step === 'look_done'"), '幕 4 没演完');
  const cam0 = await q(page, 'q.camera');
  await drag([vp.w * 0.5, vp.h * 0.35], [vp.w * 0.15, vp.h * 0.55]);
  await drag([vp.w * 0.15, vp.h * 0.55], [vp.w * 0.8, vp.h * 0.2]);
  const cam1 = await q(page, 'q.camera');
  if (Math.abs(cam0.x - cam1.x) > 0.01 || Math.abs(cam0.y - cam1.y) > 0.01) throw new Error(`幕 4 锁定期间拖动改变了镜头：${JSON.stringify(cam0)} → ${JSON.stringify(cam1)}`);
  const v4 = await q(page, 'q.verses');
  if (v4.join() !== '10,11,12,13') throw new Error(`幕 4 经文应为 10–13，实际 ${v4}`);
  await checkCardText(page, h, [10, 11, 12, 13], truth);
  await basics(page, '幕 4 结尾');

  step('幕 5：先看东西南，没到四向不出 14 节');
  await page.locator(BTN).click();
  await h.waitFor(() => q(page, 'q.act === 5'), '没进幕 5');
  if (await q(page, 'q.camera.locked')) throw new Error('幕 5 镜头应该解锁');
  await page.waitForTimeout(1800);
  const cx = vp.w / 2, cy = vp.h * 0.4;
  await drag([cx, cy], [cx - 170, cy]); // 手指向左 → 看东边
  await drag([cx, cy], [cx + 170, cy]);
  await drag([cx, cy], [cx + 170, cy]); // 看西边
  await drag([cx, cy], [cx, cy - 250]); // 看南边
  await page.waitForTimeout(300);
  const seen3 = await q(page, 'q.dirSeen');
  if (!(seen3.e && seen3.w && seen3.s) || seen3.n) throw new Error(`东西南应已看过、北还没有：${JSON.stringify(seen3)}`);
  if ((await q(page, 'q.verses.length')) !== 0) throw new Error('三个方向就出了经文');
  const chips = await page.evaluate(() => ({
    buttons: document.querySelectorAll('#ch13-chips button, #ch13-chips [role=button]').length,
    n: document.querySelectorAll('#ch13-chips .ch13-seen').length,
    on: document.querySelectorAll('#ch13-chips .ch13-seen.on').length,
    pe: getComputedStyle(document.querySelector('#ch13-chips .ch13-seen')).pointerEvents,
    bg: getComputedStyle(document.querySelector('#ch13-chips .ch13-seen')).backgroundColor,
    border: getComputedStyle(document.querySelector('#ch13-chips .ch13-seen')).borderTopWidth,
  }));
  if (chips.buttons || chips.n !== 4 || chips.on !== 3 || chips.pe !== 'none' || chips.border !== '0px' || chips.bg !== 'rgba(0, 0, 0, 0)') throw new Error(`四个方向应是不像按钮的状态提示（看过的 3 个亮起）：${JSON.stringify(chips)}`);

  step('幕 5：看北边，四向亮齐，出 13:14、13:15');
  await drag([cx, cy], [cx, cy + 250]);
  await drag([cx, cy], [cx, cy + 250]);
  await h.waitFor(() => q(page, 'q.verses.includes(14)'), '四向看完没出 13:14', 8000);
  await q(page, 'q.advance(5.5)');
  await h.waitFor(() => q(page, 'q.verses.includes(15)'), '没出 13:15');
  await checkCardText(page, h, [14, 15], truth);
  await basics(page, '幕 5 四向');

  step('幕 5：点继续，尘沙铺满，出 13:16');
  await page.locator(BTN).click();
  await h.waitFor(() => q(page, 'q.verses.includes(16)'), '没出 13:16', 4000);
  await q(page, 'q.advance(5)');
  await h.waitFor(() => q(page, "q.step === 'dust_done'"), '尘沙没铺满');
  await checkCardText(page, h, [16], truth);

  step('幕 5：走遍——线长（纵 ≥ 100 公里、横 ≥ 75 公里），线不压在水上，镜头拉远跟随');
  await page.locator(BTN).click();
  await h.waitFor(() => q(page, "q.step === 'walk'"), '没进走遍');
  const lens = await q(page, 'q.walkLengths');
  console.log(`  [数据] 走遍：纵线 ${(lens[0] / 30).toFixed(0)} 公里（${lens[0].toFixed(0)} 单位），横线 ${(lens[1] / 30).toFixed(0)} 公里（${lens[1].toFixed(0)} 单位）`);
  if (lens[0] < 3000 || lens[1] < 2250) throw new Error(`走遍的线太短：纵 ${lens[0].toFixed(0)}、横 ${lens[1].toFixed(0)} 单位（应 ≥ 3000、≥ 2250；1 公里 = 30 单位）`);
  const wet = await page.evaluate(() => {
    const k = window.__ch13; const bad = [];
    k.walkLines.forEach((pts, li) => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0; d <= L; d += 40) {
          const w = k.toMainWorld(a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L);
          const bio = k.groundBiome(w.wx, w.wy);
          if (bio && bio.water > 0.3) bad.push([li, Math.round(d)]);
        }
      }
    });
    return bad;
  });
  if (wet.length) throw new Error(`走遍的线有 ${wet.length} 处压在水上：${JSON.stringify(wet.slice(0, 4))}`);
  const vs = await q(page, 'q.viewScale');
  const w0 = await q(page, 'q.time');
  const lineWalk = async (idx, from, to, label) => {
    for (let n = 0; n < 40 && !(await q(page, `q.walk.done[${idx}]`)); n++) {
      for (let k = 0; k < 60 && (await q(page, 'q.walk.auto')); k++) { await q(page, 'q.advance(0.5)'); await page.waitForTimeout(20); }
      const z = (await q(page, 'q.camera')).zoom;
      if (z > 0.55 * vs) throw new Error(`${label}：走线时镜头没有拉远（缩放 ${z.toFixed(2)}，应 ≤ ${(0.55 * vs).toFixed(2)}）`);
      await drag(from, to, 8, 60, 12);
      if (!(await q(page, `q.walk.done[${idx}]`)) && (await q(page, 'q.verses.includes(17)'))) throw new Error(`${label}：线没走完就出了 13:17`);
      await q(page, 'q.advance(0.8)'); await page.waitForTimeout(40);
    }
    await h.waitFor(() => q(page, `q.walk.done[${idx}]`), `${label}没走完`, 4000);
  };
  const y0 = 150;
  await lineWalk(0, [cx, y0], [cx, y0 + 330], '纵线');
  const wv = await q(page, 'q.time') - w0;
  const wk = await q(page, 'q.walked');
  console.log(`  [数据] 纵线走完：游戏内 ${wv.toFixed(1)} 秒（含走向起点），走过 ${wk[0].toFixed(0)} 单位`);
  if (wk[0] < lens[0] * 0.99) throw new Error(`纵线只走了 ${wk[0].toFixed(0)} / ${lens[0].toFixed(0)}`);
  if (wv < 20) throw new Error(`纵线只用了 ${wv.toFixed(1)} 秒走完（脚步有上限，应 ≥ 20 秒）`);
  if (await q(page, 'q.verses.includes(17)')) throw new Error('纵线走完就出了 13:17');
  step('幕 5：横线走完，镜头拉回、整条路迹摆出来，再出 13:17');
  await lineWalk(1, [cx - 120, vp.h * 0.45], [cx + 120, vp.h * 0.45], '横线');
  const total = (await q(page, 'q.time')) - w0;
  console.log(`  [数据] 两条线走完：游戏内 ${total.toFixed(1)} 秒，走过 ${(await q(page, 'q.walked')).map((x) => x.toFixed(0))} 单位`);
  if (total < 44) throw new Error(`走遍只用了 ${total.toFixed(1)} 秒（应 ≥ 44 秒；旧版只有十几秒）`);
  if ((await q(page, 'q.step')) !== 'walk_done' || (await q(page, 'q.verses.includes(17)'))) throw new Error('走完以后应先拉回镜头（walk_done），此时不出 13:17');
  await q(page, 'q.advance(2.5)');
  const zBack = (await q(page, 'q.camera')).zoom;
  if (zBack > 0.4 * vs * 0.6) throw new Error(`走完后镜头没有拉回（走线缩放 0.4×${vs.toFixed(2)}，拉回后只到 ${zBack.toFixed(3)}，应 ≤ ${(0.4 * vs * 0.6).toFixed(3)}）`);
  await q(page, 'q.advance(1.2)');
  await h.waitFor(() => q(page, 'q.verses.includes(17)'), '两条线走完没出 13:17', 8000);
  await checkCardText(page, h, [17], truth);
  await h.waitFor(() => page.locator('#ch13-closing').isVisible(), '没出现收尾卡');
  const closing = await page.evaluate(() => document.getElementById('ch13-closing').innerText);
  const allText = await page.evaluate(() => document.body.innerText + document.title);
  if (/试玩|样板|还没做|第一版/.test(closing + allText)) throw new Error(`页面文案里有开发说明：${closing}`);
  if (!/再玩一次/.test(closing)) throw new Error('收尾没有「再玩一次」');
  await basics(page, '收尾');
  if (blocked.length) throw new Error(`控制台出现触觉被拦截：${blocked[0]}`);
}

export default [
  {
    id: 'ch13-lift',
    name: '第 13 章两次举目（手机宽，鼠标）：手指拖到罗得身上才出经文；幕 4 锁定镜头；四向看完才出 14–15；两条线走完才出 17；经文与 bible.json 一致',
    async run(env) { await playLoop(env, 'mouse'); },
  },
  {
    id: 'ch13-lift-touch',
    name: '第 13 章两次举目（手机宽，手指触摸事件）：同一套流程',
    async run(env) { await playLoop(env, 'touch'); },
  },
  {
    id: 'ch13-lift-desktop',
    name: '第 13 章两次举目（电脑宽 1297×928，鼠标）：同一套流程；另外合成指针事件也能把先挑交出去',
    open: { viewport: { width: 1297, height: 928 } },
    async run(env) {
      const { page, h, step, go } = env;
      step('电脑宽：合成指针事件（pointerId 无真实指针）拖到罗得身上');
      await go('/ch13.html?act=3&qa=1');
      await h.waitFor(() => page.evaluate(() => !!window.__ch13), '没有 QA 钩子');
      await page.waitForTimeout(700);
      const syn = await makeHand('synthetic', page, env.ctx);
      const hs = await q(page, 'q.hotspots()');
      const c = (id) => { const t = hs.find((x) => x.id === id); return [t.x + t.w / 2, t.y + t.h / 2]; };
      const ms = await q(page, 'q.markerScreen()');
      const Ld = Math.hypot(ms.lot.x - ms.home.x, ms.lot.y - ms.home.y);
      const beyond = [ms.lot.x + ((ms.lot.x - ms.home.x) / Ld) * 60, ms.lot.y + ((ms.lot.y - ms.home.y) / Ld) * 60];
      await syn(c('marker'), beyond, 60, 3500, 28);
      await h.waitFor(() => q(page, 'q.verses.includes(8)'), '合成指针事件把先挑拖到罗得身上没出 13:8');
      await playLoop(env, 'mouse');
    },
  },
];
