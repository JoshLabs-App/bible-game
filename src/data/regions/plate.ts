/**
 * 区域共用件：近东底图的边长、像素范围 → uv、区域数据的形状、镜头缩放下限的公式。
 * 各区域文件（canaan.ts、egypt.ts ……）只引用本文件，彼此不互相依赖。
 */
/** 近东底图边长（像素，near_east_3d.webp）。 */
export const NEAR_EAST_PLATE_PX = 3840;
/** 主沙盘取样场边长（terrainSplatRenderer.ts 的 S）。 */
export const NEAR_EAST_FIELD_PX = 768;
/** 底图像素 → 主沙盘世界像素的比例（TERRAIN_PLATES.near_east：64,800 × 60,000 世界像素 ÷ 3840）。 */
export const PLATE_WORLD_PER_PX = { x: 64800 / NEAR_EAST_PLATE_PX, y: 60000 / NEAR_EAST_PLATE_PX } as const;

export type UvPath = ReadonlyArray<[number, number]>;
export interface PlatePx { x: number; y: number; w: number; h: number }
export interface RegionUv { u0: number; v0: number; u1: number; v1: number }

export function regionUv(r: PlatePx): RegionUv {
  return {
    u0: r.x / NEAR_EAST_PLATE_PX, v0: r.y / NEAR_EAST_PLATE_PX,
    u1: (r.x + r.w) / NEAR_EAST_PLATE_PX, v1: (r.y + r.h) / NEAR_EAST_PLATE_PX,
  };
}

/** 区域数据的形状（每个区域一个文件，导出一个这样的常量）。 */
export interface RegionDef {
  id: string;
  /** 画面图（裁片原分辨率，有损）与取样图（无损，按 5 倍缩小）。 */
  url: string;
  fieldUrl: string;
  /** 在 near_east 底图里的像素范围（5 的倍数）。 */
  px: PlatePx;
  /** 章节坐标原点站点（主沙盘站点表 MIDDLE_EAST_SITES 的 id）；单位 = 每章节单位对应多少主沙盘世界像素（目前都是 1）。 */
  origin: string;
  unit: number;
  /** 镜头缩放下限（章数据里 camera.zoom 的单位，向上取 3 位）：手机竖屏 390×844 与宽屏 1297×928。 */
  zoomFloor: { phone: number; wide: number };
}

/**
 * 镜头缩放下限公式（与 src/engine/shell/camera.ts 同一口径，纯计算，不依赖 DOM）：
 * 屏幕缩放下限 = max(屏宽 / 区域世界宽, 屏高 / 区域世界高) × 1.004；
 * 章数据里写的缩放会乘「大屏放大系数」viewScale = clamp(min(屏宽 / 390, 屏高 / 520), 1, 2) 才是屏幕缩放，所以章数据单位的下限 = 屏幕下限 ÷ viewScale。
 */
export function zoomFloorFor(px: PlatePx, vw: number, vh: number): number {
  const W = px.w * PLATE_WORLD_PER_PX.x, H = px.h * PLATE_WORLD_PER_PX.y;
  const viewScale = Math.max(1, Math.min(2, Math.min(vw / 390, vh / 520)));
  return (Math.max(vw / W, vh / H) * 1.004) / viewScale;
}
export const PHONE_VIEW = { w: 390, h: 844 } as const;
export const WIDE_VIEW = { w: 1297, h: 928 } as const;
export function zoomFloors(px: PlatePx): { phone: number; wide: number } {
  const up = (x: number) => Math.ceil(x * 1000 - 1e-9) / 1000;
  return { phone: up(zoomFloorFor(px, PHONE_VIEW.w, PHONE_VIEW.h)), wide: up(zoomFloorFor(px, WIDE_VIEW.w, WIDE_VIEW.h)) };
}
