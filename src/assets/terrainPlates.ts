import { offlineAssetUrl } from './offlineAssetUrl';

import { gridToWorld, worldToGrid } from '../engine/isometric';
import { preloadAllHdSprites } from './hdSprites';

export type TerrainPlateId = 'sinai' | 'abyss' | 'creation' | 'eden' | 'near_east';

export type SeamlessTileId =
  | 'tex_grass_canaan'
  | 'tex_sand_desert'
  | 'tex_rock_highland'
  | 'tex_water_sea';

export interface TerrainPlateSpec {
  id: TerrainPlateId;
  url: string;
  anchorGx: number;
  anchorGy: number;
  widthW: number;
  heightW: number;
  ambientColor: string;
}

/**
 * 真实地球公里数比例常数：
 * near_east 覆盖古近东 2,160 km × 2,000 km（东经 28.2°–51.2°，北纬 23.2°–41.2°）
 * 设定 1 真实公里 = 30 世界像素 -> 64,800 × 60,000 世界像素！
 * 使两座相邻圣经城邑之间（如示剑->伯特利 38km = 1140px、希伯仑->所多玛 68km = 2040px）拥有真实的山川旷野距离，绝不再像隔壁邻居！
 */
export const PX_PER_KM = 30;
export const EARTH_RADIUS_KM = 6371;
export const EARTH_RADIUS_WORLD_PX = EARTH_RADIUS_KM * PX_PER_KM; // 191,130 world px

export const NEAR_EAST_GEO = {
  lonMin: 28.2,
  lonMax: 51.2,
  latMax: 41.2,
  latMin: 23.2,
  centerLon: 39.7,
  centerLat: 32.2,
} as const;

export const TERRAIN_PLATES: Record<TerrainPlateId, TerrainPlateSpec> = {
  sinai: {
    id: 'sinai',
    url: '/terrains/sinai_3d.webp',
    anchorGx: 260.0,
    anchorGy: 340.0,
    widthW: 2200,
    heightW: 2200,
    ambientColor: '#16110d',
  },
  abyss: {
    id: 'abyss',
    url: '/terrains/abyss_3d.webp',
    anchorGx: 340.0,
    anchorGy: 160.0,
    widthW: 2200,
    heightW: 2200,
    ambientColor: '#010308',
  },
  creation: {
    id: 'creation',
    url: '/terrains/creation_3d.webp',
    anchorGx: 340.0,
    anchorGy: 160.0,
    widthW: 2200,
    heightW: 2200,
    ambientColor: '#0a3356',
  },
  eden: {
    id: 'eden',
    url: '/terrains/eden_3d.webp',
    anchorGx: 360.0,
    anchorGy: 150.0,
    widthW: 2400,
    heightW: 2400,
    ambientColor: '#182c1b',
  },
  near_east: {
    id: 'near_east',
    url: '/terrains/near_east_3d.webp',
    anchorGx: 2200.0,
    anchorGy: 2200.0,
    widthW: 64800,
    heightW: 60000,
    ambientColor: '#0b2239',
  },
};

const SEAMLESS_TILE_URLS: Record<SeamlessTileId, string> = {
  tex_grass_canaan: '/terrains/tiles/tex_grass_canaan.webp',
  tex_sand_desert: '/terrains/tiles/tex_sand_desert.webp',
  tex_rock_highland: '/terrains/tiles/tex_rock_highland.webp',
  tex_water_sea: '/terrains/tiles/tex_water_sea.webp',
};

const loadedImages: Partial<Record<TerrainPlateId, HTMLImageElement>> = {};
const loadingStarted = new Set<TerrainPlateId>();

const loadedTiles: Partial<Record<SeamlessTileId, HTMLImageElement>> = {};
const tileLoadingStarted = new Set<SeamlessTileId>();

