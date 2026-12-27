/**
 * 圣经真实地理沙盘 · 地标标记与地表装饰
 *
 * 从 AtlasRenderer 拆出的绘制模块：
 * - 地标石碑与名牌避让（含创世记 1 章的抽象受造层次带）
 * - 地表装饰（草丛 / 碎石 / 耐旱刺灌木，按海拔分带）
 *
 * 两组绘制都依赖「世界坐标 → 屏幕坐标」与「地面抬升」，
 * 由调用方以回调形式注入，避免与渲染器产生循环依赖。
 */

import { CERTAINTY_COLOR, type Cartridge } from '../../data/geography/atlasChapters';

export interface GeoPainter {
  ctx: CanvasRenderingContext2D;
  /** 世界坐标 → 屏幕坐标 */
  project(wx: number, wz: number): { x: number; y: number };
  /** 某点的地面抬升高度（像素） */
  lift(wx: number, wz: number): number;
  /** 某点的海拔（米） */
  elev(wx: number, wz: number): number;
  cssW: number;
  cssH: number;
}

export interface LandmarkHit {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 地标石碑 + 名牌（自动避让）。
 * 名牌逐层上移，直到既不与其它地标名牌重叠，也不压住演员立牌。
 */
export function paintLandmarks(
  p: GeoPainter,
  c: Cartridge,
  activeAct: number,
  selectedSiteId: string | null,
  hoverSiteId: string | null,
  actorLabels: Array<{ x: number; y: number }>,
): LandmarkHit[] {
  const ctx = p.ctx;
  const hits: LandmarkHit[] = [];
  const sorted = [...c.landmarks].sort(
    (a, b) => p.project(a.wx, a.wz).y - p.project(b.wx, b.wz).y,
  );
  const placed: Array<{ x: number; y: number }> = [];

  for (const site of sorted) {
    const pos = p.project(site.wx, site.wz);
    const baseY = pos.y - p.lift(site.wx, site.wz);
    let lane = 0;
    for (; lane < 6; lane++) {
      const candidateY = baseY - 40 - lane * 19;
      const clashSite = placed.some(
        (q) => Math.abs(q.x - pos.x) < 116 && Math.abs(q.y - candidateY) < 18,
      );
      const clashActor = actorLabels.some(
        (q) => Math.abs(q.x - pos.x) < 86 && Math.abs(q.y - candidateY) < 26,
      );
      if (!clashSite && !clashActor) break;
    }
    const labelY = baseY - 40 - lane * 19;
    placed.push({ x: pos.x, y: labelY });

    const isActive = c.acts[activeAct]?.landmarkId === site.id;
    const isSelected = selectedSiteId === site.id;
    const isHover = hoverSiteId === site.id;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(pos.x, baseY + 2, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    paintStele(ctx, pos.x, baseY, CERTAINTY_COLOR[site.certainty], isActive || isSelected);

    if (lane > 0) {
      ctx.strokeStyle = 'rgba(184,137,62,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pos.x, labelY + 19);
      ctx.lineTo(pos.x, baseY - 20);
      ctx.stroke();
    }
    const label = site.name.split(' · ')[0];
    ctx.font = '500 12px "PingFang SC", sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = isSelected || isHover ? 'rgba(20,28,40,0.94)' : 'rgba(20,28,40,0.82)';
    roundRect(ctx, pos.x - tw / 2 - 7, labelY, tw + 14, 19, 5);
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#fbbf24' : 'rgba(184,137,62,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f3efe6';
    ctx.textAlign = 'center';
    ctx.fillText(label, pos.x, labelY + 13);
    ctx.restore();

    hits.push({ id: site.id, x: pos.x - 20, y: labelY - 4, w: 40, h: 64 });

    if (isActive || isSelected) {
      ctx.save();
      ctx.font = '11px "PingFang SC", sans-serif';
      ctx.fillStyle = site.elevationMeters < 0 ? '#bfe6f0' : '#f0d6a8';
      ctx.textAlign = 'center';
      ctx.fillText(`${site.elevationMeters >= 0 ? '+' : ''}${site.elevationMeters}m`, pos.x, baseY + 20);
      ctx.restore();
    }
  }
  return hits;
}

/**
 * 地标标记：未凿原石柱（古近东式竖石），顶面刻一道考据确定性色带。
 * 刻意做成风化石碑而非现代路牌，避免读成现代地图标记。
 */
function paintStele(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  highlight: boolean,
): void {
  const stone = highlight ? '#b6ac95' : '#8e8574';
  const stoneTop = highlight ? '#cdc3a9' : '#a89f8a';
  const stoneSide = highlight ? '#9a917c' : '#726a5c';
  // 柱身（上窄下宽的粗石）
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(x - 5.5, y - 30);
  ctx.lineTo(x + 5.5, y - 30);
  ctx.lineTo(x + 7, y - 2);
  ctx.lineTo(x - 7, y - 2);
  ctx.closePath();
  ctx.fill();
  // 右侧受光面
  ctx.fillStyle = stoneSide;
  ctx.beginPath();
  ctx.moveTo(x + 2, y - 30);
  ctx.lineTo(x + 5.5, y - 30);
  ctx.lineTo(x + 7, y - 2);
  ctx.lineTo(x + 2, y - 2);
  ctx.closePath();
  ctx.fill();
  // 顶面
  ctx.fillStyle = stoneTop;
  ctx.beginPath();
  ctx.moveTo(x - 5.5, y - 30);
  ctx.lineTo(x + 5.5, y - 30);
  ctx.lineTo(x + 4, y - 35);
  ctx.lineTo(x - 4, y - 35);
  ctx.closePath();
  ctx.fill();
  // 刻痕色带（考古确定性）
  ctx.fillStyle = color;
  ctx.fillRect(x - 4, y - 24, 8, 2.5);
  ctx.fillStyle = 'rgba(60,52,40,0.4)';
  ctx.fillRect(x - 3.5, y - 19, 7, 1.2);
  ctx.fillRect(x - 3.5, y - 15, 7, 1.2);
}

/**
 * 创世记 1 章专用渲染：抽象的受造层次带，不出现任何草木/陆地/实体天光。
 * 每个地标对应一层「受造层次」（深渊→光→穹苍→旱地草木→日月星辰），
 * 用纵向色带与标签表达先后次序，完全规避门禁 1 的实体化风险。
 */
export function paintEdenStages(
  p: GeoPainter,
  c: Cartridge,
  activeAct: number,
  selectedSiteId: string | null,
): LandmarkHit[] {
  const ctx = p.ctx;
  const hits: LandmarkHit[] = [];
  const layers = c.landmarks;
  const bandW = Math.min(150, (p.cssW - 140) / Math.max(1, layers.length));
  const topY = p.cssH * 0.2;
  const bandH = Math.min(210, p.cssH * 0.42);
  const startX = (p.cssW - bandW * layers.length) / 2;

  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    const x = startX + i * bandW;
    const isActive = c.acts[activeAct]?.landmarkId === l.id;
    const isSel = selectedSiteId === l.id;

    // 层次色带：越靠后越明亮（光→穹苍→旱地→星辰）
    const grad = ctx.createLinearGradient(0, topY, 0, topY + bandH);
    const t = i / Math.max(1, layers.length - 1);
    const top = `rgba(${Math.round(18 + t * 150)},${Math.round(24 + t * 168)},${Math.round(38 + t * 186)},0.92)`;
    const bottom = `rgba(${Math.round(10 + t * 120)},${Math.round(14 + t * 132)},${Math.round(24 + t * 150)},0.94)`;
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(x + 4, topY, bandW - 8, bandH);

    // 层次边框（当前激活层高亮）
    ctx.strokeStyle = isActive || isSel ? 'rgba(251,191,36,0.95)' : 'rgba(184,137,62,0.45)';
    ctx.lineWidth = isActive || isSel ? 2.4 : 1;
    ctx.strokeRect(x + 4, topY, bandW - 8, bandH);

    // 第几层 / 受造次序
    ctx.fillStyle = isActive || isSel ? '#fbbf24' : 'rgba(243,239,230,0.75)';
    ctx.font = '600 20px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x + bandW / 2, topY + 34);

    // 地标名
    ctx.font = '500 12px "PingFang SC", sans-serif';
    const label = l.name.split(' · ')[0];
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(20,28,40,0.88)';
    roundRect(ctx, x + bandW / 2 - tw / 2 - 7, topY + bandH + 8, tw + 14, 19, 5);
    ctx.fill();
    ctx.strokeStyle = isActive || isSel ? '#fbbf24' : 'rgba(184,137,62,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f3efe6';
    ctx.fillText(label, x + bandW / 2, topY + bandH + 21);

    // 摘要：竖排折行，避免多带横向文字互相重叠
    ctx.fillStyle = 'rgba(243,239,230,0.62)';
    ctx.font = '11px "PingFang SC", sans-serif';
    const maxChars = Math.max(6, Math.floor((bandW - 16) / 11));
    const lines: string[] = [];
    let cur = '';
    for (const ch of l.summary) {
      cur += ch;
      if (cur.length >= maxChars) {
        lines.push(cur);
        cur = '';
        if (lines.length >= 4) break;
      }
    }
    if (cur && lines.length < 4) lines.push(cur);
    lines.forEach((ln, li) => {
      const truncated = li === lines.length - 1 && l.summary.length > lines.join('').length;
      ctx.fillText(truncated ? `${ln}…` : ln, x + bandW / 2, topY + bandH + 40 + li * 14);
    });

    hits.push({ id: l.id, x: x + 4, y: topY, w: bandW - 8, h: bandH });
  }

  // 受造次序箭头
  const arrowY = topY + bandH + 106;
  ctx.strokeStyle = 'rgba(251,191,36,0.5)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(startX + 8, arrowY);
  ctx.lineTo(startX + bandW * layers.length - 8, arrowY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(251,191,36,0.75)';
  ctx.font = '11px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('受造次序（第一日至第六日）', startX + (bandW * layers.length) / 2, arrowY + 18);

  return hits;
}

/**
 * 地表装饰：草丛 / 碎石 / 耐旱刺灌木。
 * - 全部贴地（减去该点地形抬升），绝不悬空；
 * - 按海拔分带：>1100m 荒漠高原只有碎石与刺灌木，无草丛。
 */
export function paintScatter(p: GeoPainter, minWx: number, minWz: number, maxWx: number, maxWz: number): void {
  const ctx = p.ctx;
  const spanX = Math.round(maxWx - minWx);
  const spanZ = Math.round(maxWz - minWz);
  const count = Math.min(90, Math.max(28, (spanX * spanZ) / 16));

  for (let i = 0; i < count; i++) {
    const gx = minWx + ((i * 37) % Math.max(1, spanX));
    const gz = minWz + ((i * 53) % Math.max(1, spanZ));
    const elev = p.elev(gx, gz);
    if (elev < 0) continue;
    const pos = p.project(gx, gz);
    if (pos.x < 0 || pos.x > p.cssW || pos.y < 0 || pos.y > p.cssH) continue;
    // 装饰必须贴地：减去该点的地形抬升高度
    const groundY = pos.y - p.lift(gx, gz);
    const k = i % 8;

    // 地理分带：>1100m 荒漠高原只留碎石与刺灌木，无草丛
    if (elev > 1100) {
      if (k % 3 === 0) {
        ctx.fillStyle = 'rgba(126,118,104,0.62)';
        ctx.beginPath();
        ctx.ellipse(pos.x, groundY - 1, 2.8, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (k % 3 === 1) {
        ctx.strokeStyle = 'rgba(112,104,86,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pos.x, groundY);
        ctx.lineTo(pos.x - 2.4, groundY - 3.2);
        ctx.moveTo(pos.x, groundY - 1.4);
        ctx.lineTo(pos.x + 2.2, groundY - 2.8);
        ctx.stroke();
      }
      continue;
    }

    if (k === 0) {
      // 石块：贴地的小碎石
      ctx.fillStyle = 'rgba(118,112,96,0.72)';
      ctx.beginPath();
      ctx.ellipse(pos.x, groundY - 1, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (k === 3) {
      // 草丛：三片叶子的低矮草簇
      ctx.fillStyle = 'rgba(96,122,74,0.55)';
      for (const [ox, oy, w, h] of [
        [-2.6, 0, 1.7, 4.2],
        [0.1, 0, 1.9, 5.2],
        [2.5, 0, 1.6, 3.6],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(pos.x + ox, groundY + oy);
        ctx.quadraticCurveTo(pos.x + ox - 1.2, groundY + oy - h * 0.6, pos.x + ox + 0.4, groundY + oy - h);
        ctx.quadraticCurveTo(pos.x + ox + 1.4, groundY + oy - h * 0.55, pos.x + ox + w, groundY + oy);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // 单片草叶
      ctx.fillStyle = 'rgba(92,116,68,0.40)';
      ctx.beginPath();
      ctx.moveTo(pos.x - 0.8, groundY);
      ctx.quadraticCurveTo(pos.x - 1.8, groundY - 2, pos.x - 1.2, groundY - 3.8);
      ctx.quadraticCurveTo(pos.x + 0.2, groundY - 2, pos.x + 0.8, groundY);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
