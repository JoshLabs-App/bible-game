/**
 * 模板 I「vision」的画法：全部程序绘制，颜色一律经 layer.token 取令牌，不用图、不画人形。
 * 画的只有：夜空与云带、星点、梯子（横档自己明暗，不发光）、虹（一道淡的彩色弧带）、一点光、几件静物（枝子 / 筐子 / 穗子 / 星 / 空云）。
 */
import type { DrawLayer } from '../../shell/types';
import type { ShellCtx } from '../../shell/types';
import { stageFrac, stageOf, type VState } from './vision';
import type { VItem, VScene } from './visionConfig';
import { DEFAULT_HIT } from './visionConfig';

const TAU = Math.PI * 2;
const smooth = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** 种子随机（同一种子每次同一串）：星与云的位置固定，不随帧抖。 */
function lcg(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
}
const TONES: Record<VScene['tone'], [string, string]> = {
  night: ['--bg-obsidian', '--ch33-night-bg'],
  dusk: ['--ch33-night-bg', '--bronze-border-soft'],
  day: ['--parchment-bg', '--gold-soft'],
  void: ['--bg-obsidian', '--bg-obsidian'],
};

export function drawVision(s: VState, layer: DrawLayer, ctx: ShellCtx): void {
  const vEff = s.v * s.lifted;
  const veil = smooth(vEff / 0.18);
  if (veil > 0.002) {
    if (s.sceneFade < 1 && s.scenePrev >= 0) drawScene(s, layer, ctx, s.cfg.scenes[s.scenePrev]!, vEff, veil, 1);
    drawScene(s, layer, ctx, s.cfg.scenes[s.scene]!, vEff, veil, s.scenePrev >= 0 ? smooth(s.sceneFade) : 1);
  }
  // 举目看见的那个地方：远处亮起一个小亮点（镜头到了以后才亮；只是位置记号）
  const gz = stageOf(s);
  if (gz?.kind === 'gaze' && gz.spot) {
    const w = ctx.site(gz.spot), p = layer.cam.toScreen(w.x, w.y), c = layer.ctx;
    c.save();
    c.globalAlpha = smooth((s.g - 0.15) / 0.2) * (0.7 + 0.2 * Math.sin(layer.time * 2.4));
    c.fillStyle = layer.token('--gold-bright');
    c.beginPath(); c.arc(p.x, p.y, 7, 0, TAU); c.fill();
    c.restore();
  }
  // 虹画完后留在屏幕上沿（arc.keep）：叠层落下去以后，天际还有一道淡虹
  const sc = s.cfg.scenes[s.scene]!;
  if (sc.arc?.keep && s.arcU >= 1 && veil < 0.98) {
    const c = layer.ctx, W = ctx.camera.vw;
    c.save();
    c.globalAlpha = 0.5 * (1 - veil);
    strokeArc(c, layer, sc.arc.tokens, W / 2, ctx.camera.vh * 0.2, W * 0.62, W * 0.035, 1);
    c.restore();
  }
}

