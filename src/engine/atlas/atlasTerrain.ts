/**
 * 圣经真实地理沙盘 · 高程与地表配色数学
 *
 * 纯函数模块：不持有渲染状态，只做高程场求解与配色映射，
 * 便于被渲染器与其它模块复用与单独测试。
 */

import type { Cartridge } from '../../data/geography/atlasChapters';

export interface AtlasViewport {
  minWx: number;
  maxWx: number;
  minWz: number;
  maxWz: number;
  centerWx: number;
  centerWz: number;
  toPx: number;
  step: number;
  halfW: number;
  halfH: number;
  minElev: number;
  maxElev: number;
  liftK: number;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 高程场：高斯 RBF 平滑插值。
 *
 * - 全局反距离加权会把高山影响铺满整图，导致西奈山顶反成洼地；
 * - 「最近地标主导」会在地标周围切出方形台地。
 * 高斯权重 exp(-d²/2σ²) 兼顾：高度处处连续、且山峰影响局限在自身周边。
 */
export function elevationAt(
  c: Cartridge,
  vp: AtlasViewport,
  wx: number,
  wz: number,
  realElev?: (lx: number, lz: number) => number,
): number {
  if (c.landmarks.length === 0) return 0;
  const lms = c.landmarks;
  if (lms.length === 1) {
    const base = lms[0].elevationMeters;
    return realElev ? realElev(wx, wz) : base;
  }

  const span = Math.max(8, Math.max(vp.maxWx - vp.minWx, vp.maxWz - vp.minWz));
  const sigma = span * 0.14;
  const inv2s2 = 1 / (2 * sigma * sigma);

  let wSum = 0;
  let eSum = 0;
  for (const l of lms) {
    const dx = l.wx - wx;
    const dz = l.wz - wz;
    const w = Math.exp(-(dx * dx + dz * dz) * inv2s2);
    if (w < 1e-4) continue;
    wSum += w;
    eSum += w * l.elevationMeters;
  }

  // 找最近地标
  let near = lms[0];
  let nd = Infinity;
  for (const l of lms) {
    const d = Math.hypot(l.wx - wx, l.wz - wz);
    if (d < nd) {
      nd = d;
      near = l;
    }
  }
  if (wSum <= 1e-6) return near.elevationMeters;

  // 真实 DEM 高程优先：地形按真实山脉/河谷/湖岸呈现，而非由标注值反推
  if (realElev) return realElev(wx, wz);

  // 地标锚定：把插值结果平滑地拉向最近地标的真实海拔。
  // 用 smoothstep 过渡而非硬切换，否则锚定区边界会出现锯齿尖刺。
  const anchorR = Math.max(2, span * 0.1);
  const pull = 1 - smoothstep(anchorR * 0.35, anchorR * 1.9, nd);
  const blended = eSum / wSum;
  return blended * (1 - pull * 0.85) + near.elevationMeters * (pull * 0.85);
}

/** 地面抬升高度（像素，正数向上）。基准面取全图最低地标海拔。 */
export function liftAt(c: Cartridge, vp: AtlasViewport, wx: number, wz: number): number {
  const base = Math.max(0, vp.minElev);
  return Math.max(0, elevationAt(c, vp, wx, wz) - base) * vp.liftK;
}

/**
 * 该点是否属于水域。
 *
 * 水域判定 = 「靠近显式水域地标」且「当地海拔不高于该水体水位」。
 * 这样海岛章会呈现四周环海，而河谷（-282m 但非水体）不会被误判成海。
 */
export function isWaterAt(c: Cartridge, vp: AtlasViewport, wx: number, wz: number): boolean {
  const water = c.landmarks.filter((l) => l.isWater);
  if (water.length === 0) return false;
  const radius = Math.max(5, (vp.maxWx - vp.minWx) * 0.42);
  const elev = elevationAt(c, vp, wx, wz);
  for (const l of water) {
    if (Math.hypot(l.wx - wx, l.wz - wz) > radius) continue;
    // 水位 = 该水体地标的海拔；地形高于水位则仍是陆地（如湖心岛、岛上高地）
    if (elev <= l.elevationMeters + 12) return true;
  }
  return false;
}

/**
 * 坡面光照：按高程梯度求出坡向，用西北方向光给地块做明暗调制。
 *
 * 等轴测俯视下若无光照，山体就是平的——同一片颜色看不出高低。
 * 这里以「西北高位 → 东南低位」为光源，向阳坡提亮、背阴坡压暗，
 * 让高差与坡向在画面上读得出来（帝国时代 2 的地形立体感即来自此）。
 *
 * @param gradX 高程沿 wx 方向的梯度（米/世界单位）
 * @param gradZ 高程沿 wz 方向的梯度
 */
export function slopeLight(gradX: number, gradZ: number): number {
  // 光源方向：西北（-wx, -wz）自高处照来
  const lightX = -0.62;
  const lightZ = -0.62;
  const len = Math.hypot(gradX, gradZ);
  if (len < 1e-6) return 0;
  // 坡面法线与光线方向的夹角余弦
  const dot = (gradX * lightX + gradZ * lightZ) / (len * Math.hypot(lightX, lightZ));
  return dot;
}

/** 把亮度系数应用到 rgb() 字符串上。 */
export function applyLight(rgb: string, light: number, strength: number): string {
  const m = rgb.match(/(\d+),(\d+),(\d+)/);
  if (!m) return rgb;
  const k = 1 + light * strength;
  const f = (n: string) => Math.max(0, Math.min(255, Math.round(parseInt(n, 10) * k)));
  return `rgb(${f(m[1])},${f(m[2])},${f(m[3])})`;
}

/**
 * 地表配色。关键：海拔越高必须越亮、越偏岩灰/赭石，
 * 绝不能让高地比低地更绿（早期版本正是这样，导致西奈山看着像洼地）。
 */
export function terrainColor(vp: AtlasViewport, elev: number, showElevation: boolean): string {
  if (showElevation) {
    // 科学分层：低地深绿 → 平原黄绿 → 丘陵赭 → 高山岩灰 → 峰顶雪白
    const span = Math.max(1, vp.maxElev - vp.minElev);
    const t = Math.max(0, Math.min(1, (elev - vp.minElev) / span));
    if (t < 0.2) {
      const k = t / 0.2;
      return `rgb(${Math.round(58 + k * 46)},${Math.round(112 + k * 42)},${Math.round(74 + k * 14)})`;
    }
    if (t < 0.45) {
      const k = (t - 0.2) / 0.25;
      return `rgb(${Math.round(104 + k * 62)},${Math.round(154 - k * 12)},${Math.round(88 - k * 20)})`;
    }
    if (t < 0.72) {
      const k = (t - 0.45) / 0.27;
      return `rgb(${Math.round(166 + k * 34)},${Math.round(142 - k * 34)},${Math.round(68 - k * 6)})`;
    }
    if (t < 0.9) {
      const k = (t - 0.72) / 0.18;
      return `rgb(${Math.round(200 - k * 26)},${Math.round(108 + k * 8)},${Math.round(62 + k * 34)})`;
    }
    const k = (t - 0.9) / 0.1;
    return `rgb(${Math.round(174 + k * 52)},${Math.round(116 + k * 66)},${Math.round(96 + k * 74)})`;
  }

  // 常态配色（按真实海拔带）
  if (elev < 1) return 'rgb(74,116,88)';
  if (elev < 200) return 'rgb(104,140,88)';
  if (elev < 600) return 'rgb(146,152,96)';
  if (elev < 1100) return 'rgb(172,158,104)';
  if (elev < 1600) return 'rgb(168,132,92)';
  if (elev < 2100) return 'rgb(150,122,104)';
  return 'rgb(178,158,142)';
}
