// 第 13 章声音专项（手机竖屏 390×844）：没有手势不创建音频上下文；声音按钮 44×44、不压热点、状态存 localStorage；
// 静音后不创建节点；切后台暂停、回来恢复；一般性的发声断言（交出恰好一声落点、张力随阻力上升……）在 ch13-full，乱点风暴在 ch13-chaos。
import { audioLog, checkLog, installAudioProbe, probe } from '../lib/ch13-audio-check.mjs';
import { SOUND_BTN, makeHand } from '../lib/ch13-play.mjs';

async function open(env, act = 3) {
  const { page, h, go } = env;
  await go(`/ch13.html?act=${act}&qa=1`);
  await h.waitFor(() => page.evaluate(() => !!window.__ch13 && window.__ch13.validate().join() !== 'validate 还没载入'), '没有 QA 钩子');
  await h.waitFor(() => page.evaluate(() => !!window.__ch13.audioState), '声音层没有按需加载出来', 8000);
  await page.waitForTimeout(500);
}
const hide = (page, on) => page.evaluate((on) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, on);

export default [
  {
    id: 'ch13-audio',
    name: '第 13 章声音专项：首次进入没有手势不创建音频上下文；声音按钮 ≥ 44×44 且不压热点（竖屏 / 宽屏 / 横屏手机）、有 SVG 图标无 Emoji；点按钮切换并存 localStorage（刷新后保持）；静音零节点；切后台暂停、回来恢复',
    async run(env) {
      const { page, ctx, step } = env;
      await installAudioProbe(ctx);
      step('首次进入：无手势不创建上下文，按钮默认「开」');
      await open(env);
      let p = await probe(page);
      if (p.ctx !== 0) throw new Error(`没有任何手势就创建了 ${p.ctx} 个音频上下文`);
      const btn = await page.evaluate((sel) => { const b = document.querySelector(sel); const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.x, y: r.y, svg: !!b.querySelector('svg'), emoji: /\p{Extended_Pictographic}/u.test(b.textContent), on: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label') }; }, SOUND_BTN);
      if (btn.w < 44 || btn.h < 44) throw new Error(`声音按钮只有 ${btn.w}×${btn.h}，应 ≥ 44×44`);
      if (!btn.svg || btn.emoji) throw new Error('声音按钮应是 SVG 图标、不能有 Emoji / 文字图标');
      if (btn.on !== 'true') throw new Error('首次进入声音按钮应是「开」');

      step('按钮不压任何热点（三种屏：竖屏手机 / 宽屏电脑 / 横屏手机；三幕）');
      for (const [w, hh] of [[390, 844], [1297, 928], [844, 390], [320, 568]]) {
        await page.setViewportSize({ width: w, height: hh });
        for (const act of [3, 4, 5]) {
          await page.goto(env.base + `/ch13.html?act=${act}&qa=1`, { waitUntil: 'load', timeout: 30000 });
          await env.h.waitFor(() => page.evaluate(() => !!window.__ch13 && window.__ch13.validate().join() !== 'validate 还没载入'), '没有 QA 钩子');
          await env.h.waitFor(() => page.evaluate(() => !!window.__ch13.audioState), '声音层没有按需加载出来', 8000);
          const hit = await page.evaluate((sel) => {
            const b = document.querySelector(sel).getBoundingClientRect();
            const r = { w: b.width, h: b.height, inView: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight };
            const over = window.__ch13.hotspots().filter((t) => t.x < b.right && t.x + t.w > b.left && t.y < b.bottom && t.y + t.h > b.top).map((t) => t.id);
            return { ...r, over };
          }, SOUND_BTN);
          if (hit.over.length) throw new Error(`${w}×${hh} 幕 ${act}：声音按钮压住了热点 ${hit.over}`);
          if (!hit.inView) throw new Error(`${w}×${hh} 幕 ${act}：声音按钮跑出了屏幕`);
          if (hit.w < 44 || hit.h < 44) throw new Error(`${w}×${hh}：声音按钮 ${hit.w}×${hit.h} 小于 44×44`);
        }
      }
      await page.setViewportSize({ width: 390, height: 844 });

      step('点按钮：关 → localStorage 记住 → 刷新后仍是关；静音时拖动不创建上下文也不启动声源');
      await open(env);
      await page.locator(SOUND_BTN).click();
      p = await probe(page);
      if (!p.muted) throw new Error('点按钮后总开关没关');
      const stored = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([k]) => /audio/i.test(k)))));
      if (!/enabled\\":false/.test(stored)) throw new Error(`localStorage 没有记住静音：${stored}`);
      await open(env);
      p = await probe(page);
      const label = await page.getAttribute(SOUND_BTN, 'aria-pressed');
      if (!p.muted || label !== 'false') throw new Error(`刷新后应保持静音，实际 muted=${p.muted} aria-pressed=${label}`);
      const base = await probe(page);
      const drag = await makeHand('touch', page, ctx);
      const hs = await page.evaluate(() => window.__ch13.hotspots());
      const m = hs.find((t) => t.id === 'marker');
      await drag([m.x + m.w / 2, m.y + m.h / 2], [195, 560], 20, 400, 20);
      await page.waitForTimeout(600);
      const q = await probe(page);
      const lg = await audioLog(page);
      if (q.ctx !== base.ctx || q.starts !== base.starts) throw new Error(`静音时创建了上下文 / 启动了声源：${JSON.stringify([base, q])}`);
      if (lg.some((e) => e.audible)) throw new Error('静音时日志里有真发声的提示音');

      step('再点按钮：打开；之后一次触摸才创建上下文，发出声音');
      await page.locator(SOUND_BTN).click();
      await page.waitForTimeout(600);
      p = await probe(page);
      if (p.muted) throw new Error('再点按钮没打开');
      if (p.ctx < 1) throw new Error('点开声音按钮（一次用户手势）后应创建音频上下文');
      const bad = checkLog(await audioLog(page));
      if (bad.length) throw new Error(bad.join('；'));

      step('切后台：全部停掉、上下文挂起；回前台：按原电平恢复环境声');
      const before = await probe(page);
      if (!before.ambience.length) throw new Error('开着声音时应有环境声');
      await hide(page, true);
      await page.waitForTimeout(500);
      const bg = await probe(page);
      if (bg.ambience.length || bg.ctxState === 'running') throw new Error(`切后台后仍在响：${JSON.stringify(bg)}`);
      const nb = (await audioLog(page)).length;
      await page.evaluate(() => window.__ch13.advance(3));
      await page.waitForTimeout(300);
      if ((await audioLog(page)).filter((e) => e.audible).length > (await audioLog(page)).slice(0, nb).filter((e) => e.audible).length) throw new Error('在后台时日志里仍有新的真发声');
      await hide(page, false);
      await page.waitForTimeout(800);
      const back = await probe(page);
      if (!back.ambience.length) throw new Error(`回前台后环境声没有恢复：${JSON.stringify(back)}`);

      for (const hold of [3500, 6500]) {
        step(`第一次触摸就是整个让出（手指没抬起，声音还没解锁），让出后手指再按 ${hold / 1000} 秒才抬手：抬手后补发一声落点，且恰好一声（不能按真实时间过期）`);
        await open(env);
        p = await probe(page);
        if (p.ctx !== 0) throw new Error('重新进入后、手势之前不应有上下文');
        const hs2 = await page.evaluate(() => window.__ch13.hotspots());
        const m2 = hs2.find((t) => t.id === 'marker');
        const ms = await page.evaluate(() => window.__ch13.markerScreen());
        const Ld = Math.hypot(ms.lot.x - ms.home.x, ms.lot.y - ms.home.y);
        const beyond = [ms.lot.x + ((ms.lot.x - ms.home.x) / Ld) * 60, ms.lot.y + ((ms.lot.y - ms.home.y) / Ld) * 60];
        const drag2 = await makeHand('touch', page, ctx);
        await drag2([m2.x + m2.w / 2, m2.y + m2.h / 2], beyond, 70, hold, 28);
        await env.h.waitFor(() => page.evaluate(() => window.__ch13.verses.includes(8)), '没出 13:8', 6000);
        await page.waitForTimeout(900);
        const gl = (await audioLog(page)).filter((e) => e.audible && e.name === 'give_land').length;
        if (gl !== 1) throw new Error(`第一次触摸完成让出：抬手后落点声应恰好 1 声，实际 ${gl}`);
      }
    },
  },
];
