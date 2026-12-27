/** 模板 E 各做法共用的小件：指针记录、点击区、经文出现的保险、检查小工具、画法。 */
import type { DrawLayer, Hotspot, ShellCtx, ShellHint } from '../../shell/types';
import { DEFAULT_HIT, MIN_HIT } from './config';

/** 一根手指：按下的位置与累计移动距离（超过 TAP_SLOP 就不算「点」）。 */
export interface Ptr { id: number; sx: number; sy: number; ox: number; oy: number; moved: number }
export const TAP_SLOP = 14;

export const hint = (text: string, tone: ShellHint['tone'] = 'normal'): ShellHint => ({ text, button: null, chips: null, tone });

/** 以 (cx, cy) 为中心的点击区：不小于 MIN_HIT，整个落在画布里。 */
export function hot(ctx: ShellCtx, id: string, cx: number, cy: number, size = DEFAULT_HIT): Hotspot {
  const s = Math.max(MIN_HIT, size);
  const { vw, vh } = ctx.camera;
  return { id, x: Math.round(Math.max(0, Math.min(vw - s, cx - s / 2))), y: Math.round(Math.max(0, Math.min(vh - s, cy - s / 2))), w: s, h: s };
}
/** 会动的东西的点击区：中心在身体中段，大到把脚下也罩住（自动通关用 mover:<id> = 脚下去点它，必须点得中）。 */
export function moverHot(ctx: ShellCtx, id: string, moverId: string, size = DEFAULT_HIT): Hotspot {
  const c = moverScreen(ctx, moverId);
  return hot(ctx, id, c.x, c.y, Math.max(size, Math.ceil(2 * (40 * ctx.camera.sprite + 6))));
}
export const inside = (h: Hotspot, x: number, y: number): boolean => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;

/** 站点（+ 偏移）→ 屏幕。 */
export function screenOf(ctx: ShellCtx, at: Parameters<ShellCtx['site']>[0]): { x: number; y: number } {
  const w = ctx.site(at);
  return ctx.camera.toScreen(w.x, w.y);
}
/** 会动的东西的点击中心：脚下上移半个身高。 */
export function moverScreen(ctx: ShellCtx, id: string): { x: number; y: number } {
  const m = ctx.mover(id), p = ctx.camera.toScreen(m.x, m.y);
  return { x: p.x, y: p.y - 40 * ctx.camera.sprite };
}

/** 让一节经文出现：只在这一节属于本幕、还没出现、且比已出现的都大时才真的调；否则（已出现过 = 要出「回顾卡」，外壳没有）什么都不做。返回有没有真的出。 */
export function safeReveal(ctx: ShellCtx, v: number): boolean {
  if (!ctx.act.verses.includes(v) || ctx.verses.includes(v)) return false;
  const last = ctx.verses[ctx.verses.length - 1];
  if (last !== undefined && v < last) return false;
  ctx.reveal(v);
  return true;
}

export function fin(bad: string[], n: string, v: number): void { if (!Number.isFinite(v)) bad.push(`${n} 不是有限数字：${v}`); }
export function rng01(bad: string[], n: string, v: number, lo: number, hi: number): void {
  fin(bad, n, v);
  if (Number.isFinite(v) && (v < lo - 1e-6 || v > hi + 1e-6)) bad.push(`${n}=${v} 超出 [${lo}, ${hi}]`);
}

// ---------- 画法（只用令牌；不画人、不画神的声音；不显示任何经文没有的数字）----------
const FONT = '13px system-ui, -apple-system, "PingFang SC", sans-serif';
const TAU = Math.PI * 2;

/** 四角星（不是五角星、不是星座线）。 */
export function drawStar(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, alpha));
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 - Math.PI / 2, rr = i % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
  c.restore();
}
export function drawRing(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number, lw = 2): void {
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, alpha));
  c.strokeStyle = color; c.lineWidth = lw;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  c.restore();
}
/** 进度环：从正上方起顺时针画 p（0..1）。 */
export function drawArc(c: CanvasRenderingContext2D, x: number, y: number, r: number, p: number, color: string, lw: number): void {
  c.save();
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, p))); c.stroke();
  c.restore();
}
export function drawDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number, hollow = false): void {
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, alpha));
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (hollow) { c.strokeStyle = color; c.lineWidth = 2; c.stroke(); } else { c.fillStyle = color; c.fill(); }
  c.restore();
}
/** 一排小圆格（空的只有框，亮了填满）。pos 为 top / bottom。 */
export function drawSlots(layer: DrawLayer, n: number, lit: number, pos: 'top' | 'bottom'): void {
  const c = layer.ctx, cam = layer.cam, gap = 26, r = 8;
  const y = pos === 'top' ? cam.insetTop + 24 : cam.vh - cam.insetBottom - 70;
  const x0 = cam.vw / 2 - ((n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    drawDot(c, x0 + i * gap, y, r, layer.token('--ch33-gold-line'), 1, true);
    if (i < lit) drawDot(c, x0 + i * gap, y, r - 2, layer.token('--ch33-gold-bright'), 0.95);
  }
}
export function drawText(layer: DrawLayer, text: string, x: number, y: number, alpha = 1, token = '--ch33-ink'): void {
  const c = layer.ctx;
  c.save();
  c.globalAlpha = Math.max(0, Math.min(1, alpha));
  c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = layer.token('--ch33-shadow-deep');
  c.strokeText(text, x, y);
  c.fillStyle = layer.token(token);
  c.fillText(text, x, y);
  c.restore();
}
/** 呼吸的提示环（该点 / 该按的地方）。 */
export function drawPulse(layer: DrawLayer, x: number, y: number, r: number, extra = 0): void {
  const k = 0.5 + 0.5 * Math.sin(layer.time * 3);
  drawRing(layer.ctx, x, y, r + 3 * k + extra * 6, layer.token('--ch33-terracotta'), 0.35 + 0.4 * k);
}
