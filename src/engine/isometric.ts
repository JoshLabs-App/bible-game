import { worldToGrid } from '../core/isoGrid';
export { TILE_W, TILE_H, HALF_W, HALF_H, gridToWorld, worldToGrid } from '../core/isoGrid';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  viewportW: number;
  viewportH: number;
}

/**
 * 世界坐标 -> 当前 Canvas 屏幕像素坐标
 */
export function worldToScreen(
  wx: number,
  wy: number,
  cam: CameraState
): { sx: number; sy: number } {
  return {
    sx: (wx - cam.x) * cam.zoom + cam.viewportW * 0.5,
    sy: (wy - cam.y) * cam.zoom + cam.viewportH * 0.5,
  };
}

/**
 * 屏幕像素坐标 -> 浮点网格坐标与世界坐标
 */
export function screenToGrid(
  sx: number,
  sy: number,
  cam: CameraState
): { gx: number; gy: number; wx: number; wy: number } {
  const wx = (sx - cam.viewportW * 0.5) / cam.zoom + cam.x;
  const wy = (sy - cam.viewportH * 0.5) / cam.zoom + cam.y;
  const { gx, gy } = worldToGrid(wx, wy);
  return { gx, gy, wx, wy };
}

/**
 * 稀疏哈希 + 二叉最小堆 8 方向 A* 寻路：
 * 支持超大公里级地图（如 4400x4400 网格），零大数组内存分配，远距离自动跨步采样毫秒级求解！
 */
export function findGridPath(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  mapSize: number,
  isWalkable: (gx: number, gy: number) => boolean,
  maxExpanded = 3600
): Array<{ x: number; y: number }> {
  const sx = Math.max(0, Math.min(mapSize - 1, Math.floor(startX)));
  const sy = Math.max(0, Math.min(mapSize - 1, Math.floor(startY)));
  let tx = Math.max(0, Math.min(mapSize - 1, Math.floor(goalX)));
  let ty = Math.max(0, Math.min(mapSize - 1, Math.floor(goalY)));

  if (!isWalkable(tx, ty)) {
    const nearest = findNearestWalkable(tx, ty, mapSize, isWalkable, 8);
    if (!nearest) return [];
    tx = nearest.gx;
    ty = nearest.gy;
  }

  if (sx === tx && sy === ty) {
    return [{ x: tx + 0.5, y: ty + 0.5 }];
  }

  const rawDist = Math.hypot(tx - sx, ty - sy);
  // 超远途（> 110 格）采用自适应跨步网格寻路，兼顾地形绕海与极速响应
  const step = rawDist > 110 ? Math.max(2, Math.round(rawDist / 85)) : 1;

  const key = (x: number, y: number) => y * mapSize + x;
  const gScore = new Map<number, number>();
  const fScore = new Map<number, number>();
  const cameFrom = new Map<number, number>();
  const closed = new Set<number>();

  // 简易二叉最小堆
  const heap: number[] = [];
  const getF = (idx: number) => fScore.get(idx) ?? Infinity;
  const pushHeap = (idx: number) => {
    heap.push(idx);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (getF(heap[i]) >= getF(heap[p])) break;
      const tmp = heap[i];
      heap[i] = heap[p];
      heap[p] = tmp;
      i = p;
    }
  };
  const popHeap = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const n = heap.length;
      while (true) {
        let smallest = i;
        const l = i * 2 + 1;
        const r = i * 2 + 2;
        if (l < n && getF(heap[l]) < getF(heap[smallest])) smallest = l;
        if (r < n && getF(heap[r]) < getF(heap[smallest])) smallest = r;
        if (smallest === i) break;
        const tmp = heap[i];
        heap[i] = heap[smallest];
        heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  const startIdx = key(sx, sy);
  const goalIdx = key(tx, ty);
  gScore.set(startIdx, 0);
  fScore.set(startIdx, rawDist);
  pushHeap(startIdx);

  const dirs = [
    [step, 0, step],
    [-step, 0, step],
    [0, step, step],
    [0, -step, step],
    [step, step, step * 1.414],
    [step, -step, step * 1.414],
    [-step, step, step * 1.414],
    [-step, -step, step * 1.414],
  ];

  let expanded = 0;
  let bestFallbackIdx = startIdx;
  let bestFallbackDist = rawDist;

  while (heap.length > 0 && expanded < maxExpanded) {
    const current = popHeap();
    if (closed.has(current)) continue;
    closed.add(current);
    expanded++;

    const cx = current % mapSize;
    const cy = Math.floor(current / mapSize);
    const distToGoal = Math.hypot(tx - cx, ty - cy);
    if (current === goalIdx || (step > 1 && distToGoal <= step * 1.5)) {
      const pts = reconstructSparsePath(cameFrom, current, mapSize);
      if (pts.length === 0 || pts[pts.length - 1].x !== tx + 0.5 || pts[pts.length - 1].y !== ty + 0.5) {
        pts.push({ x: tx + 0.5, y: ty + 0.5 });
      }
      return pts;
    }

    if (distToGoal < bestFallbackDist) {
      bestFallbackDist = distToGoal;
      bestFallbackIdx = current;
    }

    const curG = gScore.get(current) ?? 0;
    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= mapSize || ny >= mapSize) continue;
      const nIdx = key(nx, ny);
      if (closed.has(nIdx)) continue;
      if (!isWalkable(nx, ny)) continue;

      if (step === 1 && dx !== 0 && dy !== 0) {
        if (!isWalkable(cx + dx, cy) || !isWalkable(cx, cy + dy)) continue;
      }

      const tentativeG = curG + cost;
      if (tentativeG < (gScore.get(nIdx) ?? Infinity)) {
        cameFrom.set(nIdx, current);
        gScore.set(nIdx, tentativeG);
        fScore.set(nIdx, tentativeG + Math.hypot(tx - nx, ty - ny) * 1.08);
        pushHeap(nIdx);
      }
    }
  }

  if (bestFallbackIdx !== startIdx) {
    return reconstructSparsePath(cameFrom, bestFallbackIdx, mapSize);
  }
  return [];
}

