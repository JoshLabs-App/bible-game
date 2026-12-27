/** 名册带的叠层画法：只画名位、寿线、石子、环、新名牌、落在地图上的记号；颜色全取令牌，不画人与牲畜。 */
import type { DrawLayer, ShellCtx } from '../../shell/types';
import type { HState, Slot } from '../h';
import { moverHotspots } from '../shared';
import type { LaidSlot, Rect } from './layout';

const FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
const R = 8;

function rr(c: CanvasRenderingContext2D, r: Rect): void {
  c.beginPath();
  c.moveTo(r.x + R, r.y);
  c.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, R);
  c.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, R);
  c.arcTo(r.x, r.y + r.h, r.x, r.y, R);
  c.arcTo(r.x, r.y, r.x + r.w, r.y, R);
  c.closePath();
}

function plate(layer: DrawLayer, r: Rect, sl: Pick<Slot, 'state' | 'ring' | 'pile'>, alpha: number, glow: number): void {
  const c = layer.ctx;
  c.save();
  c.globalAlpha = alpha * (sl.state === 'gray' ? 0.45 : sl.state === 'dim' ? 0.55 : 1);
  if (sl.pile) { // 名牌堆：下面叠着两张的影子，不显示张数
    c.fillStyle = layer.token('--panel-inner');
    for (const d of [8, 4]) { rr(c, { x: r.x + d, y: r.y - d / 2, w: r.w, h: r.h }); c.fill(); }
  }
  rr(c, r);
  c.fillStyle = layer.token(sl.state === 'on' ? '--panel-dark' : '--panel-inner');
  c.fill();
  c.lineWidth = sl.state === 'on' ? 2 : 1.5;
  c.strokeStyle = layer.token(sl.state === 'on' ? '--bronze-border' : '--text-subtle');
  if (sl.state === 'empty' || sl.state === 'ghost') c.setLineDash([5, 4]);
  c.stroke();
  c.setLineDash([]);
  if (glow > 0) { c.globalAlpha = glow * 0.8; c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 3; rr(c, r); c.stroke(); }
  if (sl.ring) { c.globalAlpha = alpha; c.strokeStyle = layer.token('--gold-soft'); c.lineWidth = 2; rr(c, { x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 }); c.stroke(); }
  c.restore();
}

