/**
 * 区域取样场（水 / 草 / 岩三个权重）+ 手绘河流折线。
 *
 * 来源：src/engine/terrainSplatRenderer.ts（主沙盘）的 ensureSampleField / sampleFieldBilinear / evalExactBiomeAtUv，
 *       以及文件顶部的折线常量 JORDAN_RIVER_UV、JABBOK_RIVER_UV、PATRIARCH_TRAIL_SEGMENTS_UV、distToUvPath、smoothstep。
 *       逐行复制、公式不改；只把「吃整张 768×768 取样图」改成「吃一块裁片」。
 *       REGION-1a 补了尼罗河干流与东支（折线在 src/data/regions/rivers.ts，原样取自主沙盘 NILE_RIVER_UV 第 67 行、NILE_EAST_ARM_UV 第 74 行；
 *       公式取自 ensureSampleField：dNile 第 231 行、nileW 第 235 行、riverLush 里的尼罗项第 262 行）。尼罗河离迦南裁片最近 0.077 uv，
 *       远大于影响半径（0.022），迦南的输出逐点不变（剧本 ch13-ground-same 证明；多出来的项在迦南恒为 0）。
 *       还没有复制幼发拉底、底格里斯、亚拉腊山岩（REGION-1b 补）：它们离迦南与埃及两块都超过各自的影响半径，权重恒为 0。
 * 复制处（任务 B0-4 要与主沙盘合并，届时让主沙盘改用本文件，删掉这一份）：
 *   主沙盘文件 JORDAN_RIVER_UV ≈ 第 32 行、JABBOK_RIVER_UV ≈ 第 41 行、PATRIARCH_TRAIL_SEGMENTS_UV ≈ 第 81 行、
 *   distToSegSq / distToUvPath / smoothstep ≈ 第 118–162 行、ensureSampleField ≈ 第 214 行、evalExactBiomeAtUv ≈ 第 318 行。
 * 一致性由剧本 ch13-ground-same 检查（同一批世界点，权重最大差 < 0.02）。
 */
import {
  CANAAN_MEADOW_UV, DEAD_SEA_UV, GALILEE_UV, JABBOK_RIVER_UV, JORDAN_RIVER_UV, NEAR_EAST_FIELD_PX, NEAR_EAST_PLATE_PX,
  PATRIARCH_TRAIL_SEGMENTS_UV, type RegionUv, type UvPath,
} from '../../data/regions/canaan';
import { NILE_EAST_ARM_UV, NILE_RIVER_UV } from '../../data/regions/rivers';

function distToSegSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return wx * wx + wy * wy;
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return (px - bx) * (px - bx) + (py - by) * (py - by);
  const t = c1 / c2;
  const qx = ax + t * vx;
  const qy = ay + t * vy;
  return (px - qx) * (px - qx) + (py - qy) * (py - qy);
}

