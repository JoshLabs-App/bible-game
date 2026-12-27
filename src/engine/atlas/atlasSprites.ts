/**
 * 圣经真实地理沙盘 · 立牌精灵工具
 *
 * 负责精灵的加载、内容包围盒检测与等轴测立牌绘制。
 * 立牌按「屏幕像素高度」渲染，与地图缩放解耦，避免在远景缩成小点。
 */

export interface SpriteBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

const spriteCache = new Map<string, HTMLImageElement>();
const boundsCache = new Map<string, SpriteBounds>();

/**
 * 扫描精灵 alpha 通道求出有效内容包围盒。
 * 这些立牌画布均为 512/768 方形且四周留白（内容仅占 27%~88%），
 * 若按整张图定位，人物会缩成小点并悬空；按内容包围盒裁剪绘制才正确落地。
 */
export function detectSpriteBounds(url: string, img: HTMLImageElement): SpriteBounds {
  const cached = boundsCache.get(url);
  if (cached) return cached;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return { x: 0, y: 0, w, h };

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c2 = canvas.getContext('2d', { willReadFrequently: true });
  if (!c2) return { x: 0, y: 0, w, h };
  c2.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try {
    data = c2.getImageData(0, 0, w, h).data;
  } catch {
    return { x: 0, y: 0, w, h };
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  // 逐行扫描 alpha，步长 2 足够精确且快 4 倍
  for (let y = 0; y < h; y += 2) {
    const rowStart = y * w * 4;
    for (let x = 0; x < w; x += 2) {
      if (data[rowStart + x * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const bounds: SpriteBounds =
    maxX < 0
      ? { x: 0, y: 0, w, h }
      : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  boundsCache.set(url, bounds);
  return bounds;
}

/** 预加载精灵并异步检测其内容包围盒。 */
export function loadSprite(url: string): void {
  if (!url || spriteCache.has(url)) return;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => detectSpriteBounds(url, img);
  img.src = url;
  spriteCache.set(url, img);
}

/** 取已加载的精灵与内容包围盒；未就绪时返回 null。 */
export function getSprite(url: string): { img: HTMLImageElement; bounds: SpriteBounds } | null {
  const img = spriteCache.get(url);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  const bounds = boundsCache.get(url);
  if (!bounds) return null;
  return { img, bounds };
}

/**
 * 在等轴测地面上绘制一张立牌。
 * 内容区底边贴地，水平居中；落地阴影先画，让立牌压在其上。
 */
export function drawBillboard(
  ctx: CanvasRenderingContext2D,
  url: string,
  px: number,
  footY: number,
  worldSize: number,
  flipX: boolean,
): { width: number; height: number } {
  const entry = getSprite(url);
  if (!entry) return { width: 0, height: 0 };
  const { img, bounds } = entry;

  // 卡带的 size 是「沙盘单位」（约 5~12），地图缩放后 1 单位仅几像素，
  // 直接乘算会让立牌缩成小点，因此按屏幕像素高度渲染并与缩放解耦。
  const targetH = Math.max(30, Math.min(190, worldSize * 16.7));
  const scale = targetH / bounds.h;
  const drawW = bounds.w * scale;
  const drawH = targetH;

  // 落地阴影
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath();
  ctx.ellipse(px, footY, drawW * 0.26, Math.max(2.5, drawW * 0.09), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, footY);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, bounds.x, bounds.y, bounds.w, bounds.h, -drawW / 2, -drawH, drawW, drawH);
  ctx.restore();

  return { width: drawW, height: drawH };
}

/** 立牌在屏幕上的高度（与绘制逻辑一致，供名牌定位使用）。 */
export function billboardHeight(worldSize: number): number {
  return Math.max(30, Math.min(190, worldSize * 16.7));
}

/** 道具 kind → 本项目已有精灵的兜底映射（3D 卡带未给 spriteUrl 时使用）。 */
export function kindFallbackSprite(kind: string): string | null {
  const map: Record<string, string> = {
    patriarch_tent: '/sprites/bedouin_tent.webp',
    shepherd_tent: '/sprites/shepherd_tent_side.webp',
    stone_well: '/sprites/stone_well.webp',
    stone_altar: '/sprites/stone_altar.webp',
    sacred_oak: '/sprites/sacred_oak.webp',
    covenant_pillar: '/sprites/covenant_pillar.webp',
  };
  return map[kind] ?? null;
}