function label(layer: DrawLayer, r: Rect, text: string, shown: number, color: string, alpha: number, frac = 0, note?: string): void {
  const c = layer.ctx;
  c.save();
  c.font = `600 14px ${FONT}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = layer.token(color);
  c.globalAlpha = alpha;
  const full = text.slice(0, shown);
  c.fillText(full, r.x + r.w / 2, r.y + r.h / 2 + (note ? -5 : 0));
  if (frac > 0 && shown < text.length) { // 正在写的下一个字：渐显
    const w0 = c.measureText(text).width, w1 = c.measureText(full).width;
    c.globalAlpha = alpha * frac; c.textAlign = 'left';
    c.fillText(text[shown]!, r.x + r.w / 2 - w0 / 2 + w1, r.y + r.h / 2);
  }
  if (note) { c.font = `500 11px ${FONT}`; c.fillStyle = layer.token('--text-muted'); c.globalAlpha = alpha; c.fillText(note, r.x + r.w / 2, r.y + r.h / 2 + 11); }
  c.restore();
}

export function drawBand(s: HState, layer: DrawLayer, ctx: ShellCtx, L: { slots: LaidSlot[]; area: { y0: number; y1: number } }, card: { rect: Rect; text: string; flash: number } | null): void {
  const c = layer.ctx;
  const cam = layer.cam;
  const beat = s.cfg.beats[s.cur];
  const pulse = 0.5 + 0.5 * Math.sin(ctx.groupTime * 3);
  // 翻过的页：徽记贴在带顶
  if (s.badges.length) {
    c.save(); c.font = `600 12px ${FONT}`; c.fillStyle = layer.token('--text-muted'); c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(s.badges.join('  ·  '), 16, cam.insetTop + 30); c.restore();
  }
  const col = s.cfg.band.layout === 'column';
  for (const sl of s.slots) {
    const r = L.slots.find((q) => q.id === sl.id);
    if (!r) continue;
    const age = Math.min(1, (s.t - sl.born) / 0.35);
    const slide = sl.born > 0 ? (1 - age) * 14 : 0;
    const rect = { x: r.x, y: r.y + slide, w: r.w, h: r.h };
    const alpha = sl.born > 0 ? age : 1;
    plate(layer, rect, sl, alpha, sl.glow);
    const txt = sl.state === 'on' ? '--text-main' : sl.state === 'gray' ? '--text-subtle' : '--text-muted';
    const fracChar = beat?.kind === 'hold' && beat.mode === 'write' && beat.target === sl.id ? (s.el / (beat.sec ?? 0.5)) % 1 : 0;
    label(layer, rect, sl.text, sl.shown, txt, alpha * (sl.state === 'empty' && sl.shown === 0 ? 0 : 1), sl.state === 'empty' ? fracChar : 0, sl.note);
    if (col && sl.lineFrac > 0) {
      const len = sl.lineFrac * r.lineMax, y = r.y + r.h / 2, x0 = r.lineX;
      c.save();
      c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = layer.token('--gold-soft');
      if (sl.fade) { // 线的尽头淡出：像是还没有写完
        const n = 12;
        for (let i = 0; i < n; i++) { c.globalAlpha = 1 - i / n * 0.9 * (i > n * 0.5 ? 1 : 0.2); c.beginPath(); c.moveTo(x0 + (len * i) / n, y); c.lineTo(x0 + (len * (i + 1)) / n, y); c.stroke(); }
      } else { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + len, y); c.stroke(); }
      if (sl.stone) { c.globalAlpha = 1; c.beginPath(); c.arc(x0 + len + 9, y, 5, 0, Math.PI * 2); c.fillStyle = layer.token('--bg-obsidian'); c.fill(); c.lineWidth = 1.5; c.strokeStyle = layer.token('--text-muted'); c.stroke(); }
      c.restore();
    }
  }
  // 本拍的目标：金色呼吸环（按住时是进度环）
  if (beat && s.lock <= 0 && !s.finished) {
    const target = beat.kind === 'place' ? L.slots.find((q) => q.id === beat.onto) : beat.kind === 'hold' && beat.mode === 'chain' ? null : L.slots.find((q) => q.id === (beat as { target?: string }).target);
    if (target && !(beat.kind === 'place' && card)) { c.save(); c.globalAlpha = 0.35 + 0.35 * pulse; c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 2; rr(c, { x: target.x - 3, y: target.y - 3, w: target.w + 6, h: target.h + 6 }); c.stroke(); c.restore(); }
    if (beat.kind === 'place' && target) { c.save(); c.globalAlpha = 0.3 + 0.4 * pulse; c.setLineDash([6, 5]); c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 2; rr(c, { x: target.x - 3, y: target.y - 3, w: target.w + 6, h: target.h + 6 }); c.stroke(); c.restore(); }
    if (target && beat.kind === 'hold' && beat.mode === 'ring') {
      const T = beat.sec ?? 1.2, p = Math.min(1, s.el / T);
      c.save(); c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.arc(target.x + target.w / 2, target.y + target.h / 2, Math.max(target.w, target.h) / 2 + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke(); c.restore();
    }
  }
  if (beat && s.lock <= 0 && !s.finished && beat.kind !== 'place' && beat.onMover) {
    try {
      const m = moverHotspots(ctx, [beat.onMover])[0];
      if (m && beat.kind === 'hold' && beat.mode === 'ring') { const p = Math.min(1, s.el / (beat.sec ?? 1.2)); c.save(); c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(m.x + m.w / 2, m.y + m.h / 2, m.w / 2 + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke(); c.restore(); }
      if (m) { c.save(); c.globalAlpha = 0.35 + 0.35 * pulse; c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 2; c.beginPath(); c.arc(m.x + m.w / 2, m.y + m.h / 2, m.w / 2, 0, Math.PI * 2); c.stroke(); c.restore(); }
    } catch { /* 活物不在本幕声明里：不画 */ }
  }
  if (card) {
    c.save();
    c.globalAlpha = 1;
    const sl = { state: 'on' as const, ring: false, pile: false };
    plate(layer, card.rect, sl, 1, card.flash > 0 ? card.flash : 0);
    label(layer, card.rect, card.text, card.text.length, '--text-main', 1);
    c.restore();
  }
  // 落在地图上的名牌：一个小三角（帐的轮廓），位置按站点
  for (const l of s.landed) {
    const w = ctx.site(l.at), p = cam.toScreen(w.x, w.y);
    const age = Math.min(1, Math.max(0, (s.t - 0) / 1));
    c.save(); c.globalAlpha = 0.9 * age;
    c.beginPath(); c.moveTo(p.x, p.y - 9); c.lineTo(p.x + 8, p.y + 5); c.lineTo(p.x - 8, p.y + 5); c.closePath();
    c.fillStyle = layer.token('--panel-dark'); c.fill(); c.lineWidth = 1.5; c.strokeStyle = layer.token('--bronze-border'); c.stroke(); c.restore();
  }
}