function drawScene(s: VState, layer: DrawLayer, ctx: ShellCtx, sc: VScene, vEff: number, veil: number, fade: number): void {
  const c = layer.ctx, W = ctx.camera.vw, H = ctx.camera.vh;
  const Hs = (sc.height ?? 1) * H;
  const off = (Hs - H) * (1 - vEff);
  const Y = (fy: number): number => fy * Hs - off;
  const ink = sc.tone === 'day' ? '--parchment-ink' : '--text-main';
  c.save();
  c.globalAlpha = veil * fade;
  const [top, bot] = TONES[sc.tone];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, layer.token(top)); g.addColorStop(1, layer.token(bot));
  c.fillStyle = g;
  c.globalAlpha = veil * fade * 0.94;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = veil * fade;
  // 光：第一日的光，从一点慢慢亮开（只是亮度）
  if (sc.glow) {
    const amt = Math.min(1, (s.idx + stageFrac(s)) / Math.max(1, s.cfg.stages.length));
    const gx = sc.glow.x * W, gy = Y(sc.glow.y), r = W * 0.75;
    const rg = c.createRadialGradient(gx, gy, 0, gx, gy, r);
    rg.addColorStop(0, layer.token('--gold-bright')); rg.addColorStop(1, layer.token('--bg-obsidian'));
    c.globalAlpha = veil * fade * 0.5 * amt;
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    c.globalAlpha = veil * fade;
  }
  // 星点
  if (sc.stars && sc.tone !== 'day') {
    const rnd = lcg((sc.seed ?? 7) + 11);
    c.fillStyle = layer.token('--text-main');
    for (let i = 0; i < sc.stars; i++) {
      const x = rnd() * W, y = Y(rnd() * 0.92), r = 0.7 + rnd() * 1.3, ph = rnd() * TAU;
      c.globalAlpha = veil * fade * (0.35 + 0.35 * Math.sin(layer.time * 0.8 + ph));
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    c.globalAlpha = veil * fade;
  }
  // 云带：几条横着慢慢飘的淡云
  if (sc.clouds) {
    const rnd = lcg((sc.seed ?? 7) + 29);
    c.fillStyle = layer.token('--text-muted');
    for (let i = 0; i < sc.clouds; i++) {
      const fy = (i + 0.6) / (sc.clouds + 0.4), w = W * (0.5 + rnd() * 0.5), dir = i % 2 ? 1 : -1;
      const x = ((rnd() * 1.4 + dir * layer.time * 0.006) % 1.4 + 1.4) % 1.4 * W - W * 0.2;
      c.globalAlpha = veil * fade * 0.16;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(x + (k - 1) * w * 0.28, Y(fy) + (k === 1 ? -6 : 4), w * 0.3, 14 + k * 3, 0, 0, TAU); c.fill(); }
    }
    c.globalAlpha = veil * fade;
  }
  // 云聚拢（虹出现前）：云影从上往下漫过来
  if (sc.arc && s.arcU > 0) {
    const cg = c.createLinearGradient(0, 0, 0, H);
    cg.addColorStop(0, layer.token('--text-muted')); cg.addColorStop(1, layer.token('--bg-obsidian'));
    c.globalAlpha = veil * fade * 0.28 * Math.min(1, s.arcU * 3);
    c.fillStyle = cg; c.fillRect(0, 0, W, H * (0.4 + 0.6 * Math.min(1, s.arcU * 2)));
    c.globalAlpha = veil * fade;
    strokeArc(c, layer, sc.arc.tokens, W / 2, Y(0.84), Math.min(W * 0.42, H * 0.5), W * 0.07, s.arcU, veil * fade * 0.55);
  }
  if (sc.ladder) drawLadder(s, layer, c, sc, W, Y, veil * fade);
  for (const it of sc.items ?? []) drawItem(s, layer, c, it, W * it.x, Y(it.y), ink, veil * fade);
  c.restore();
}

/** 虹：按令牌色一条一条同心画，progress 0–1 = 从左端画到右端。 */
function strokeArc(c: CanvasRenderingContext2D, layer: DrawLayer, tokens: readonly string[], cx: number, cy: number, r: number, w: number, progress: number, alpha?: number): void {
  const n = tokens.length;
  c.lineCap = 'round';
  if (alpha !== undefined) c.globalAlpha = alpha;
  tokens.forEach((tk, i) => {
    c.strokeStyle = layer.token(tk);
    c.lineWidth = w / n + 0.5;
    c.beginPath();
    c.arc(cx, cy, r + (i - (n - 1) / 2) * (w / n), Math.PI, Math.PI + Math.PI * Math.max(0, Math.min(1, progress)));
    c.stroke();
  });
}

function drawLadder(s: VState, layer: DrawLayer, c: CanvasRenderingContext2D, sc: VScene, W: number, Y: (fy: number) => number, alpha: number): void {
  const L = sc.ladder!;
  const xl = W * 0.5 - W * 0.1, xr = W * 0.5 + W * 0.1;
  const yb = Y(1.0), yt = Y(0.02);
  c.lineCap = 'round';
  c.strokeStyle = layer.token('--bronze-border');
  c.globalAlpha = alpha * 0.85; c.lineWidth = 5;
  c.beginPath(); c.moveTo(xl, yb); c.lineTo(xl, yt); c.moveTo(xr, yb); c.lineTo(xr, yt); c.stroke();
  const w1 = (layer.time * 0.1) % 1, w2 = 1 - ((layer.time * 0.075 + 0.37) % 1);
  const gauss = (d: number): number => Math.exp(-((d / 0.06) ** 2));
  for (let i = 0; i < L.rungs; i++) {
    const q = (i + 1) / (L.rungs + 1), y = Y(1 - q * 0.97);
    // 横档自身的明度：一道波向上、一道向下，交错往复（只有横档在变，没有任何东西在梯子上）
    const lit = L.waves ? Math.max(gauss(q - w1), gauss(q - w2)) * s.waveGain : 0;
    c.globalAlpha = alpha * 0.55; c.strokeStyle = layer.token('--bronze-border'); c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(xl, y); c.lineTo(xr, y); c.stroke();
    if (lit > 0.02) { c.globalAlpha = alpha * lit * 0.95; c.strokeStyle = layer.token('--gold-soft'); c.beginPath(); c.moveTo(xl, y); c.lineTo(xr, y); c.stroke(); }
  }
}

