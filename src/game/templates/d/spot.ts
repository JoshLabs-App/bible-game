/** 模板 D 的位置换算：DSpot（会动的东西的实时位置，或站点 + 偏移）→ 世界坐标 / 屏幕坐标。 */
import type { ShellCtx } from '../../shell/types';
import type { DSpot } from './types';

export interface Pt { x: number; y: number }

export const spotWorld = (ctx: ShellCtx, s: DSpot): Pt => {
  if ('mover' in s) { const m = ctx.mover(s.mover); return { x: m.x, y: m.y }; }
  return ctx.site(s.at);
};
export const spotScreen = (ctx: ShellCtx, s: DSpot): Pt => { const w = spotWorld(ctx, s); return ctx.camera.toScreen(w.x, w.y); };
/** 人的身体中心离脚下的屏幕距离（精灵像素 40 随镜头）；站点没有身体。 */
export const bodyUp = (ctx: ShellCtx, s: DSpot): number => ('mover' in s ? 40 * ctx.camera.sprite : 0);

/** 点击热区（屏幕像素）：边长不小于 44（人 56×56，站点 56×56）。 */
export const HIT_MOVER = 56;
export const HIT_SPOT = 56;
export function spotHotspot(ctx: ShellCtx, id: string, s: DSpot): { id: string; x: number; y: number; w: number; h: number } {
  const p = spotScreen(ctx, s), up = bodyUp(ctx, s), side = 'mover' in s ? HIT_MOVER : HIT_SPOT;
  return { id, x: Math.round(p.x - side / 2), y: Math.round(p.y - up - side / 2), w: side, h: side };
}
export const inRect = (h: { x: number; y: number; w: number; h: number }, sx: number, sy: number): boolean => sx >= h.x && sx <= h.x + h.w && sy >= h.y && sy <= h.y + h.h;
