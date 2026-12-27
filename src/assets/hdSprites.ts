import { offlineAssetUrl } from './offlineAssetUrl';

export type HdSpriteId =
  | 'moses'
  | 'adam'
  | 'eve'
  | 'patriarch'
  | 'villager'
  | 'warrior'
  | 'raider'
  | 'esau'
  | 'clansman'
  | 'matriarch'
  | 'matriarch_walk1'
  | 'matriarch_walk2'
  | 'matriarch_work'
  | 'jacob_bow'
  | 'jacob_esau_embrace'
  | 'jacob_esau_embrace_hd'
  | 'skins_garment'
  | 'skins_woman'
  | 'joseph_coat'
  | 'joseph_vizier'
  | 'townsman'
  | 'townswoman'
  | 'egypt_guard'
  | 'holy_fire'
  | 'sheep'
  | 'camel'
  | 'camel_walk1'
  | 'camel_walk2'
  | 'cattle'
  | 'cattle_graze1'
  | 'cattle_graze2'
  | 'cattle_walk1'
  | 'cattle_walk2'
  | 'donkey'
  | 'donkey_graze'
  | 'donkey_walk'
  | 'livestock_heading'
  | 'succoth_rider'
  | 'lion_pair'
  | 'deer_pair'
  | 'whale'
  | 'lore_stele'
  | 'havilah_gems'
  | 'astrolabe_pedestal'
  | 'dove_pair'
  | 'stone_altar'
  | 'noah_ark'
  | 'ark_relic'
  | 'babel_tower'
  | 'babel_ruins'
  | 'bedouin_tent'
  | 'burning_bush'
  | 'stone_well'
  | 'walled_city'
  | 'sodom_ruins'
  | 'royal_granary'
  | 'sacred_oak'
  | 'covenant_pillar'
  | 'ur_ziggurat'
  | 'memphis_pyramid'
  | 'mudbrick_courtyard'
  | 'mudbrick_market'
  | 'mudbrick_homestead'
  | 'city_gatehouse'
  | 'nomad_tent_black'
  | 'shepherd_tent_side'
  | 'succoth_booth'
  | 'proto_stone_hut'
  | 'burnt_ruin_house';

export type AnimatedSheetId =
  | 'moses'
  | 'adam'
  | 'eve'
  | 'patriarch'
  | 'villager'
  | 'warrior'
  | 'raider'
  | 'esau'
  | 'clansman'
  | 'matriarch'
  | 'maid'
  | 'rachel'
  | 'child'
  | 'joseph_child'
  | 'sheep'
  | 'camel'
  | 'donkey'
  | 'lion'
  | 'deer';

/**
 * 人物 5 行多方向图集（6 列 x 5 行）：
 *   Row 0: 斜前/正前待机 (SE/S Idle)
 *   Row 1: 斜前/正前行走 (SE/S Walk，镜像 = SW)
 *   Row 2: 横向纯侧面行走 (E Walk，镜像 = W)
 *   Row 3: 斜后/正背影行走 (NE/N Walk，镜像 = NW)
 *   Row 4: 斜后/正背影待机 (NE/N Idle，镜像 = NW)
 *
 * 动物 4 行多方向图集（4 列 x 4 行）：
 *   Row 0: 斜前/侧面吃草待机 (SE/E Idle)
 *   Row 1: 斜前/侧面行走 (SE/E Walk，镜像 = SW/W)
 *   Row 2: 斜后背影行走 (NE/N Walk，镜像 = NW)
 *   Row 3: 斜后背影吃草待机 (NE/N Idle，镜像 = NW)
 */
interface SheetSpec {
  cols: number;
  rows: number;
  cellPx: number;
  idleFps: number;
  walkFps: number;
  hasSideWalkRow: boolean;
}

