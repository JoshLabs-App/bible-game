// 等轴测网格常量与网格⇄世界坐标换算（纯数学，底层共用）
export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = TILE_W / 2; // 32
export const HALF_H = TILE_H / 2; // 16

/**
 * 地图网格坐标 (gx, gy) -> 等轴测世界像素坐标 (wx, wy)
 */
export function gridToWorld(gx: number, gy: number): { wx: number; wy: number } {
  return {
    wx: (gx - gy) * HALF_W,
    wy: (gx + gy) * HALF_H,
  };
}

/**
 * 等轴测世界像素坐标 (wx, wy) -> 浮点网格坐标 (gx, gy)
 */
export function worldToGrid(wx: number, wy: number): { gx: number; gy: number } {
  const gx = (wx / HALF_W + wy / HALF_H) * 0.5;
  const gy = (wy / HALF_H - wx / HALF_W) * 0.5;
  return { gx, gy };
}
