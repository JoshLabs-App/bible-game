/**
 * 开发假章用的最小模板「带路」：按住领头的人，他追着手指走，走到终点圈里就做完（牧群跟着他走）。
 * 只在开发和测试里登记。它让外壳的 Mover / Herd / 朝向检查有真东西可查（人、羊、牛都会动）。
 */
import type { At } from '../../data/chapters/types';
import type { DrawLayer, Hotspot, ShellPointer, Template } from '../shell/types';

export interface DevWalkConfig { walker: string; goal: At; goalRadius: number }
interface State { cfg: DevWalkConfig; target: { x: number; y: number } | null; reached: boolean }

const GRAB_W = 64, GRAB_H = 96;

export const devWalk: Template<DevWalkConfig, State> = {
  id: 'dev-walk',
  init(_ctx, cfg) { return { cfg, target: null, reached: false }; },
  update(s, dt, ctx) {
    const cfg = s.cfg;
    const m = ctx.mover(cfg.walker);
    if (s.target && !s.reached) m.chase(s.target.x, s.target.y, dt, m.naturalSpeed({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite }) * 0.8);
    const g = ctx.site(cfg.goal);
    if (!s.reached && Math.hypot(m.x - g.x, m.y - g.y) <= cfg.goalRadius) { s.reached = true; s.target = null; }
  },
  pointer(s, ev: ShellPointer, ctx) {
    const m = ctx.mover(s.cfg.walker), p = ctx.camera.toScreen(m.x, m.y);
    if (ev.kind === 'down') {
      if (Math.abs(ev.sx - p.x) <= GRAB_W / 2 && ev.sy <= p.y + 8 && ev.sy >= p.y - GRAB_H) s.target = { x: ev.wx, y: ev.wy };
    } else if (ev.kind === 'move') { if (s.target) s.target = { x: ev.wx, y: ev.wy }; }
    else s.target = null;
  },
  done: (s) => s.reached,
  hotspots(s, ctx): Hotspot[] {
    const m = ctx.mover(s.cfg.walker), p = ctx.camera.toScreen(m.x, m.y);
    return [{ id: 'walker', x: p.x - GRAB_W / 2, y: p.y - GRAB_H, w: GRAB_W, h: GRAB_H + 8 }];
  },
  draw(s, layer: DrawLayer, ctx) {
    const cfg = s.cfg, c = layer.ctx;
    const g = ctx.site(cfg.goal), sp = layer.cam.toScreen(g.x, g.y);
    c.beginPath();
    c.ellipse(sp.x, sp.y, cfg.goalRadius * layer.cam.zoom, cfg.goalRadius * layer.cam.zoom * 0.4, 0, 0, Math.PI * 2);
    c.strokeStyle = layer.token(s.reached ? '--status-ok' : '--gold-bright');
    c.lineWidth = 2;
    c.stroke();
  },
  validate(s, ctx) {
    const bad: string[] = [];
    if (s.target && (!Number.isFinite(s.target.x) || !Number.isFinite(s.target.y))) bad.push('目标点不是有限数字');
    if (s.reached && s.target) bad.push('已到终点，却还有追随的目标');
    const m = ctx.mover(s.cfg.walker), g = ctx.site(s.cfg.goal);
    if (s.reached && Math.hypot(m.x - g.x, m.y - g.y) > s.cfg.goalRadius + 1) bad.push('标记为到达，人却不在终点圈内');
    return bad;
  },
  snapshot: (s) => ({ target: s.target, reached: s.reached }),
};