const ANIMATED_SHEET_SPECS: Record<AnimatedSheetId, SheetSpec> = {
  moses: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.4, walkFps: 10.5, hasSideWalkRow: true },
  adam: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.4, walkFps: 10.8, hasSideWalkRow: true },
  eve: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.4, walkFps: 10.8, hasSideWalkRow: true },
  patriarch: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.2, walkFps: 10.4, hasSideWalkRow: true },
  villager: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.6, walkFps: 11.4, hasSideWalkRow: true },
  warrior: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.6, walkFps: 11.6, hasSideWalkRow: true },
  raider: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.6, walkFps: 11.6, hasSideWalkRow: true },
  esau: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.2, walkFps: 10.6, hasSideWalkRow: true },
  clansman: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.2, walkFps: 10.4, hasSideWalkRow: true },
  matriarch: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.2, walkFps: 10.2, hasSideWalkRow: true },
  maid: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.3, walkFps: 10.4, hasSideWalkRow: true },
  rachel: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.2, walkFps: 10.2, hasSideWalkRow: true },
  child: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.5, walkFps: 10.8, hasSideWalkRow: true },
  joseph_child: { cols: 6, rows: 5, cellPx: 256, idleFps: 3.4, walkFps: 10.8, hasSideWalkRow: true },
  sheep: { cols: 4, rows: 4, cellPx: 256, idleFps: 1.5, walkFps: 5.6, hasSideWalkRow: false },
  camel: { cols: 4, rows: 4, cellPx: 256, idleFps: 1.5, walkFps: 5.2, hasSideWalkRow: false },
  donkey: { cols: 4, rows: 4, cellPx: 256, idleFps: 1.6, walkFps: 5.8, hasSideWalkRow: false },
  lion: { cols: 4, rows: 4, cellPx: 256, idleFps: 1.8, walkFps: 6.8, hasSideWalkRow: false },
  deer: { cols: 4, rows: 4, cellPx: 256, idleFps: 2.0, walkFps: 7.4, hasSideWalkRow: false },
};

/**
 * 将网格朝向弧度 `facing = atan2(dgy, dgx)` 转换为屏幕空间方向向量 `(sx, sy)` 及角度：
 * - `sx > 0`: 朝屏幕右侧；`sx < 0`: 朝屏幕左侧（启用水平镜像翻转 `flipX`）
 * - `sy > 0`: 朝屏幕下方（面朝玩家镜头）；`sy < 0`: 朝屏幕上方（背对玩家镜头，露背影！）
 */
export function resolveIsometricFacingBand(facingRad: number, horizontalDeadZone = 1e-8): {
  band: 'front' | 'side' | 'back';
  flipX: boolean;
  vertical: boolean;
} {
  const sx = (Math.cos(facingRad) - Math.sin(facingRad)) * 2.0;
  const sy = Math.cos(facingRad) + Math.sin(facingRad);
  const absX = Math.abs(sx);
  const flipX = sx < -horizontalDeadZone;
  const vertical = absX < 0.24 * Math.abs(sy);

  // sy < -0.22*absX（屏幕仰角超过约 12° 向上移动）即切换为斜后背影！
  if (sy < -0.22 * Math.max(0.4, absX)) {
    return { band: 'back', flipX, vertical };
  }
  // 水平横向移动（屏幕上下分量很小）切换为纯侧面行走！
  if (Math.abs(sy) <= 0.34 * absX) {
    return { band: 'side', flipX, vertical };
  }
  return { band: 'front', flipX, vertical };
}

const LIVESTOCK_HEADING_ROWS = { cattle: 0, camel: 1, donkey: 2 } as const;
const ANIMAL_ATLAS_CELL = 256;

