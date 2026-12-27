/**
 * 模板 C 的叠层画法：只画亮区、路、标记，以及立起来的东西的示意块（石块、砖、木料、柱、井圈）；颜色一律取令牌。
 * 人和牲畜不在这里画（只能经外壳 Mover）。纯画布函数，不碰状态。
 */
import type { ShellCamera } from '../../../engine/shell/camera';
import type { DrawLayer } from '../../shell/types';
import type { BuildKind, ItemKind } from './config';

export interface Slot { x: number; y: number; z: number; w: number; d: number; h: number }

/** 一件东西 n 块各自的位置（相对立处的世界偏移，z = 抬高）；同一个 kind 同一个 n 永远给同样的位置。 */
export function slotsOf(kind: BuildKind, n: number): Slot[] {
  const out: Slot[] = [];
  switch (kind) {
    case 'altar': {
      const cols = n <= 4 ? 2 : 3;
      for (let j = 0; j < n; j++) out.push({ x: (j % cols - (cols - 1) / 2) * 21, y: 0, z: Math.floor(j / cols) * 10, w: 22, d: 16, h: 10 });
      break;
    }
    case 'heap': {
      // 从底层往上一层层堆：每层比下一层少一块
      let base = Math.max(1, Math.ceil(Math.sqrt(2 * n))), left = n, z = 0;
      while (left > 0) {
        const k = Math.min(base, left);
        for (let c = 0; c < k; c++) out.push({ x: (c - (k - 1) / 2) * 15, y: 0, z, w: 16, d: 12, h: 8 });
        left -= k; z += 8; base = Math.max(1, base - 1);
      }
      break;
    }
    case 'tower':
      for (let j = 0; j < n; j++) { const w = Math.max(18, 56 - j * 5); out.push({ x: 0, y: 0, z: j * 11, w, d: w * 0.7, h: 11 }); }
      break;
    case 'ark':
      for (let j = 0; j < n; j++) out.push({ x: (j - (n - 1) / 2) * 18, y: (j - (n - 1) / 2) * 9, z: 0, w: 22, d: 16, h: 22 });
      break;
    default:
      // 柱、井、帐棚、地基轮廓：整体画一件，不分块
      for (let j = 0; j < n; j++) out.push({ x: 0, y: 0, z: 0, w: 14, d: 14, h: 46 });
  }
  return out;
}

const ITEM_COLOR: Record<ItemKind, string> = {
  stone: '--text-muted', brick: '--ch33-terracotta', plank: '--bronze-border', plate: '--ch33-parchment-card', jar: '--ch33-gold', tent: '--ch33-parchment',
};
const ITEM_SIZE: Record<ItemKind, [number, number, number]> = {
  stone: [18, 13, 10], brick: [20, 12, 7], plank: [30, 10, 5], plate: [22, 14, 3], jar: [10, 10, 14], tent: [24, 14, 10],
};
const BUILD_COLOR: Record<BuildKind, string> = {
  altar: '--text-muted', heap: '--text-muted', pillar: '--ch33-parchment-card', well: '--text-muted', tower: '--ch33-terracotta', ark: '--bronze-border', tent: '--ch33-parchment', plot: '--bronze-border',
};
/** 手上拿的东西画成什么颜色（令牌名）。 */
export const itemColor = (k: ItemKind): string => ITEM_COLOR[k];

/** 一块：前面一个面、顶上一个面（顶亮一点），底下垫一层影；wx wy 是底面中心（世界坐标），lift 是抬高（世界单位）。 */
export function drawBlock(layer: DrawLayer, wx: number, wy: number, lift: number, w: number, d: number, h: number, token: string, alpha = 1): void {
  const c = layer.ctx, cam = layer.cam, z = cam.zoom, p = cam.toScreen(wx, wy);
  const sw = w * z, sd = d * z * 0.5, sh = h * z, y0 = p.y - lift * z;
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = layer.token(token);
  c.fillRect(p.x - sw / 2, y0 - sh, sw, sh + sd * 0.4);                 // 前面
  c.fillStyle = layer.token('--ch33-shadow-soft');
  c.fillRect(p.x - sw / 2, y0 - sh, sw, sh + sd * 0.4);
  c.fillStyle = layer.token(token);
  c.fillRect(p.x - sw / 2, y0 - sh - sd, sw, sd);                        // 顶面
  c.fillStyle = layer.token('--text-main');
  c.globalAlpha = alpha * 0.22;
  c.fillRect(p.x - sw / 2, y0 - sh - sd, sw, sd);
  c.globalAlpha = alpha;
  c.strokeStyle = layer.token('--ch33-shadow-deep');
  c.lineWidth = 1;
  c.strokeRect(p.x - sw / 2 + 0.5, y0 - sh - sd + 0.5, sw - 1, sh + sd * 1.4 - 1);
  c.restore();
}

