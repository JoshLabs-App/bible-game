/**
 * 圣经真实地理沙盘 · 真实高程场（DEM）加载与采样
 *
 * 数据来源：「看到3D圣经世界」项目的真实地形高程图（DEM）——
 *   /dem/ch33_levant_dem.png        创 33 章核心区 30m 精度（512×320）
 *   /dem/genesis_continent_dem.png  创世记全境（1440×1012，覆盖 25°E..53.5°E）
 *
 * 编码：PNG 的 R+G 通道为 16bit 大端归一化高程，B 通道为古河海/水体权重。
 *
 * 双层融合（沿用源项目做法）：核心区 100% 精度，边缘平滑过渡至全境大陆，
 * 保证创 33 章的雅博河/约旦河东平原零精度损失，同时全境章节也有真实地形。
 *
 * 与源项目一致：坐标系为「创世记全境世界坐标」，经纬度与该坐标严格线性同标尺。
 */

export interface DemBounds {
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
  minElevM: number;
  maxElevM: number;
  worldWidth: number;
  worldDepth: number;
}

/** 创 33 章核心高精区：35.20°E..35.82°E, 31.98°N..32.32°N */
export const CORE_BOUNDS: DemBounds = {
  lonMin: 35.2,
  lonMax: 35.82,
  latMin: 31.98,
  latMax: 32.32,
  minElevM: -375.6,
  maxElevM: 1230.96,
  worldWidth: 84,
  worldDepth: 52,
};

/** 创世记全境大陆：25.0°E..53.5°E, 24.5°N..42.5°N */
export const CONTINENT_BOUNDS = {
  wxMin: -1423.94,
  wxMax: 2437.35,
  wzMin: -1582.94,
  wzMax: 1170.0,
  worldWidth: 3861.29,
  worldDepth: 2752.94,
  lonMin: 25.0,
  lonMax: 53.5,
  latMin: 24.5,
  latMax: 42.5,
  minElevM: -430.0,
  maxElevM: 5150.0,
} as const;

/** 经纬度 → 全境世界坐标（与源项目 latLonToWorld 同标尺）。 */
export function latLonToWorld(lat: number, lon: number): [number, number] {
  const gx = (lon - CONTINENT_BOUNDS.lonMin) / (CONTINENT_BOUNDS.lonMax - CONTINENT_BOUNDS.lonMin)
    * CONTINENT_BOUNDS.worldWidth + CONTINENT_BOUNDS.wxMin;
  const gz = (CONTINENT_BOUNDS.latMax - lat) / (CONTINENT_BOUNDS.latMax - CONTINENT_BOUNDS.latMin)
    * CONTINENT_BOUNDS.worldDepth + CONTINENT_BOUNDS.wzMin;
  return [gx, gz];
}

export interface DemField {
  width: number;
  height: number;
  elevMeters: Float32Array;
  waterMask: Float32Array;
}

let coreField: DemField | null = null;
let continentField: DemField | null = null;
let loadPromise: Promise<void> | null = null;

async function decodeDemImage(url: string, minEl: number, maxEl: number): Promise<DemField> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`DEM 加载失败: ${url}`));
    img.src = url;
  });

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error(`DEM 尺寸异常: ${url}`);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('无法创建 DEM 解码画布');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);

  const elevMeters = new Float32Array(w * h);
  const waterMask = new Float32Array(w * h);
  const span = maxEl - minEl;
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const norm16 = ((r << 8) | g) / 65535;
    elevMeters[i] = minEl + norm16 * span;
    waterMask[i] = b / 255;
  }
  return { width: w, height: h, elevMeters, waterMask };
}

/**
 * 异步加载双层 DEM。加载失败不抛到调用方——高程源退化为插值估算，
 * 沙盘仍可正常显示（只是地形为估算值而非真实地形）。
 */
export function loadDem(): Promise<void> {
  if (loadPromise) return loadPromise;
  loadPromise = Promise.all([
    decodeDemImage('/dem/ch33_levant_dem.png', CORE_BOUNDS.minElevM, CORE_BOUNDS.maxElevM),
    decodeDemImage('/dem/genesis_continent_dem.png', CONTINENT_BOUNDS.minElevM, CONTINENT_BOUNDS.maxElevM),
  ])
    .then(([core, cont]) => {
      coreField = core;
      continentField = cont;
    })
    .catch(() => {
      coreField = null;
      continentField = null;
    });
  return loadPromise;
}

export function isDemReady(): boolean {
  return continentField !== null;
}

/** 取出已解码的全境 DEM 场（供 3D 面板复用同一份高程数据）。 */
export function getContinentDem(): DemField | null {
  return continentField;
}

function sampleBilinear(arr: Float32Array, w: number, h: number, u: number, v: number): number {
  const px = Math.max(0, Math.min(w - 1.001, u * (w - 1)));
  const py = Math.max(0, Math.min(h - 1.001, v * (h - 1)));
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const i00 = iy * w + ix;
  const v00 = arr[i00];
  const v10 = arr[i00 + 1];
  const v01 = arr[i00 + w];
  const v11 = arr[i00 + w + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export interface DemSample {
  elevMeters: number;
  waterWeight: number;
  /** 是否落在 DEM 有效覆盖范围内（超出则为 false，调用方应回退） */
  inRange: boolean;
}

/**
 * 给定全境世界坐标 (gx, gz)，采样真实海拔与古河海权重。
 * 核心高精区与全境大陆按平滑权重融合（与源项目 sampleDemWorld 同策略）。
 */
export function sampleDemWorld(gx: number, gz: number): DemSample {
  if (!continentField) return { elevMeters: 0, waterWeight: 0, inRange: false };
  const cont = continentField;

  // 全境覆盖检查
  const cu = (gx - CONTINENT_BOUNDS.wxMin) / CONTINENT_BOUNDS.worldWidth;
  const cv = (gz - CONTINENT_BOUNDS.wzMin) / CONTINENT_BOUNDS.worldDepth;
  if (cu < 0 || cu > 1 || cv < 0 || cv > 1) {
    return { elevMeters: 0, waterWeight: 0, inRange: false };
  }
  let elev = sampleBilinear(cont.elevMeters, cont.width, cont.height, cu, cv);
  let water = sampleBilinear(cont.waterMask, cont.width, cont.height, cu, cv);

  // 核心高精区融合权重：|gx|<=35 且 |gz|<=21 时 100% 核心精度
  if (coreField) {
    const coreFadeX = 1 - smoothstep(35.0, 41.5, Math.abs(gx));
    const coreFadeZ = 1 - smoothstep(20.5, 25.5, Math.abs(gz));
    const coreWeight = coreFadeX * coreFadeZ;
    if (coreWeight > 0.001) {
      const u = gx / CORE_BOUNDS.worldWidth + 0.5;
      const v = gz / CORE_BOUNDS.worldDepth + 0.5;
      const coreElev = sampleBilinear(coreField.elevMeters, coreField.width, coreField.height, u, v);
      const coreWater = sampleBilinear(coreField.waterMask, coreField.width, coreField.height, u, v);
      elev = elev * (1 - coreWeight) + coreElev * coreWeight;
      water = water * (1 - coreWeight) + coreWater * coreWeight;
    }
  }

  // 外海海底平顺钳制，避免深海海沟把沿岸拉成锯齿断崖
  return { elevMeters: Math.max(-180, elev), waterWeight: water, inRange: true };
}