const ALL_SPRITE_IDS: ReadonlyArray<HdSpriteId> = [
  'moses',
  'adam',
  'eve',
  'patriarch',
  'villager',
  'warrior',
  'raider',
  'esau',
  'clansman',
  'matriarch',
  'matriarch_walk1',
  'matriarch_walk2',
  'matriarch_work',
  'jacob_bow',
  'jacob_esau_embrace',
  'skins_garment',
  'skins_woman',
  'joseph_coat',
  'joseph_vizier',
  'townsman',
  'townswoman',
  'egypt_guard',
  'holy_fire',
  'sheep',
  'camel',
  'camel_walk1',
  'camel_walk2',
  'cattle',
  'cattle_graze1',
  'cattle_graze2',
  'cattle_walk1',
  'cattle_walk2',
  'donkey',
  'donkey_graze',
  'donkey_walk',
  'livestock_heading',
  'succoth_rider',
  'lion_pair',
  'deer_pair',
  'whale',
  'lore_stele',
  'havilah_gems',
  'astrolabe_pedestal',
  'dove_pair',
  'stone_altar',
  'noah_ark',
  'ark_relic',
  'babel_tower',
  'babel_ruins',
  'bedouin_tent',
  'burning_bush',
  'stone_well',
  'walled_city',
  'sodom_ruins',
  'royal_granary',
  'sacred_oak',
  'covenant_pillar',
  'ur_ziggurat',
  'memphis_pyramid',
  'mudbrick_courtyard',
  'mudbrick_market',
  'mudbrick_homestead',
  'city_gatehouse',
  'nomad_tent_black',
  'shepherd_tent_side',
  'succoth_booth',
  'proto_stone_hut',
  'burnt_ruin_house',
];

/** 可选/并行产出的高清增补精灵：预加载并优先渲染，未落盘或加载失败时平滑回退基础版，保证随时可构建可运行 */
const OPTIONAL_HD_SPRITE_IDS: ReadonlyArray<HdSpriteId> = [
  'jacob_esau_embrace_hd',
];

const ALL_SHEET_IDS: ReadonlyArray<AnimatedSheetId> = [
  'moses',
  'adam',
  'eve',
  'patriarch',
  'villager',
  'warrior',
  'raider',
  'esau',
  'clansman',
  'matriarch',
  'maid',
  'rachel',
  'child',
  'joseph_child',
  'sheep',
  'camel',
  'donkey',
  'lion',
  'deer',
];

const spriteCache: Partial<Record<HdSpriteId, HTMLImageElement>> = {};
const spriteStarted = new Set<HdSpriteId>();

const sheetCache: Partial<Record<AnimatedSheetId, HTMLImageElement>> = {};
const sheetStarted = new Set<AnimatedSheetId>();

export function preloadAllHdSprites(): void {
  if (typeof Image === 'undefined') return;
  for (const id of [...ALL_SPRITE_IDS, ...OPTIONAL_HD_SPRITE_IDS]) {
    if (spriteStarted.has(id)) continue;
    spriteStarted.add(id);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      spriteCache[id] = img;
    };
    img.onerror = () => {
      // 新贴图尚未落盘或加载失败时保持 cache 为空，由渲染层平滑回退至既有贴图
    };
    img.src = offlineAssetUrl(`/sprites/${id}.webp`);
  }
  for (const sid of ALL_SHEET_IDS) {
    if (sheetStarted.has(sid)) continue;
    sheetStarted.add(sid);
    const sImg = new Image();
    sImg.decoding = 'async';
    sImg.onload = () => {
      sheetCache[sid] = sImg;
    };
    sImg.onerror = () => {
      // 新图集尚未落盘或加载失败时保持 cache 为空，由渲染层平滑回退至既有图集
    };
    sImg.src = offlineAssetUrl(`/sprites/${sid}_sheet.webp`);
  }
}

