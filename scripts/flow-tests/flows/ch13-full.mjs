// 第 13 章自动通关剧本（协议第三节「自动通关剧本」）：用手指事件从头玩到章末，手机竖屏、电脑宽屏、合成指针各一遍。
// 断言细节在 ../lib/ch13-play.mjs 的 playChapter：每一幕都到达、步骤与经文按次序、让出 / 演出 / 走遍的最短时间、
// 两条线走完才出 13:17、章末状态正确，全程 validate()（?qa=1）为空。乱点剧本 ch13-chaos 乱点之后也用同一条路径重玩。
import { playChapter } from '../lib/ch13-play.mjs';

export default [
  {
    id: 'ch13-full',
    name: '第 13 章整章通关（手机竖屏 390×844，手指触摸事件）：幕 3 → 4 → 5 到章末，经文按次序，让出 / 演出 / 走遍的最短时间，全程 validate() 为空',
    async run(env) { await playChapter(env, 'touch', '手机竖屏·触摸'); },
  },
  {
    id: 'ch13-full-desktop',
    name: '第 13 章整章通关（电脑宽屏 1297×928，鼠标）：同一条路径',
    open: { viewport: { width: 1297, height: 928 } },
    async run(env) { await playChapter(env, 'mouse', '电脑宽屏·鼠标'); },
  },
  {
    id: 'ch13-full-synthetic',
    name: '第 13 章整章通关（电脑宽屏，合成指针事件）：同一条路径',
    open: { viewport: { width: 1297, height: 928 } },
    async run(env) { await playChapter(env, 'synthetic', '电脑宽屏·合成指针'); },
  },
  {
    id: 'ch13-full-wide',
    name: '第 13 章整章通关（超宽屏 1920×900 / 2560×1080，鼠标）：幕 5 的东西南北四向在这两种屏上也能看齐（镜头到不了 25 公里外时拖到尽头算看过）、地面不露边、开场地面淡入完成',
    open: { viewport: { width: 1920, height: 900 } },
    async run(env) {
      await playChapter(env, 'mouse', '超宽屏 1920·鼠标');
      await env.page.setViewportSize({ width: 2560, height: 1080 });
      await playChapter(env, 'mouse', '超宽屏 2560·鼠标', { reuse: true });
      const r = await env.page.evaluate(() => ({ rev: window.__ch13.groundRevealed, cov: window.__ch13.coverOk.overshoot }));
      if (r.rev < 1 || r.cov > 0) throw new Error(`超宽屏通关后地面应已淡入且不露边：${JSON.stringify(r)}`);
    },
  },
];