function reconstructSparsePath(
  cameFrom: Map<number, number>,
  current: number,
  mapSize: number
): Array<{ x: number; y: number }> {
  const path: Array<{ x: number; y: number }> = [];
  let cur: number | undefined = current;
  while (cur !== undefined) {
    const x = (cur % mapSize) + 0.5;
    const y = Math.floor(cur / mapSize) + 0.5;
    path.push({ x, y });
    cur = cameFrom.get(cur);
  }
  path.reverse();
  if (path.length > 1) {
    path.shift();
  }
  return path;
}

export function findNearestWalkable(
  gx: number,
  gy: number,
  mapSize: number,
  isWalkable: (x: number, y: number) => boolean,
  maxRadius = 6
): { gx: number; gy: number } | null {
  if (gx >= 0 && gy >= 0 && gx < mapSize && gy < mapSize && isWalkable(gx, gy)) {
    return { gx, gy };
  }
  for (let r = 1; r <= maxRadius; r++) {
    let best: { gx: number; gy: number; d: number } | null = null;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= mapSize || ny >= mapSize) continue;
        if (isWalkable(nx, ny)) {
          const d = dx * dx + dy * dy;
          if (!best || d < best.d) {
            best = { gx: nx, gy: ny, d };
          }
        }
      }
    }
    if (best) return { gx: best.gx, gy: best.gy };
  }
  return null;
}

/**
 * 寻找多格建筑四周最近的可站立工作格
 */
export function findAdjacentWorkTile(
  bgx: number,
  bgy: number,
  size: number,
  fromX: number,
  fromY: number,
  mapSize: number,
  isWalkable: (x: number, y: number) => boolean
): { gx: number; gy: number } | null {
  let best: { gx: number; gy: number; d: number } | null = null;
  for (let y = bgy - 1; y <= bgy + size; y++) {
    for (let x = bgx - 1; x <= bgx + size; x++) {
      const inside = x >= bgx && x < bgx + size && y >= bgy && y < bgy + size;
      if (inside) continue;
      if (x < 0 || y < 0 || x >= mapSize || y >= mapSize) continue;
      if (!isWalkable(x, y)) continue;
      const d = Math.hypot(x + 0.5 - fromX, y + 0.5 - fromY);
      if (!best || d < best.d) {
        best = { gx: x, gy: y, d };
      }
    }
  }
  return best ? { gx: best.gx, gy: best.gy } : null;
}
