/**
 * 圣经真实地理沙盘 · 章节地理变换与真实地形高程
 *
 * 核心思想：卡带地标用的是「章节局部坐标」(wx/wz)，只在该章内排布；
 * 而真实 DEM 用的是「全境世界坐标」。两者之间用**相似变换**（缩放+旋转+平移，
 * 不剪切）拟合，把整章布局平移到真实地理位置上。
 *
 * 于是：
 * - 章节内各地标的相对关系被保留（雅各在东、以扫在西……）；
 * - 但它们落到了真实经纬度对应的位置上，山脉、河谷、湖岸会出现在正确的地方；
 * - 高程改为直接采样真实 DEM（而非从标注值反推）。
 *
 * 退化策略：
 * - 地标少于 2 个 → 无法拟合旋转，退化为「按标称比例平移」；
 * - DEM 未加载或该点超出 DEM 覆盖（如雅典在 DEM 西界之外）→ 回退到标注海拔插值。
 */

import type { Cartridge } from '../../data/geography/atlasChapters';
import { latLonToWorld, sampleDemWorld } from './levantDem';

/** 章节局部坐标 → 全境世界坐标的相似变换。 */
export interface GeoTransform {
  /** 是否拟合成功（false 表示只能用标称比例近似） */
  fitted: boolean;
  scale: number;
  /** 旋转角（弧度） */
  rotation: number;
  tx: number;
  tz: number;
}

export interface ChapterGeo {
  transform: GeoTransform;
  /** 该章是否有真实地理（创世记 1 章为 false） */
  hasRealGeo: boolean;
  /** DEM 是否覆盖该章全部地标 */
  demCovered: boolean;
}

/** 标称比例：1 世界单位 ≈ 1.7 km（用于无法拟合时的兜底）。 */
const NOMINAL_UNITS_PER_KM = 1 / 1.7;

/**
 * 由「局部坐标 + 真实经纬度」拟合相似变换。
 * 采用 Kabsch 算法的 2D 特例：把两组点各自中心化，求最佳旋转角与缩放。
 */
export function fitChapterTransform(c: Cartridge): GeoTransform {
  const pairs: Array<{ lx: number; lz: number; gx: number; gz: number }> = [];
  for (const l of c.landmarks) {
    if (l.lat === null || l.lon === null) continue;
    const [gx, gz] = latLonToWorld(l.lat, l.lon);
    pairs.push({ lx: l.wx, lz: l.wz, gx, gz });
  }

  if (pairs.length === 0) {
    return { fitted: false, scale: NOMINAL_UNITS_PER_KM, rotation: 0, tx: 0, tz: 0 };
  }
  if (pairs.length === 1) {
    // 单点章节：以该点为锚，按标称比例缩放、不旋转
    const p = pairs[0];
    return {
      fitted: false,
      scale: NOMINAL_UNITS_PER_KM,
      rotation: 0,
      tx: p.gx - p.lx * NOMINAL_UNITS_PER_KM,
      tz: p.gz - p.lz * NOMINAL_UNITS_PER_KM,
    };
  }

  const n = pairs.length;
  let lcx = 0, lcz = 0, gcx = 0, gcz = 0;
  for (const p of pairs) {
    lcx += p.lx; lcz += p.lz; gcx += p.gx; gcz += p.gz;
  }
  lcx /= n; lcz /= n; gcx /= n; gcz /= n;

  // 2D Kabsch：求最优旋转角
  let sxx = 0, sxy = 0;
  for (const p of pairs) {
    const lx = p.lx - lcx, lz = p.lz - lcz;
    const gx = p.gx - gcx, gz = p.gz - gcz;
    sxx += lx * gx + lz * gz;
    sxy += lx * gz - lz * gx;
  }
  const rotation = Math.atan2(sxy, sxx);

  // 最优缩放：使局部点云与真实点云的重心距平方和最小
  let num = 0;
  let den = 0;
  for (const p of pairs) {
    const lx = p.lx - lcx;
    const lz = p.lz - lcz;
    num += lx * lx + lz * lz;
    const gx = p.gx - gcx;
    const gz = p.gz - gcz;
    den += gx * gx + gz * gz;
  }
  const scale = num > 1e-9 ? Math.sqrt(den / num) : NOMINAL_UNITS_PER_KM;

  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return {
    fitted: true,
    scale,
    rotation,
    tx: gcx - (scale * (cos * lcx - sin * lcz)),
    tz: gcz - (scale * (sin * lcx + cos * lcz)),
  };
}

/** 把章节局部坐标变换到全境世界坐标。 */
export function applyTransform(t: GeoTransform, lx: number, lz: number): { gx: number; gz: number } {
  const cos = Math.cos(t.rotation);
  const sin = Math.sin(t.rotation);
  return {
    gx: t.scale * (cos * lx - sin * lz) + t.tx,
    gz: t.scale * (sin * lx + cos * lz) + t.tz,
  };
}

/** 建立某章的地理上下文。 */
export function buildChapterGeo(c: Cartridge): ChapterGeo {
  const transform = fitChapterTransform(c);
  const hasRealGeo = c.landmarks.some((l) => l.lat !== null && l.lon !== null);
  return { transform, hasRealGeo, demCovered: false };
}

/**
 * 重新评估该章是否落在 DEM 覆盖内。
 * 必须在 DEM 加载完成后调用——加载前采样一律判为「超范围」，
 * 否则真实地形会永远不启用。
 */
export function refreshDemCoverage(c: Cartridge, geo: ChapterGeo): ChapterGeo {
  if (!geo.hasRealGeo) return geo;
  let covered = true;
  for (const l of c.landmarks) {
    if (l.lat === null || l.lon === null) continue;
    const [gx, gz] = latLonToWorld(l.lat, l.lon);
    if (!sampleDemWorld(gx, gz).inRange) {
      covered = false;
      break;
    }
  }
  return { ...geo, demCovered: covered };
}

/**
 * 采样某点的真实海拔。
 * @param fallbackElev DEM 不可用时的回退海拔（由标注值插值得到）
 */
export function sampleRealElevation(
  geo: ChapterGeo,
  lx: number,
  lz: number,
  fallbackElev: number,
): number {
  if (!geo.hasRealGeo) return fallbackElev;
  const { gx, gz } = applyTransform(geo.transform, lx, lz);
  const s = sampleDemWorld(gx, gz);
  if (!s.inRange) return fallbackElev;
  return s.elevMeters;
}

