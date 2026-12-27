/**
 * 外壳的特效叠层（雾 / 亮区、尘沙、走遍的引导虚线、脚下高亮环）：只有「举目」和「走遍」模板用，所以单拆一个文件，
 * 让「让出」幕（第 13 章首屏）不必带上这些代码。画法与数值逐字取自第 13 章（视觉不改）。
 */
import type { Pt } from '../../data/ch13/ch13Map';
import type { ShellCamera } from './camera';
import { withWorld } from './overlays';

function poly(ctx: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
}
/** 走遍的引导虚线（亮的是当前这一条）。 */
export function drawGuideLines(ctx: CanvasRenderingContext2D, cam: ShellCamera, lines: readonly (readonly Pt[])[], active: number, t: number): void {
  withWorld(ctx, cam, () => {
    ctx.lineCap = 'round';
    lines.forEach((pts, i) => {
      ctx.strokeStyle = i === active ? 'rgba(247, 217, 150, 0.85)' : 'rgba(247, 217, 150, 0.32)';
      ctx.lineWidth = (i === active ? 3.6 : 2.4) / cam.zoom;
      ctx.setLineDash([4 / cam.zoom, 9 / cam.zoom]);
      ctx.lineDashOffset = -(t * 20) / cam.zoom;
      ctx.beginPath(); pts.forEach((q, k) => (k === 0 ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]))); ctx.stroke();
    });
    ctx.setLineDash([]);
  });
}

// ---------- 雾 / 亮区 ----------
export interface FogSpec {
  /** 暗度 0..1；< 0.01 不画。 */
  dark: number;
  /** 亮区：一个多边形（罗得所见的平原）。 */
  plain?: readonly Pt[];
  /** 亮区：立足点光晕 + 四个方向的扇形（角度：0 = 东，顺时针），lit = 各方向亮起的程度 0..1。 */
  quad?: { cx: number; cy: number; glowR: number; sectors: readonly { id: string; from: number; to: number }[]; lit: Readonly<Record<string, number>> };
}

export class Fog {
  private layer = document.createElement('canvas');
  private g = this.layer.getContext('2d')!;

  draw(ctx: CanvasRenderingContext2D, cam: ShellCamera, spec: FogSpec): void {
    if (spec.dark < 0.01) return;
    const k = 0.5;
    const w = Math.max(2, Math.round(cam.vw * k)), h = Math.max(2, Math.round(cam.vh * k));
    if (this.layer.width !== w || this.layer.height !== h) { this.layer.width = w; this.layer.height = h; }
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgb(10, 16, 28)';
    g.globalAlpha = spec.dark;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    g.setTransform(cam.zoom * k, 0, 0, cam.zoom * k, (cam.anchorX - cam.x * cam.zoom) * k, (cam.anchorY - cam.y * cam.zoom) * k);
    if (spec.plain) {
      g.fillStyle = 'rgb(0, 0, 0)';
      poly(g, spec.plain); g.fill();
      g.lineWidth = 50 / cam.zoom; g.strokeStyle = 'rgba(0, 0, 0, 0.5)'; g.lineJoin = 'round';
      poly(g, spec.plain); g.stroke();
    }
    if (spec.quad) {
      const q = spec.quad, bx = q.cx, by = q.cy;
      const rg = g.createRadialGradient(bx, by, q.glowR * 0.12, bx, by, q.glowR);
      rg.addColorStop(0, 'rgba(0, 0, 0, 1)'); rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(bx, by, q.glowR, 0, Math.PI * 2); g.fill();
      // 四个方向的亮区：边缘羽化（多层由窄到宽叠擦，边缘渐隐），不是一把硬三角锥
      const FE = 0.2, N = 9;
      for (const d of q.sectors) {
        const a = q.lit[d.id] ?? 0;
        if (a <= 0) continue;
        g.fillStyle = `rgba(0, 0, 0, ${1 - Math.pow(1 - Math.min(0.985, a), 1 / N)})`;
        for (let k2 = 0; k2 < N; k2++) {
          const grow = FE * (2 * (k2 + 0.5) / N - 1); // −FE（内缩）→ +FE（外扩）
          const from = (d.from * Math.PI) / 180 - grow, to = (d.to * Math.PI) / 180 + grow;
          g.beginPath(); g.moveTo(bx, by);
          g.arc(bx, by, 90000, from, to);
          g.closePath(); g.fill();
        }
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.layer, 0, 0, cam.vw, cam.vh);
  }
}

/** 尘沙：只铺满，不计数。画在屏幕空间，镜头锁定时铺满整个画面。 */
const DUST_N = 700;
export function drawDust(ctx: CanvasRenderingContext2D, cam: ShellCamera, fill: number, t: number): void {
  if (fill <= 0) return;
  const shown = Math.floor(DUST_N * fill);
  for (let i = 0; i < shown; i++) {
    const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 24634.6345) % 1;
    const r3 = Math.abs(Math.sin(i * 39.346 + 4.2) * 9631.1137) % 1;
    const x = r1 * cam.vw + Math.sin(t * 0.6 + i) * 7;
    const y = ((r2 * cam.vh - t * (5 + r3 * 9)) % cam.vh + cam.vh) % cam.vh;
    const born = Math.min(1, (shown - i) / 40);
    ctx.fillStyle = `rgba(250, 236, 196, ${(0.3 + 0.4 * r3) * born})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + r3 * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 走到哪里，哪里高亮：脚上一圈金环。 */
export function drawHighlight(ctx: CanvasRenderingContext2D, cam: ShellCamera, wx: number, wy: number): void {
  const p = cam.toScreen(wx, wy); p.y -= 46 * cam.sprite;
  ctx.save();
  ctx.strokeStyle = 'rgba(247, 217, 150, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