/** 手上的东西。 */
export function drawItem(layer: DrawLayer, kind: ItemKind, wx: number, wy: number, lifted: boolean, alpha = 1): void {
  const [w, d, h] = ITEM_SIZE[kind], z = layer.cam.zoom, p = layer.cam.toScreen(wx, wy), c = layer.ctx;
  if (lifted) { // 拿起来：脚下一团影
    c.save(); c.globalAlpha = 0.5 * alpha; c.fillStyle = layer.token('--ch33-shadow-deep');
    c.beginPath(); c.ellipse(p.x, p.y + 2, (w / 2) * z, (d / 4) * z, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }
  if (kind === 'jar') {
    c.save(); c.globalAlpha = alpha; c.fillStyle = layer.token(ITEM_COLOR.jar);
    c.beginPath(); c.ellipse(p.x, p.y - (lifted ? 10 : 0) - (h / 2) * z, (w / 2) * z, (h / 2) * z, 0, 0, Math.PI * 2); c.fill(); c.restore();
    return;
  }
  drawBlock(layer, wx, wy, lifted ? 10 : 0, w, d, h, ITEM_COLOR[kind], alpha);
}

const ring = (layer: DrawLayer, p: { x: number; y: number }, r: number, token: string, alpha: number, dash = false, lw = 2): void => {
  const c = layer.ctx;
  c.save(); c.globalAlpha = alpha; c.strokeStyle = layer.token(token); c.lineWidth = lw;
  if (dash) c.setLineDash([6, 5]);
  c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2); c.stroke(); c.restore();
};

/** 亮区：要把东西放进去 / 按住的圈（呼吸一下），progress 给了就在圈上画一段进度弧。 */
export function drawZone(layer: DrawLayer, wx: number, wy: number, rWorld: number, progress?: number): void {
  const p = layer.cam.toScreen(wx, wy), r = rWorld * layer.cam.zoom, c = layer.ctx;
  const pulse = 0.55 + 0.25 * Math.sin(layer.time * 3);
  ring(layer, p, r, '--gold-bright', pulse, true);
  if (progress !== undefined && progress > 0) {
    c.save(); c.globalAlpha = 0.95; c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.ellipse(p.x, p.y, r + 5, (r + 5) * 0.55, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress)); c.stroke(); c.restore();
  }
}

/** 一条线（来回划的路径、前沿要走的路）。 */
export function drawLine(layer: DrawLayer, a: { x: number; y: number }, b: { x: number; y: number }, alpha: number): void {
  const A = layer.cam.toScreen(a.x, a.y), B = layer.cam.toScreen(b.x, b.y), c = layer.ctx;
  c.save(); c.globalAlpha = alpha; c.strokeStyle = layer.token('--gold-soft'); c.lineWidth = 3; c.lineCap = 'round'; c.setLineDash([8, 7]);
  c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); c.restore();
}

/** 立起来的东西：parts / total = 立到几成；anoint = 浇过几次（柱顶发亮）；ghost = 还没立的轮廓是否淡淡画出。 */
export function drawBuild(layer: DrawLayer, kind: BuildKind, wx: number, wy: number, parts: number, total: number, anoint: number, ghost: boolean): void {
  const c = layer.ctx, cam: ShellCamera = layer.cam, z = cam.zoom, p = cam.toScreen(wx, wy), col = BUILD_COLOR[kind];
  const frac = total > 0 ? Math.min(1, parts / total) : 0;
  switch (kind) {
    case 'altar': case 'heap': case 'tower': case 'ark': {
      const sl = slotsOf(kind, total);
      if (ghost) for (const s of sl.slice(parts)) drawBlock(layer, wx + s.x, wy + s.y, s.z, s.w, s.d, s.h, col, 0.14);
      for (const s of sl.slice(0, parts)) drawBlock(layer, wx + s.x, wy + s.y, s.z, s.w, s.d, s.h, col);
      break;
    }
    case 'pillar': {
      if (frac > 0) {
        drawBlock(layer, wx, wy, 0, 14, 14, 46, col);
        if (anoint > 0) { c.save(); c.globalAlpha = Math.min(0.85, 0.35 * anoint); c.fillStyle = layer.token('--gold-bright'); c.fillRect(p.x - 7 * z, p.y - 46 * z - 4 * z, 14 * z, 14 * z); c.restore(); }
      } else if (ghost) drawBlock(layer, wx, wy, 0, 14, 14, 46, col, 0.14);
      break;
    }
    case 'well': {
      const r = 22 * z;
      ring(layer, p, r, '--bronze-border', 0.95, false, 4);
      c.save(); c.fillStyle = layer.token('--gov-probe-stroke'); c.globalAlpha = 0.55 * frac; c.beginPath(); c.ellipse(p.x, p.y, r * 0.85, r * 0.47, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = layer.token('--ch33-terracotta'); c.globalAlpha = 0.85 * (1 - frac); c.beginPath(); c.ellipse(p.x, p.y - 3 * z, r * 0.95, r * 0.6, 0, 0, Math.PI * 2); c.fill(); c.restore();
      break;
    }
    case 'tent': {
      if (frac > 0 || ghost) {
        c.save(); c.globalAlpha = frac > 0 ? 1 : 0.14; c.fillStyle = layer.token(col);
        c.beginPath(); c.moveTo(p.x - 20 * z, p.y); c.lineTo(p.x, p.y - 30 * z); c.lineTo(p.x + 20 * z, p.y); c.closePath(); c.fill();
        c.fillStyle = layer.token('--ch33-shadow-soft'); c.fill(); c.restore();
      }
      break;
    }
    case 'plot': {
      // 地基轮廓：一个长方形的框，立到几成就填几成
      c.save(); c.strokeStyle = layer.token(col); c.lineWidth = 2; c.globalAlpha = ghost || frac > 0 ? 0.9 : 0;
      c.strokeRect(p.x - 60 * z, p.y - 14 * z, 120 * z, 28 * z);
      c.globalAlpha = 0.5; c.fillStyle = layer.token(col); c.fillRect(p.x - 60 * z, p.y - 14 * z, 120 * z * frac, 28 * z); c.restore();
      break;
    }
  }
}
