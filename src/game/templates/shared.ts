/** 模板共用小件：计时器（先到先触发的顺序与第 13 章样板逐字相同）、会动的东西的点击热区。 */
import type { Hotspot, ShellCtx } from '../shell/types';

export interface Timer { at: number; fn: () => void }

/** 模板自己的时钟上的计时器：after(sec) 排队，run(now) 触发到点的（从后往前扫，同一时刻后排的先响，保持第 13 章原来的次序）。 */
export class Timers {
  list: Timer[] = [];
  after(now: number, sec: number, fn: () => void): void { this.list.push({ at: now + sec, fn }); }
  run(now: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.list[i]!.at <= now) { const t = this.list.splice(i, 1)[0]!; t.fn(); }
    }
  }
}

/** 一个会动的东西的点击热区：脚下上移半个身高、半径 28。 */
export function moverHotspots(ctx: ShellCtx, ids: readonly string[]): Hotspot[] {
  const out: Hotspot[] = [];
  const body = 40 * ctx.camera.sprite;
  for (const id of ids) {
    const m = ctx.mover(id);
    const p = ctx.camera.toScreen(m.x, m.y);
    out.push({ id, x: Math.round(p.x - 28), y: Math.round(p.y - body - 28), w: 56, h: 56 });
  }
  return out;
}

/** 屏幕点的小热区（48×48，拖动的起终点用）。 */
export function pointHotspot(id: string, x: number, y: number): Hotspot {
  return { id, x: Math.round(x - 24), y: Math.round(y - 24), w: 48, h: 48 };
}
