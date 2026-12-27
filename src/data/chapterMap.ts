/**
 * 章节坐标 ⇄ 主沙盘世界像素 ⇄ 站点：每个有真实地图的区域一个原点站点，单位 1（1 章节单位 = 1 主沙盘世界像素，x 向东、y 向南）。
 * 区域与原点在 src/data/regions/<id>.ts（canaan = 伯特利，egypt = 歌珊）；本文件只做换算，不放坐标数字。
 * 第 13 章原有的 src/data/ch13/ch13Map.ts 不删：它在迦南给出的换算与本文件逐值相同（scripts/audit-regions.mjs 有断言）。
 */
import { plateUvToWorld } from '../assets/terrainPlates';
import { gridToWorld } from '../core/isoGrid';
import { MIDDLE_EAST_SITES } from './geography/middleEastSites';
import { REAL_REGIONS, type RealRegionId } from './regions';
import { regionUv } from './regions/plate';

export type Pt = readonly [number, number];
export interface Rect { x0: number; y0: number; x1: number; y1: number }

/** 主沙盘站点表里某站点的世界像素。 */
export function siteWorld(id: string): { wx: number; wy: number } {
  const s = (MIDDLE_EAST_SITES as Record<string, { gx: number; gy: number } | undefined>)[id];
  if (!s) throw new Error(`主沙盘站点表里没有站点 ${id}`);
  return gridToWorld(s.gx, s.gy);
}

export function regionOrigin(region: RealRegionId): { wx: number; wy: number } {
  return siteWorld(REAL_REGIONS[region].origin);
}

export function toChapter(region: RealRegionId, wx: number, wy: number): Pt {
  const o = regionOrigin(region), u = REAL_REGIONS[region].unit;
  return [(wx - o.wx) / u, (wy - o.wy) / u];
}
export function toWorld(region: RealRegionId, x: number, y: number): { wx: number; wy: number } {
  const o = regionOrigin(region), u = REAL_REGIONS[region].unit;
  return { wx: o.wx + x * u, wy: o.wy + y * u };
}
/** 主沙盘站点在区域章节坐标里的位置。 */
export function siteChapter(region: RealRegionId, id: string): Pt {
  const w = siteWorld(id);
  return toChapter(region, w.wx, w.wy);
}

/** 区域裁片的范围（章节坐标）；镜头不出这块，免得露出没有地貌的边。 */
export function regionRect(region: RealRegionId): Rect {
  const uv = regionUv(REAL_REGIONS[region].px);
  const a = plateUvToWorld('near_east', uv.u0, uv.v0), b = plateUvToWorld('near_east', uv.u1, uv.v1);
  const p = toChapter(region, a.wx, a.wy), q = toChapter(region, b.wx, b.wy);
  return { x0: p[0], y0: p[1], x1: q[0], y1: q[1] };
}

/** 站点在区域矩形内吗（margin = 离边至少多少章节单位）。 */
export function inRegion(region: RealRegionId, x: number, y: number, margin = 0): boolean {
  const r = regionRect(region);
  return x >= r.x0 + margin && x <= r.x1 - margin && y >= r.y0 + margin && y <= r.y1 - margin;
}
