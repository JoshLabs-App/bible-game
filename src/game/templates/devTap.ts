/**
 * 开发假章用的最小模板「点亮」：点亮每一个亮点就做完。只在开发和测试里登记（templates/dev.ts），不进线上。
 * 用来演示 Template 接口的全部钩子（init / update / pointer / done / hotspots / draw / validate）。
 */
import type { At } from '../../data/chapters/types';
import type { DrawLayer, Hotspot, ShellCtx, ShellPointer, Template } from '../shell/types';

export interface DevTapConfig { points: At[] }
interface State { cfg: DevTapConfig; lit: boolean[]; down: number }

/** 亮点的点击区边长（屏幕 CSS 像素），不小于 44。 */
const HIT = 56;

const spots = (s: State, ctx: ShellCtx, cfg: DevTapConfig): Hotspot[] =>
  cfg.points.flatMap((p, i) => {
    if (s.lit[i]) return [];
    const w = ctx.site(p), sp = ctx.camera.toScreen(w.x, w.y);
    return [{ id: `t${i}`, x: sp.x - HIT / 2, y: sp.y - HIT / 2, w: HIT, h: HIT }];
  });

export const devTap: Template<DevTapConfig, State> = {
  id: 'dev-tap',
  init(_ctx, cfg) { return { cfg, lit: cfg.points.map(() => false), down: -1 }; },
  update() { /* 没有每帧逻辑 */ },
  pointer(s, ev: ShellPointer, ctx) {
    const hs = spots(s, ctx, s.cfg);
    const hit = hs.find((h) => ev.sx >= h.x && ev.sx <= h.x + h.w && ev.sy >= h.y && ev.sy <= h.y + h.h);
    if (ev.kind === 'down') s.down = hit ? Number(hit.id.slice(1)) : -1;
    else if (ev.kind === 'up') { if (hit && s.down === Number(hit.id.slice(1))) s.lit[s.down] = true; s.down = -1; }
    else if (ev.kind === 'cancel') s.down = -1;
  },
  done: (s) => s.lit.every(Boolean),
  hotspots: (s, ctx) => spots(s, ctx, s.cfg),
  draw(s, layer: DrawLayer, ctx) {
    const c = layer.ctx;
    s.cfg.points.forEach((p, i) => {
      const w = ctx.site(p), sp = layer.cam.toScreen(w.x, w.y);
      c.beginPath();
      c.arc(sp.x, sp.y, s.lit[i] ? 12 : 16 + Math.sin(layer.time * 3) * 2, 0, Math.PI * 2);
      c.fillStyle = layer.token(s.lit[i] ? '--status-ok' : '--gold-bright');
      c.globalAlpha = s.lit[i] ? 0.9 : 0.6;
      c.fill();
      c.globalAlpha = 1;
    });
  },
  validate(s, _ctx) {
    const bad: string[] = [];
    const n = s.cfg.points.length;
    if (s.lit.length !== n) bad.push(`点亮数组长度 ${s.lit.length} 不等于亮点数 ${n}`);
    if (!Number.isInteger(s.down) || s.down < -1 || s.down >= n) bad.push(`按住的亮点编号 ${s.down} 不合法`);
    if (s.down >= 0 && s.lit[s.down]) bad.push('按住的是已点亮的亮点');
    return bad;
  },
  snapshot: (s) => ({ lit: [...s.lit], down: s.down }),
};