export function distToUvPath(u: number, v: number, pts: UvPath): number {
  let minSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const dSq = distToSegSq(u, v, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function distToAnyTrailUv(u: number, v: number): number {
  let best = Infinity;
  for (const seg of PATRIARCH_TRAIL_SEGMENTS_UV) {
    const d = distToUvPath(u, v, seg);
    if (d < best) best = d;
  }
  return best;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface RegionBiome { w: number; g: number; r: number; trail: number }

/** 裁片取样场：数组只覆盖裁片范围（宽 fw、高 fh），下标按「整张 768 取样图」的格子对齐。 */
export class RegionField {
  readonly fw: number;
  readonly fh: number;
  /** 裁片左上角在整张取样图里的格子坐标。 */
  readonly fx0: number;
  readonly fy0: number;
  private water: Float32Array;
  private grass: Float32Array;
  private rock: Float32Array;

  /** fieldImg：取样专用的无损小图（裁片按 5 倍缩小，1:1 读像素）。 */
  constructor(fieldImg: HTMLImageElement, px: { x: number; y: number; w: number; h: number }) {
    const k = NEAR_EAST_PLATE_PX / NEAR_EAST_FIELD_PX;
    this.fw = px.w / k; this.fh = px.h / k;
    this.fx0 = px.x / k; this.fy0 = px.y / k;
    const { fw, fh } = this;
    const S = NEAR_EAST_FIELD_PX;
    const c = document.createElement('canvas');
    c.width = fw; c.height = fh;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(fieldImg, 0, 0);
    const rgba = g.getImageData(0, 0, fw, fh).data;
    this.water = new Float32Array(fw * fh);
    this.grass = new Float32Array(fw * fh);
    this.rock = new Float32Array(fw * fh);

    for (let y = 0; y < fh; y++) {
      const v = (this.fy0 + y + 0.5) / S;
      for (let x = 0; x < fw; x++) {
        const u = (this.fx0 + x + 0.5) / S;
        const idx = y * fw + x;
        const p = idx * 4;
        const r = rgba[p];
        const gr = rgba[p + 1];
        const b = rgba[p + 2];

        const blueOcean = smoothstep(4, 32, b - r * 0.92) * smoothstep(-12, 20, b - gr * 0.94);
        const dGalilee = Math.hypot((u - GALILEE_UV.u) / GALILEE_UV.ru, (v - GALILEE_UV.v) / GALILEE_UV.rv);
        const galileeW = 1 - smoothstep(0.70, 1.05, dGalilee);
        const dDeadSea = Math.hypot((u - DEAD_SEA_UV.u) / DEAD_SEA_UV.ru, (v - DEAD_SEA_UV.v) / DEAD_SEA_UV.rv);
        const deadSeaW = 1 - smoothstep(0.75, 1.04, dDeadSea);
        const bend = Math.sin(u * 240 + v * 260) * 0.00045;
        const dJordan = distToUvPath(u + bend, v, JORDAN_RIVER_UV);
        const jordanW = 1 - smoothstep(0.0008, 0.0018, dJordan);
        const dJabbok = distToUvPath(u, v + bend * 0.8, JABBOK_RIVER_UV);
        const nearJabbokFord = Math.hypot(u - 0.338, v - 0.496) < 0.003 ? 0.74 : 0.92;
        const jabbokW = (1 - smoothstep(0.0006, 0.0015, dJabbok)) * nearJabbokFord;
        const dNile = Math.min(
          distToUvPath(u + bend * 0.7, v, NILE_RIVER_UV),
          distToUvPath(u, v + bend * 0.6, NILE_EAST_ARM_UV),
        );
        const nileW = 1 - smoothstep(0.0015, 0.0032, dNile);
        this.water[idx] = Math.min(1, Math.max(blueOcean, galileeW, deadSeaW, jordanW, jabbokW, nileW));

        const greenPlate = smoothstep(-5, 24, gr - r * 0.92) * smoothstep(8, 36, gr - b);
        const canaanMeadow = 1 - smoothstep(0.011, 0.028, distToUvPath(u, v, CANAAN_MEADOW_UV));
        const succothMeadow = 1 - smoothstep(0.005, 0.015, Math.hypot(u - 0.328, v - 0.495));
        const riverLush = Math.max(
          (1 - smoothstep(0.0018, 0.009, dJordan)) * 0.82,
          (1 - smoothstep(0.0014, 0.007, dJabbok)) * 0.72,
          (1 - smoothstep(0.0035, 0.022, dNile)) * 0.88,
        );
        const aridMask =
          smoothstep(0.025, 0.065, Math.hypot(u - 0.262, v - 0.715)) *
          smoothstep(0.008, 0.022, Math.hypot(u - 0.327, v - 0.578));
        this.grass[idx] = Math.min(1, Math.max(greenPlate, canaanMeadow * 0.82, succothMeadow * 0.86, riverLush) * aridMask);

        const lum = r * 0.299 + gr * 0.587 + b * 0.114;
        const darkRelief = (1 - smoothstep(95, 162, lum)) * (1 - this.water[idx]) * (1 - this.grass[idx] * 0.65);
        const sinaiGranite = 1 - smoothstep(0.028, 0.075, Math.hypot(u - 0.262, v - 0.715));
        const seirSandstone = 1 - smoothstep(0.016, 0.048, Math.hypot(u - 0.332, v - 0.625));
        this.rock[idx] = Math.min(1, Math.max(darkRelief * 0.85, sinaiGranite * 0.88, seirSandstone * 0.84));
      }
    }
  }

  private bilinear(arr: Float32Array, u: number, v: number): number {
    const S = NEAR_EAST_FIELD_PX;
    const fx = Math.max(0, Math.min(this.fw - 1.001, u * (S - 1) - this.fx0));
    const fy = Math.max(0, Math.min(this.fh - 1.001, v * (S - 1) - this.fy0));
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const i00 = y0 * this.fw + x0;
    return (
      (arr[i00] * (1 - tx) + arr[i00 + 1] * tx) * (1 - ty) +
      (arr[i00 + this.fw] * (1 - tx) + arr[i00 + this.fw + 1] * tx) * ty
    );
  }

  /** 与主沙盘 evalExactBiomeAtUv 同一公式（近景在精确世界坐标上求值，河岸清晰）。 */
  evalExactBiomeAtUv(u: number, v: number): RegionBiome {
    if (u < 0 || u > 1 || v < 0 || v > 1) return { w: 1, g: 0, r: 0, trail: 0 };
    const baseW = this.bilinear(this.water, u, v);
    const baseG = this.bilinear(this.grass, u, v);
    const baseR = this.bilinear(this.rock, u, v);
    const bend = Math.sin(u * 620 + v * 680) * 0.00018;
    const dJordan = distToUvPath(u + bend, v, JORDAN_RIVER_UV);
    const jordanExact = 1 - smoothstep(0.00022, 0.00052, dJordan);
    const dJabbok = distToUvPath(u, v + bend, JABBOK_RIVER_UV);
    const jabbokExact = (1 - smoothstep(0.00016, 0.00042, dJabbok)) * 0.88;
    const dTrail = distToAnyTrailUv(u, v);
    const trail = 1 - smoothstep(0.00018, 0.00048, dTrail);
    return { w: Math.max(baseW * 0.92, jordanExact, jabbokExact), g: baseG, r: baseR, trail };
  }
}

export function regionContains(r: RegionUv, u: number, v: number): boolean {
  return u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1;
}
