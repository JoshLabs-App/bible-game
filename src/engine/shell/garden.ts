/**
 * 幕 4「滋润如耶和华的园子」（创 13:10）：罗得举目所见的约但河全平原——
 * 水渠纵横、树丛丰茂、深浅不一的绿；不用荧光色带，也不画任何后世地名。
 * 全部由平原中轴现算（CH13_PLAIN_SPINE），树与渠的位置是确定的哈希（每次一样、不闪）。
 * 先画在半分辨率小画布上（裁到平原多边形内，再扣掉盐海），再叠到地面上。
 */
import { CH13_PLAIN, CH13_PLAIN_HALVES, CH13_PLAIN_SPINE, CH13_SEA, type Pt } from '../../data/ch13/ch13Map';
import type { ShellCamera } from './camera';

const layer = document.createElement('canvas');

function poly(g: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1])));
  g.closePath();
}

const hash = (i: number, k: number): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** 中轴点 i 向一侧偏 off 单位（平均法线）。 */
function offsetPoint(i: number, off: number): Pt {
  const sp = CH13_PLAIN_SPINE;
  const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  return [sp[i][0] + (-dy / len) * off, sp[i][1] + (dx / len) * off];
}

/** 一条渠（折线）：深色渠岸 + 浅青水面 + 水光。 */
function canal(g: CanvasRenderingContext2D, pts: readonly Pt[], z: number, w: number, shine: number): void {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach((p, i) => (i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1])));
  g.strokeStyle = 'rgba(36, 84, 52, 0.55)'; g.lineWidth = (w + 3.2) / z; g.stroke();
  g.strokeStyle = 'rgba(112, 186, 198, 0.92)'; g.lineWidth = w / z; g.stroke();
  g.strokeStyle = `rgba(214, 240, 240, ${0.35 * shine})`; g.lineWidth = (w * 0.35) / z; g.stroke();
}

function tree(g: CanvasRenderingContext2D, x: number, y: number, r: number, tone: number): void {
  g.fillStyle = 'rgba(20, 52, 34, 0.32)';
  g.beginPath(); g.ellipse(x + r * 0.25, y + r * 0.55, r * 1.05, r * 0.42, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = tone > 0.5 ? 'rgb(38, 100, 54)' : 'rgb(52, 118, 58)';
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = tone > 0.5 ? 'rgb(74, 146, 76)' : 'rgb(98, 160, 78)';
  g.beginPath(); g.arc(x - r * 0.28, y - r * 0.3, r * 0.62, 0, Math.PI * 2); g.fill();
}

export function drawGarden(ctx: CanvasRenderingContext2D, cam: ShellCamera, lit: number, t: number): void {
  if (lit <= 0.01) return;
  const k = 0.5;
  const w = Math.max(2, Math.round(cam.vw * k)), h = Math.max(2, Math.round(cam.vh * k));
  if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
  const g = layer.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.globalAlpha = 1;
  const z = cam.zoom * k;
  g.setTransform(z, 0, 0, z, (cam.anchorX - cam.x * cam.zoom) * k, (cam.anchorY - cam.y * cam.zoom) * k);
  const sp = CH13_PLAIN_SPINE, H = CH13_PLAIN_HALVES;
  // 深浅不一的绿：整片平原先铺一层，边缘由实渐虚（多层描边，不用 filter）
  g.fillStyle = `rgba(58, 124, 54, ${0.46 * lit})`;
  poly(g, CH13_PLAIN); g.fill();
  g.lineJoin = 'round';
  for (const [px, a] of [[40, 0.07], [26, 0.08], [14, 0.1], [6, 0.1]] as const) {
    g.strokeStyle = `rgba(40, 96, 48, ${a * lit})`;
    g.lineWidth = px / z;
    poly(g, CH13_PLAIN); g.stroke();
  }
  g.save();
  poly(g, CH13_PLAIN); g.clip();
  g.globalAlpha = Math.min(1, lit * 1.2);
  // 田块：深浅不同的绿 / 黄绿，大小不一，铺满平原
  for (let i = 0; i < sp.length; i++) {
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++) {
        const p = offsetPoint(i, side * H[i] * (0.08 + 0.84 * hash(i * 3 + n, side + 9)));
        const rx = 46 + hash(i, n + 4) * 70, ry = rx * (0.5 + hash(n, i + 2) * 0.4);
        g.fillStyle = hash(i + n, side + 3) > 0.5 ? 'rgba(46, 112, 52, 0.30)' : 'rgba(128, 168, 70, 0.26)';
        g.beginPath(); g.ellipse(p[0], p[1], rx, ry, hash(i, n) * 3, 0, Math.PI * 2); g.fill();
      }
    }
  }
  // 水渠：两侧各一条引水渠（顺着平原的弯，不是直梯子），隔很远才分出一小支
  const zz = cam.zoom;
  for (const side of [-1, 1]) {
    const main: Pt[] = [];
    for (let i = 0; i < sp.length; i++) main.push(offsetPoint(i, side * H[i] * 0.5));
    canal(g, main, z, 2.4 + zz * 3.6, 0.6 + 0.4 * Math.sin(t * 1.4 + side));
    for (let i = 3; i < sp.length - 3; i += 9) {
      const a = main[i], e = offsetPoint(i + 3, side * H[i] * 0.86), m = offsetPoint(i + 1, side * H[i] * 0.74);
      canal(g, [a, [(a[0] + m[0]) / 2 + 8, (a[1] + m[1]) / 2], m, e], z, 1.5 + zz * 2, 0.5);
    }
  }
  // 树丛：渠边一丛一丛的（每丛 4–6 棵，大小不一），田间再零星几棵
  const trees: { x: number; y: number; r: number; tone: number }[] = [];
  for (let i = 0; i < sp.length; i += 2) {
    for (const side of [-1, 1]) {
      const c = offsetPoint(i, side * H[i] * (0.5 + (hash(i, side + 6) - 0.5) * 0.5));
      const n = 4 + Math.floor(hash(i, side + 1) * 3);
      for (let j = 0; j < n; j++) {
        const a = hash(i * 7 + j, side + 11) * Math.PI * 2, d = 10 + hash(i * 5 + j, side + 12) * 62;
        trees.push({ x: c[0] + Math.cos(a) * d, y: c[1] + Math.sin(a) * d * 0.6, r: 15 + hash(i + j, side + 13) * 15, tone: hash(j, i) });
      }
    }
  }
  trees.sort((a, c) => a.y - c.y);
  for (const tr of trees) tree(g, tr.x, tr.y, Math.max(tr.r, 3.4 / zz), tr.tone); // 拉得很远时树也不小于约 3 像素
  g.restore();
  // 盐海的水面不盖绿
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgb(0, 0, 0)';
  poly(g, CH13_SEA); g.fill();
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(layer, 0, 0, cam.vw, cam.vh);
}