export function getHdSprite(id: HdSpriteId): HTMLImageElement | null {
  if (!spriteStarted.has(id)) {
    preloadAllHdSprites();
  }
  const img = spriteCache[id];
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export function getAnimatedSheet(id: AnimatedSheetId): HTMLImageElement | null {
  if (!sheetStarted.has(id)) {
    preloadAllHdSprites();
  }
  const img = sheetCache[id];
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export interface DrawHdSpriteOptions {
  /** 目标显示尺寸（正方形精灵边长，屏幕像素） */
  sizePx: number;
  /** 是否水平镜像翻转（用于朝向左侧行走的角色或走兽） */
  flipX?: boolean;
  /** 垂直偏移（例如行走轻跃或海浪起伏，负值为向上） */
  offsetY?: number;
  /** 轻微旋转弧度（用于步伐微倾或白鸽盘旋） */
  rotationRad?: number;
  /** 呼吸/脉动水平与垂直微缩放 */
  scaleX?: number;
  scaleY?: number;
  /** 透明度 (0..1) */
  alpha?: number;
  /** 脚底接地偏移比例（默认 0.055，使脚底精确踩在等轴测网格点上） */
  anchorBottomRatio?: number;
  /** 从图集中绘制单个精灵时使用的源像素范围。 */
  sourceRect?: { x: number; y: number; width: number; height: number };
}

export interface DrawAnimatedSpriteOptions extends DrawHdSpriteOptions {
  /** 当前动画状态：idle（原地呼吸/挥手/低头吃草）或 walk（迈步行走序列帧） */
  state: 'idle' | 'walk';
  /** 网格朝向弧度（自动解算正面/侧面/背影与左右镜像！） */
  facingRad: number;
  /** 全局秒数 + 个体相位偏移，用于计算当前播放帧 */
  animClockSec: number;
  /** 待机是否采用往返平滑循环（ping-pong），默认 true 使呼吸和吃草更自然柔顺 */
  pingPongIdle?: boolean;
}

/**
 * 绘制《帝国时代》式多方向多帧序列动画精灵表（自动根据 facingRad 切换斜前/纯侧面/斜后背影 + 左右镜像）。
 */
export function drawAnimatedSpriteCentered(
  ctx: CanvasRenderingContext2D,
  id: AnimatedSheetId,
  opts: DrawAnimatedSpriteOptions
): boolean {
  const sheet = getAnimatedSheet(id);
  if (!sheet) return false;

  const spec = ANIMATED_SHEET_SPECS[id];
  const {
    sizePx,
    state,
    facingRad,
    animClockSec,
    pingPongIdle = true,
    offsetY = 0,
    rotationRad = 0,
    scaleX = 1,
    scaleY = 1,
    alpha = 1,
    anchorBottomRatio = 0.055,
  } = opts;

  const actualRows = Math.max(2, Math.round(sheet.naturalHeight / spec.cellPx));
  const { band, flipX } = resolveIsometricFacingBand(facingRad, spec.hasSideWalkRow ? 0.12 : undefined);

  let row = 0;
  if (actualRows >= 5 && spec.hasSideWalkRow) {
    // 5-row human directional atlas
    if (state === 'walk') {
      row = band === 'back' ? 3 : band === 'side' ? 2 : 1;
    } else {
      row = band === 'back' ? 4 : 0;
    }
  } else if (actualRows >= 4) {
    // 4-row animal directional atlas
    if (state === 'walk') {
      row = band === 'back' ? 2 : 1;
    } else {
      row = band === 'back' ? 3 : 0;
    }
  } else {
    // Legacy 2-row fallback
    row = state === 'walk' ? 1 : 0;
  }

  const fps = state === 'walk' ? spec.walkFps : spec.idleFps;
  const rawTick = Math.max(0, Math.floor(animClockSec * fps));
  let col = 0;
  if (id === 'sheep' && state === 'idle') {
    // sheep_sheet 第 0 行与第 3 行的 col 1,2,3 为四蹄稳立低头吃草，跳过 col 0 腾跃帧，确保绵羊待机 100% 安静吃草不乱跳！
    const grazeCols = [1, 2, 3, 2];
    col = grazeCols[rawTick % grazeCols.length];
  } else if (id === 'sheep' && state === 'walk' && row === 1) {
    // 行走时仅使用四蹄自然交替迈步的 col 1 与 col 3，跳过前肢腾跃的奔跑帧！
    col = rawTick % 2 === 0 ? 1 : 3;
  } else if (state === 'walk' || !pingPongIdle || spec.cols <= 2) {
    col = rawTick % spec.cols;
  } else {
    const span = spec.cols * 2 - 2;
    const m = rawTick % span;
    col = m < spec.cols ? m : span - m;
  }

  const cellW = Math.floor(sheet.naturalWidth / spec.cols);
  const cellH = Math.floor(sheet.naturalHeight / actualRows);
  const srcX = col * cellW;
  const srcY = Math.min(actualRows - 1, row) * cellH;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (alpha < 0.999) {
    ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  }
  ctx.translate(0, offsetY);
  if (rotationRad !== 0) {
    ctx.rotate(rotationRad);
  }
  const sx = (flipX ? -1 : 1) * scaleX;
  if (sx !== 1 || scaleY !== 1) {
    ctx.scale(sx, scaleY);
  }

  const drawX = -sizePx * 0.5;
  const drawY = -sizePx * (1 - anchorBottomRatio);
  ctx.drawImage(sheet, srcX, srcY, cellW, cellH, drawX, drawY, sizePx, sizePx);
  ctx.restore();
  return true;
}

/**
 * 在当前坐标系原点 (0, 0) 以底部中心锚点绘制超清 45° 3D 精灵。
 * 返回 true 表示精灵已就绪并完成绘制；返回 false 表示图片尚在首帧异步加载中，调用方可执行轻量兜底绘制。
 */
export function drawHdSpriteCentered(
  ctx: CanvasRenderingContext2D,
  id: HdSpriteId,
  opts: DrawHdSpriteOptions
): boolean {
  const img = getHdSprite(id);
  if (!img) return false;

  const {
    sizePx,
    flipX = false,
    offsetY = 0,
    rotationRad = 0,
    scaleX = 1,
    scaleY = 1,
    alpha = 1,
    anchorBottomRatio = 0.055,
    sourceRect,
  } = opts;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (alpha < 0.999) {
    ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  }
  ctx.translate(0, offsetY);
  if (rotationRad !== 0) {
    ctx.rotate(rotationRad);
  }
  const sx = (flipX ? -1 : 1) * scaleX;
  if (sx !== 1 || scaleY !== 1) {
    ctx.scale(sx, scaleY);
  }

  const drawX = -sizePx * 0.5;
  const drawY = -sizePx * (1 - anchorBottomRatio);
  if (sourceRect) {
    const { x, y, width, height } = sourceRect;
    ctx.drawImage(img, x, y, width, height, drawX, drawY, sizePx, sizePx);
  } else {
    ctx.drawImage(img, drawX, drawY, sizePx, sizePx);
  }
  ctx.restore();
  return true;
}

export function drawLivestockHeadingCentered(
  ctx: CanvasRenderingContext2D,
  species: keyof typeof LIVESTOCK_HEADING_ROWS,
  heading: ReturnType<typeof resolveIsometricFacingBand>,
  stride: number,
  opts: DrawHdSpriteOptions
): boolean {
  if (!heading.vertical && heading.band !== 'back') return false;

  // 两帧斜后方迈步，随后是正后、正前。直行时镜像交替抬起另一侧的腿。
  const column = heading.vertical ? (heading.band === 'back' ? 2 : 3) : stride;
  return drawAnimalAtlasCell(ctx, 'livestock_heading', column, LIVESTOCK_HEADING_ROWS[species], {
    ...opts,
    flipX: heading.vertical ? stride === 1 : heading.flipX,
  });
}

export function drawSuccothRiderCentered(
  ctx: CanvasRenderingContext2D,
  heading: ReturnType<typeof resolveIsometricFacingBand>,
  stride: number,
  opts: DrawHdSpriteOptions
): boolean {
  return drawAnimalAtlasCell(ctx, 'succoth_rider', stride, heading.band === 'back' ? 1 : 0, {
    ...opts,
    flipX: heading.flipX,
  });
}

function drawAnimalAtlasCell(
  ctx: CanvasRenderingContext2D,
  id: 'livestock_heading' | 'succoth_rider',
  column: number,
  row: number,
  opts: DrawHdSpriteOptions
): boolean {
  const cell = ANIMAL_ATLAS_CELL;
  return drawHdSpriteCentered(ctx, id, {
    ...opts,
    sourceRect: { x: column * cell, y: row * cell, width: cell, height: cell },
  });
}
