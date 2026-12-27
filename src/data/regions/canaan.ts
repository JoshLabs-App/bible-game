/**
 * 区域裁片「迦南地」：近东底图 near_east_3d.webp（3840×3840）里裁出的一块。
 * 产物由 scripts/gen-region-crops.mjs 生成，本文件的像素范围必须与脚本一致（按 5 像素对齐，
 * 取样场把 3840 缩成 768，正好 5 倍）；scripts/audit-regions.mjs 逐值检查。
 * 区域共用的常量与类型（底图边长、uv 范围换算、缩放下限公式）在 plate.ts，本文件为兼容旧引用原样转出。
 */
import { NEAR_EAST_FIELD_PX, NEAR_EAST_PLATE_PX, regionUv, type RegionDef, type RegionUv, type UvPath } from './plate';

export { NEAR_EAST_FIELD_PX, NEAR_EAST_PLATE_PX, regionUv };
export type { RegionUv, UvPath };

export const CANAAN_REGION = {
  id: 'canaan',
  url: '/terrains/regions/canaan_full.webp',
  /** 取样专用图（无损，按 5 倍缩小；见 scripts/gen-region-crops.mjs 的说明）。 */
  fieldUrl: '/terrains/regions/canaan_field.webp',
  /** 在 near_east 底图里的像素范围。 */
  px: { x: 920, y: 1540, w: 620, h: 1000 },
  /** 章节坐标原点站点（主沙盘站点表 id）与单位（1 章节单位 = 1 主沙盘世界像素）。 */
  origin: 'bethel',
  unit: 1,
  /** 镜头缩放下限（章数据单位）：手机竖屏 390×844 / 宽屏 1297×928；低于它镜头会被顶住。由 plate.ts 的 zoomFloors 算出，audit-regions 检查。 */
  zoomFloor: { phone: 0.055, wide: 0.07 },
} as const satisfies RegionDef;

export const CANAAN_UV: RegionUv = regionUv(CANAAN_REGION.px);

// ---- 手绘水系与古商道折线（取自主沙盘 terrainSplatRenderer.ts 顶部常量；第 13 章的河、死海、平原也由它们生成）----


/** 约旦河（100% 卫星校准，对齐 near_east_3d.webp）。第 13 章的河、死海、平原多边形也由它生成。 */
export const JORDAN_RIVER_UV: UvPath = [
  [0.326, 0.432],
  [0.323, 0.455], // 加利利海
  [0.321, 0.478],
  [0.321, 0.495], // 疏割—示剑渡河口
  [0.320, 0.518],
  [0.320, 0.536], // 汇入死海北端
];

export const JABBOK_RIVER_UV: UvPath = [
  [0.356, 0.502],
  [0.346, 0.499],
  [0.338, 0.496], // 雅博渡口浅滩（毗努伊勒）
  [0.326, 0.495], // 经疏割北缘
  [0.321, 0.495], // 汇入约旦河
];

/** 死海椭圆（中心与半径，取样场和第 13 章水面共用）。 */
export const DEAD_SEA_UV = { u: 0.320, v: 0.556, ru: 0.0056, rv: 0.0235 } as const;
export const GALILEE_UV = { u: 0.323, v: 0.455, ru: 0.0045, rv: 0.0078 } as const;

export const CANAAN_MEADOW_UV: UvPath = [
  [0.326, 0.428],
  [0.305, 0.474],
  [0.306, 0.518],
  [0.301, 0.556],
  [0.268, 0.560],
];

export const PATRIARCH_TRAIL_SEGMENTS_UV: ReadonlyArray<UvPath> = [
  [
    [0.818, 0.555], [0.695, 0.445], [0.562, 0.348], [0.455, 0.222], [0.398, 0.278], [0.365, 0.348],
    [0.352, 0.415], [0.342, 0.474], [0.338, 0.496], [0.326, 0.495], [0.307, 0.495], [0.306, 0.518],
    [0.306, 0.536], [0.301, 0.556], [0.286, 0.578], [0.218, 0.618], [0.146, 0.595], [0.118, 0.652],
  ],
  [[0.352, 0.415], [0.326, 0.432], [0.304, 0.474], [0.307, 0.495]],
  [[0.338, 0.496], [0.338, 0.548], [0.327, 0.578], [0.332, 0.625]],
];

