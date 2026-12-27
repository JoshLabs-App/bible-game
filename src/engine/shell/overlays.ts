/**
 * 外壳的叠层画法（由第 13 章样板的画布渲染泛化，B0-5b）：路迹、引导虚线、雾 / 亮区、尘沙、先挑标记与「已交出」、光环、地名标签。
 * 模板只调这里的函数，不自己画；画法与数值逐字取自第 13 章（视觉不改）。画布上的人物与牲畜只能经 moverDraw.ts 画。
 */
import type { Pt } from '../../data/ch13/ch13Map';
import type { ShellCamera } from './camera';

const FONT = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", system-ui, sans-serif';


// ---------- 世界坐标下的小工具 ----------
export function withWorld(ctx: CanvasRenderingContext2D, cam: ShellCamera, fn: () => void): void {
  ctx.save();
  ctx.translate(cam.anchorX - cam.x * cam.zoom, cam.anchorY - cam.y * cam.zoom);
  ctx.scale(cam.zoom, cam.zoom);
  fn();
  ctx.restore();
}

export interface TrailDraw { pts: readonly Pt[]; len: number; kind: 'abram' | 'lot' }

export function drawTrails(ctx: CanvasRenderingContext2D, cam: ShellCamera, trails: readonly TrailDraw[]): void {
  if (!trails.length) return;
  withWorld(ctx, cam, () => {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const t of trails) {
      if (t.len < 1) continue;
      ctx.strokeStyle = t.kind === 'abram' ? 'rgba(247, 217, 150, 0.95)' : 'rgba(222, 135, 87, 0.9)';
      ctx.lineWidth = (t.kind === 'abram' ? 4.2 : 3.4) / cam.zoom;
      ctx.setLineDash([9 / cam.zoom, 7 / cam.zoom]);
      ctx.beginPath();
      let left = t.len;
      ctx.moveTo(t.pts[0]![0], t.pts[0]![1]);
      for (let i = 1; i < t.pts.length && left > 0; i++) {
        const a = t.pts[i - 1]!, b = t.pts[i]!;
        const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const k = Math.min(1, left / seg);
        ctx.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
        left -= seg;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  });
}

// ---------- 光环、标记、标签 ----------
export const RING_COLORS = { gold: 'rgba(247, 217, 150, 0.8)', ember: 'rgba(222, 135, 87, 0.85)' } as const;

export function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, r, r * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** 地名：描边的白字，贴着屏幕边时往里收（顶上让开标题栏），离屏幕还远就不画。 */
export function drawLabel(ctx: CanvasRenderingContext2D, cam: ShellCamera, text: string, wx: number, wy: number, oy = 0, alpha = 1): void {
  const p = cam.toScreen(wx, wy);
  p.y += oy * cam.sprite;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const half = ctx.measureText(text).width / 2 + 6;
  if (p.x < -half || p.x > cam.vw + half || p.y < -10 || p.y > cam.vh + 10) { ctx.restore(); return; }
  p.x = Math.max(half, Math.min(cam.vw - half, p.x));
  p.y = Math.max(cam.insetTop * 0.6, Math.min(cam.vh - 10, p.y));
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(14, 20, 30, 0.78)'; ctx.lineJoin = 'round';
  ctx.strokeText(text, p.x, p.y);
  ctx.fillStyle = 'rgb(248, 240, 223)';
  ctx.fillText(text, p.x, p.y);
  ctx.restore();
}

/** 目标提示：某个会动的东西头上一圈会呼吸的环（拖到哪里去）。 */
export function drawTargetRing(ctx: CanvasRenderingContext2D, cam: ShellCamera, wx: number, wy: number, time: number): void {
  const p = cam.toScreen(wx, wy); p.y -= 46 * cam.sprite;
  const k = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.save();
  ctx.strokeStyle = `rgba(222, 135, 87, ${0.35 + 0.4 * k})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, 30 + 3 * k, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export interface MarkerDraw {
  mode: 'home' | 'drag' | 'back' | 'given';
  x: number; y: number;
  strain: number;
  finger: { x: number; y: number } | null;
}

/** 「先挑」标记：家（手上）、拖拽中（牵引线、橡皮筋、越拉越红）、退回。label 是标记上的字。 */
export function drawMarker(ctx: CanvasRenderingContext2D, cam: ShellCamera, m: MarkerDraw, hand: { x: number; y: number }, label: string, time: number): void {
  let { x, y } = cam.toScreen(m.x, m.y);
  const strain = m.mode === 'drag' ? m.strain : 0;
  if (strain > 0.2) {
    x += Math.sin(time * 47) * strain * 1.6;
    y += Math.cos(time * 53) * strain * 1.2;
  }
  ctx.save();
  // 手指的位置：一圈淡环 + 牵引线到标记——标记落后手指多少，一眼看得见
  if (m.mode === 'drag' && m.finger) {
    ctx.strokeStyle = 'rgba(247, 217, 150, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(m.finger.x, m.finger.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(m.finger.x, m.finger.y, 11, 0, Math.PI * 2); ctx.stroke();
  }
  // 拉扯的橡皮筋：越拉越细、越红
  if (m.mode !== 'home') {
    ctx.strokeStyle = strain > 0.5 ? 'rgba(229, 124, 104, 0.9)' : 'rgba(247, 217, 150, 0.85)';
    ctx.lineWidth = Math.max(1.2, 4.2 - 3 * strain);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(x, y); ctx.stroke();
  }
  const breath = m.mode === 'home' ? 1 + 0.08 * Math.sin(time * 3) : 1;
  const r = 20 * breath;
  ctx.fillStyle = 'rgba(30, 22, 12, 0.72)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = strain > 0.5 ? 'rgb(229, 124, 104)' : 'rgb(247, 217, 150)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgb(247, 217, 150)';
  ctx.font = `600 13px ${FONT.slice(5)}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

/**
 * 交出以后的标记：在接收者身上「落地」——先压在胸口（放大一下再收回），一圈大环收拢到标记上，脚下漾开一圈涟漪，
 * 然后升到头顶停着。landT = 交出以后过了多久（秒）；alpha = 整体透明度（后一幕里它跟着接收者，上路时淡出）。
 */
export function drawGiven(ctx: CanvasRenderingContext2D, cam: ShellCamera, foot: { x: number; y: number }, landT: number, alpha: number, label: string): void {
  if (alpha <= 0.01) return;
  const ss = cam.sprite;
  const lt = Math.max(0, landT);
  const rise = Math.max(0, Math.min(1, (lt - 0.5) / 0.5));
  const e = rise * rise * (3 - 2 * rise);
  const cy = foot.y - 40 * ss + (-92 * ss + 40 * ss) * e; // 胸口 → 头顶
  const pop = lt < 0.4 ? 1 + 0.5 * Math.pow(1 - lt / 0.4, 2) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (lt < 1) {
    // 环收拢：大环 → 标记
    const k = Math.min(1, lt / 0.4);
    const ease = 1 - Math.pow(1 - k, 3);
    if (k < 1) {
      ctx.strokeStyle = `rgba(247, 217, 150, ${0.95 * (1 - k * 0.4)})`;
      ctx.lineWidth = 3.2 - 1.4 * k;
      ctx.beginPath(); ctx.arc(foot.x, cy, (84 - 62 * ease) * ss, 0, Math.PI * 2); ctx.stroke();
    }
    // 脚下涟漪：落地的一下
    const rk = Math.max(0, Math.min(1, (lt - 0.12) / 0.8));
    if (rk > 0 && rk < 1) {
      ctx.strokeStyle = `rgba(247, 217, 150, ${0.7 * (1 - rk)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(foot.x, foot.y - 1, (16 + 70 * rk) * ss, (6 + 22 * rk) * ss, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const r = 20 * pop;
  ctx.fillStyle = 'rgba(30, 22, 12, 0.78)';
  ctx.strokeStyle = 'rgba(247, 217, 150, 0.95)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(foot.x, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgb(247, 217, 150)';
  ctx.font = `600 12px ${FONT.slice(5)}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, foot.x, cy + 1);
  ctx.restore();
}