export function preloadAllTerrainPlates(): void {
  preloadAllHdSprites();
  if (typeof Image === 'undefined') return;
  for (const spec of Object.values(TERRAIN_PLATES)) {
    if (loadingStarted.has(spec.id)) continue;
    loadingStarted.add(spec.id);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedImages[spec.id] = img;
    };
    img.src = offlineAssetUrl(spec.url);
  }
  for (const [tid, url] of Object.entries(SEAMLESS_TILE_URLS) as Array<[SeamlessTileId, string]>) {
    if (tileLoadingStarted.has(tid)) continue;
    tileLoadingStarted.add(tid);
    const tImg = new Image();
    tImg.decoding = 'async';
    tImg.onload = () => {
      loadedTiles[tid] = tImg;
    };
    tImg.src = offlineAssetUrl(url);
  }
}

export function getSeamlessTerrainTile(id: SeamlessTileId): HTMLImageElement | null {
  if (!tileLoadingStarted.has(id)) {
    preloadAllTerrainPlates();
  }
  const img = loadedTiles[id];
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export function getTerrainPlateImage(id: TerrainPlateId): HTMLImageElement | null {
  if (!loadingStarted.has(id)) {
    preloadAllTerrainPlates();
  }
  const img = loadedImages[id];
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export function plateUvToWorld(
  plateId: TerrainPlateId,
  u: number,
  v: number
): { wx: number; wy: number } {
  const spec = TERRAIN_PLATES[plateId];
  const center = gridToWorld(spec.anchorGx, spec.anchorGy);
  return {
    wx: center.wx + (u - 0.5) * spec.widthW,
    wy: center.wy + (v - 0.5) * spec.heightW,
  };
}

export function plateUvToGrid(
  plateId: TerrainPlateId,
  u: number,
  v: number
): { gx: number; gy: number } {
  const { wx, wy } = plateUvToWorld(plateId, u, v);
  const g = worldToGrid(wx, wy);
  return {
    gx: Math.round(g.gx * 100) / 100,
    gy: Math.round(g.gy * 100) / 100,
  };
}

export function worldToPlateUv(
  plateId: TerrainPlateId,
  wx: number,
  wy: number
): { u: number; v: number } {
  const spec = TERRAIN_PLATES[plateId];
  const center = gridToWorld(spec.anchorGx, spec.anchorGy);
  return {
    u: (wx - center.wx) / spec.widthW + 0.5,
    v: (wy - center.wy) / spec.heightW + 0.5,
  };
}

/**
 * 何烈山（西奈山，出 3:1–5）45° 3D 沙盘精确校准地标
 * 对齐 sinai_3d.webp 中的干涸砾石牧谷（Wadi）、自然花岗岩山坡小径与高处断崖岩台上的荆棘丛（seneh）
 */
export const SINAI_3D_LANDMARKS = {
  oasisMosesStart: plateUvToGrid('sinai', 0.25, 0.80),
  sheepStarts: [
    plateUvToGrid('sinai', 0.19, 0.75),
    plateUvToGrid('sinai', 0.31, 0.84),
    plateUvToGrid('sinai', 0.36, 0.81),
  ],
  sheepFootTargets: [
    plateUvToGrid('sinai', 0.35, 0.77),
    plateUvToGrid('sinai', 0.42, 0.81),
    plateUvToGrid('sinai', 0.48, 0.83),
  ],
  footTask: plateUvToGrid('sinai', 0.56, 0.65),
  stairWaypoints: [
    plateUvToGrid('sinai', 0.59, 0.58),
    plateUvToGrid('sinai', 0.55, 0.46),
    plateUvToGrid('sinai', 0.49, 0.35),
    plateUvToGrid('sinai', 0.46, 0.25),
    plateUvToGrid('sinai', 0.56, 0.16),
    plateUvToGrid('sinai', 0.67, 0.17),
  ],
  summitMosesStand: plateUvToGrid('sinai', 0.67, 0.17),
  summitBushCenter: plateUvToGrid('sinai', 0.76, 0.21),
  cameraFocusStart: plateUvToGrid('sinai', 0.50, 0.52),
  cameraFocusSummit: plateUvToGrid('sinai', 0.68, 0.22),
  sideStele: plateUvToGrid('sinai', 0.22, 0.66),
} as const;