/** 一件静物：先画淡的轮廓，点亮后（lit）叠一层金色。 */
function drawItem(s: VState, layer: DrawLayer, c: CanvasRenderingContext2D, it: VItem, x: number, y: number, ink: string, alpha: number): void {
  const st = stageOf(s);
  const r = (it.size ?? DEFAULT_HIT) * 0.4;
  const lit = s.lit[it.id] ?? 0;
  const active = st?.kind === 'tap' && st.items.includes(it.id) && !s.tapped[it.id];
  c.save();
  c.translate(x, y);
  if (active) {
    c.globalAlpha = alpha * (0.3 + 0.2 * Math.sin(layer.time * 3));
    c.strokeStyle = layer.token('--gold-soft'); c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, r * 1.3, 0, TAU); c.stroke();
  }
  const pass = (color: string, a: number, fill: boolean): void => {
    c.globalAlpha = alpha * a; c.strokeStyle = layer.token(color); c.fillStyle = layer.token(color); c.lineWidth = 2.2; c.lineJoin = 'round'; c.lineCap = 'round';
    glyph(c, it.kind, r, fill);
  };
  pass(ink, 0.6, false);
  if (lit > 0) pass('--gold-bright', lit, true);
  c.restore();
}

function glyph(c: CanvasRenderingContext2D, kind: VItem['kind'], r: number, fill: boolean): void {
  c.beginPath();
  if (kind === 'branch') {
    c.moveTo(0, r); c.bezierCurveTo(-r * 0.9, r * 0.3, r * 0.9, -r * 0.3, 0, -r);
    for (const [bx, by] of [[-r * 0.35, r * 0.45], [r * 0.3, 0], [-r * 0.15, -r * 0.55]] as const) { c.moveTo(bx + r * 0.2, by); c.arc(bx, by, r * 0.2, 0, TAU); }
  } else if (kind === 'basket') {
    c.moveTo(-r * 0.9, -r * 0.4); c.lineTo(r * 0.9, -r * 0.4); c.lineTo(r * 0.6, r * 0.7); c.lineTo(-r * 0.6, r * 0.7); c.closePath();
    c.moveTo(-r * 0.8, 0); c.lineTo(r * 0.8, 0); c.moveTo(-r * 0.7, r * 0.35); c.lineTo(r * 0.7, r * 0.35);
  } else if (kind === 'ear') {
    c.moveTo(0, r); c.lineTo(0, -r * 0.9);
    for (let i = 0; i < 4; i++) { const y = -r * 0.7 + i * r * 0.45; c.moveTo(0, y); c.ellipse(-r * 0.22, y, r * 0.2, r * 0.1, -0.5, 0, TAU); c.moveTo(0, y); c.ellipse(r * 0.22, y, r * 0.2, r * 0.1, 0.5, 0, TAU); }
  } else if (kind === 'star') {
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? r * 0.3 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath();
  } else if (kind === 'sun') {
    c.arc(0, 0, r * 0.45, 0, TAU);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  } else if (kind === 'moon') {
    c.arc(0, 0, r * 0.8, Math.PI * 0.35, Math.PI * 1.65);
    c.arc(r * 0.35, 0, r * 0.62, Math.PI * 1.55, Math.PI * 0.45, true);
  } else {
    // 空云：只有轮廓，里面什么也没有
    c.moveTo(-r * 0.9, r * 0.35); c.arc(-r * 0.5, r * 0.05, r * 0.4, Math.PI * 0.8, Math.PI * 1.6);
    c.arc(0, -r * 0.25, r * 0.5, Math.PI * 1.1, Math.PI * 1.95); c.arc(r * 0.5, r * 0.05, r * 0.4, Math.PI * 1.4, Math.PI * 0.3);
    c.lineTo(-r * 0.7, r * 0.45); c.closePath();
  }
  if (fill) { c.globalAlpha *= 0.35; c.fill(); c.globalAlpha /= 0.35; }
  c.stroke();
}
