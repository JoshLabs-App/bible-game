/** 折线小工具（世界单位）：总长、沿线取点、取方向、投影到线上。走遍这地的路线是折线。 */
import type { Pt } from '../../data/ch13/ch13Map';

export function polyLen(pts: readonly Pt[]): number {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return n;
}

/** 沿线走了 dist（世界单位）的点和该处的单位方向。 */
export function pointAlong(pts: readonly Pt[], dist: number): { x: number; y: number; ux: number; uy: number } {
  let left = Math.max(0, dist);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= seg || i === pts.length - 1) {
      const k = seg > 0 ? Math.min(1, left / seg) : 0;
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ux: (b[0] - a[0]) / (seg || 1), uy: (b[1] - a[1]) / (seg || 1) };
    }
    left -= seg;
  }
  return { x: pts[0][0], y: pts[0][1], ux: 0, uy: 1 };
}

/** 点 (x, y) 在折线上的投影所对应的已走路程。 */
export function projectAlong(pts: readonly Pt[], x: number, y: number): number {
  let best = 0, bestD = Infinity, base = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy) || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (seg * seg)));
    const d = Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y);
    if (d < bestD) { bestD = d; best = base + seg * k; }
    base += seg;
  }
  return best;
}
