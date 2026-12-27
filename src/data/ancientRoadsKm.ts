import {
  NEAR_EAST_GEO,
  plateUvToGrid,
  PX_PER_KM,
  worldToPlateUv,
} from '../assets/terrainPlates';
import { gridToWorld, worldToGrid } from '../core/isoGrid';

export interface RouteWaypointKm {
  x: number;
  y: number;
  wx: number;
  wy: number;
  cumKm: number;
}

export interface HistoricalCaravanRoute {
  waypoints: RouteWaypointKm[];
  totalKm: number;
  estimatedDays: number;
}

/** 将近东沙盘 UV (0..1) 换算为真实地球经纬度 (lon°E, lat°N) */
export function nearEastUvToLonLat(u: number, v: number): { lon: number; lat: number } {
  return {
    lon: NEAR_EAST_GEO.lonMin + u * (NEAR_EAST_GEO.lonMax - NEAR_EAST_GEO.lonMin),
    lat: NEAR_EAST_GEO.latMax - v * (NEAR_EAST_GEO.latMax - NEAR_EAST_GEO.latMin),
  };
}

/** 将真实地球经纬度 (lon°E, lat°N) 换算为近东沙盘 UV */
export function lonLatToNearEastUv(lon: number, lat: number): { u: number; v: number } {
  return {
    u: (lon - NEAR_EAST_GEO.lonMin) / (NEAR_EAST_GEO.lonMax - NEAR_EAST_GEO.lonMin),
    v: (NEAR_EAST_GEO.latMax - lat) / (NEAR_EAST_GEO.latMax - NEAR_EAST_GEO.latMin),
  };
}

/** 计算两个网格坐标之间的真实地理公里数（1 km = 30 world px） */
export function computeGridDistanceKm(gx1: number, gy1: number, gx2: number, gy2: number): number {
  const a = gridToWorld(gx1, gy1);
  const b = gridToWorld(gx2, gy2);
  return Math.hypot(b.wx - a.wx, b.wy - a.wy) / PX_PER_KM;
}

/**
 * 古代近东真实商道与牧道拓扑图（按新月沃地河谷、绿洲、隘口与古渡口布设，拒绝穿海越崖直线！）
 * 节点采用 near_east 真实卫星校准 UV
 */
interface RoadNodeDef {
  id: string;
  u: number;
  v: number;
  neighbors: string[];
}

const ANCIENT_ROAD_NODES: Record<string, RoadNodeDef> = {
  ararat: { id: 'ararat', u: 0.648, v: 0.088, neighbors: ['eden', 'nineveh'] },
  eden: { id: 'eden', u: 0.585, v: 0.168, neighbors: ['ararat', 'haran', 'nineveh'] },
  nineveh: { id: 'nineveh', u: 0.618, v: 0.275, neighbors: ['ararat', 'eden', 'haran_e', 'babel'] },
  haran_e: { id: 'haran_e', u: 0.525, v: 0.245, neighbors: ['nineveh', 'haran', 'mari'] },
  haran: { id: 'haran', u: 0.455, v: 0.222, neighbors: ['eden', 'haran_e', 'carchemish', 'mari'] },
  mari: { id: 'mari', u: 0.562, v: 0.348, neighbors: ['haran', 'haran_e', 'babel', 'tadmor'] },
  babel: { id: 'babel', u: 0.695, v: 0.445, neighbors: ['mari', 'nineveh', 'erech'] },
  erech: { id: 'erech', u: 0.758, v: 0.502, neighbors: ['babel', 'ur'] },
  ur: { id: 'ur', u: 0.818, v: 0.555, neighbors: ['erech'] },
  carchemish: { id: 'carchemish', u: 0.398, v: 0.278, neighbors: ['haran', 'hamath'] },
  hamath: { id: 'hamath', u: 0.365, v: 0.348, neighbors: ['carchemish', 'damascus', 'tadmor'] },
  tadmor: { id: 'tadmor', u: 0.442, v: 0.365, neighbors: ['mari', 'hamath', 'damascus'] },
  damascus: { id: 'damascus', u: 0.352, v: 0.415, neighbors: ['hamath', 'tadmor', 'dan', 'gilead'] },
  dan: { id: 'dan', u: 0.326, v: 0.432, neighbors: ['damascus', 'dothan', 'gilead'] },
  gilead: { id: 'gilead', u: 0.342, v: 0.474, neighbors: ['damascus', 'dan', 'jabbok', 'succoth'] },
  jabbok: { id: 'jabbok', u: 0.338, v: 0.496, neighbors: ['gilead', 'succoth', 'moab_ridge'] },
  succoth: { id: 'succoth', u: 0.326, v: 0.495, neighbors: ['gilead', 'jabbok', 'jordan_ford'] },
  jordan_ford: { id: 'jordan_ford', u: 0.319, v: 0.495, neighbors: ['succoth', 'shechem'] },
  dothan: { id: 'dothan', u: 0.304, v: 0.474, neighbors: ['dan', 'shechem', 'coastal_via'] },
  shechem: { id: 'shechem', u: 0.307, v: 0.495, neighbors: ['dothan', 'jordan_ford', 'bethel'] },
  bethel: { id: 'bethel', u: 0.306, v: 0.518, neighbors: ['shechem', 'moriah', 'jericho_plain'] },
  jericho_plain: { id: 'jericho_plain', u: 0.319, v: 0.530, neighbors: ['bethel', 'moriah', 'sodom', 'succoth'] },
  moriah: { id: 'moriah', u: 0.306, v: 0.536, neighbors: ['bethel', 'hebron', 'jericho_plain', 'gerar'] },
  hebron: { id: 'hebron', u: 0.301, v: 0.556, neighbors: ['moriah', 'beersheba', 'gerar', 'sodom_pass'] },
  sodom_pass: { id: 'sodom_pass', u: 0.314, v: 0.575, neighbors: ['hebron', 'beersheba', 'sodom'] },
  sodom: { id: 'sodom', u: 0.327, v: 0.578, neighbors: ['jericho_plain', 'sodom_pass', 'moab_ridge', 'seir'] },
  moab_ridge: { id: 'moab_ridge', u: 0.338, v: 0.548, neighbors: ['jabbok', 'sodom', 'seir'] },
  seir: { id: 'seir', u: 0.332, v: 0.625, neighbors: ['sodom', 'moab_ridge', 'aqaba_head'] },
  coastal_via: { id: 'coastal_via', u: 0.284, v: 0.518, neighbors: ['dothan', 'gerar'] },
  gerar: { id: 'gerar', u: 0.268, v: 0.560, neighbors: ['coastal_via', 'moriah', 'hebron', 'beersheba', 'sinai'] },
  beersheba: { id: 'beersheba', u: 0.286, v: 0.578, neighbors: ['hebron', 'gerar', 'sodom_pass', 'sinai', 'aqaba_head'] },
  sinai: { id: 'sinai', u: 0.218, v: 0.618, neighbors: ['gerar', 'beersheba', 'goshen', 'horeb'] },
  aqaba_head: { id: 'aqaba_head', u: 0.298, v: 0.648, neighbors: ['beersheba', 'seir', 'horeb'] },
  horeb: { id: 'horeb', u: 0.262, v: 0.715, neighbors: ['sinai', 'aqaba_head', 'suez_east'] },
  suez_east: { id: 'suez_east', u: 0.195, v: 0.652, neighbors: ['horeb', 'goshen', 'memphis'] },
  goshen: { id: 'goshen', u: 0.146, v: 0.595, neighbors: ['sinai', 'suez_east', 'memphis'] },
  memphis: { id: 'memphis', u: 0.118, v: 0.652, neighbors: ['goshen', 'suez_east'] },
};

function findShortestRoadNodeChain(startId: string, goalId: string): RoadNodeDef[] {
  if (startId === goalId) return [ANCIENT_ROAD_NODES[startId]];
  const gScore = new Map<string, number>();
  const prev = new Map<string, string>();
  const visited = new Set<string>();
  const open = [startId];
  gScore.set(startId, 0);

  while (open.length > 0) {
    open.sort((a, b) => (gScore.get(a) ?? Infinity) - (gScore.get(b) ?? Infinity));
    const curId = open.shift()!;
    if (curId === goalId) break;
    if (visited.has(curId)) continue;
    visited.add(curId);
    const cur = ANCIENT_ROAD_NODES[curId];
    if (!cur) continue;
    const curG = gScore.get(curId) ?? 0;
    for (const nbId of cur.neighbors) {
      const nb = ANCIENT_ROAD_NODES[nbId];
      if (!nb || visited.has(nbId)) continue;
      const d = Math.hypot((nb.u - cur.u) * 2160, (nb.v - cur.v) * 2000);
      const nextG = curG + d;
      if (nextG < (gScore.get(nbId) ?? Infinity)) {
        gScore.set(nbId, nextG);
        prev.set(nbId, curId);
        if (!open.includes(nbId)) open.push(nbId);
      }
    }
  }

  const out: RoadNodeDef[] = [];
  let trace: string | undefined = goalId;
  while (trace) {
    const nd = ANCIENT_ROAD_NODES[trace];
    if (nd) out.push(nd);
    if (trace === startId) break;
    trace = prev.get(trace);
  }
  return out.reverse();
}

function findNearestRoadNodeId(u: number, v: number): { id: string; distKm: number } {
  let bestId = 'shechem';
  let bestKm = Infinity;
  for (const nd of Object.values(ANCIENT_ROAD_NODES)) {
    const km = Math.hypot((nd.u - u) * 2160, (nd.v - v) * 2000);
    if (km < bestKm) {
      bestKm = km;
      bestId = nd.id;
    }
  }
  return { id: bestId, distKm: bestKm };
}

/**
 * 按真实古近东商道与公里数生成带自然河谷弯曲的行军路线：
 * - 近距离（< 18 km）：直接生成带微弯牧道的自然路径
 * - 中远距离（18 km – 1,800 km）：自动接入新月沃地/王道/族长大道/书珥之路拓扑网络，绝不穿沙漠绝地或横跨深海！
 */
export function buildHistoricalCaravanRoute(
  startGx: number,
  startGy: number,
  goalGx: number,
  goalGy: number
): HistoricalCaravanRoute {
  const sW = gridToWorld(startGx, startGy);
  const gW = gridToWorld(goalGx, goalGy);
  const directKm = Math.hypot(gW.wx - sW.wx, gW.wy - sW.wy) / PX_PER_KM;

  const rawWorldPts: Array<{ wx: number; wy: number }> = [{ wx: sW.wx, wy: sW.wy }];

  if (directKm >= 22) {
    const sUv = worldToPlateUv('near_east', sW.wx, sW.wy);
    const gUv = worldToPlateUv('near_east', gW.wx, gW.wy);
    const sNear = findNearestRoadNodeId(sUv.u, sUv.v);
    const gNear = findNearestRoadNodeId(gUv.u, gUv.v);
    if (sNear.distKm < 160 && gNear.distKm < 160 && sNear.id !== gNear.id) {
      const chain = findShortestRoadNodeChain(sNear.id, gNear.id);
      for (const nd of chain) {
        const gPos = plateUvToGrid('near_east', nd.u, nd.v);
        const wPos = gridToWorld(gPos.gx + 0.5, gPos.gy + 0.5);
        const dStart = Math.hypot(wPos.wx - sW.wx, wPos.wy - sW.wy) / PX_PER_KM;
        const dGoal = Math.hypot(wPos.wx - gW.wx, wPos.wy - gW.wy) / PX_PER_KM;
        if (dStart > 4 && dGoal > 4) {
          rawWorldPts.push(wPos);
        }
      }
    }
  }

  rawWorldPts.push({ wx: gW.wx, wy: gW.wy });

  // 在每一段驿道之间加入自然山谷蜿蜒插值点（每 ~12 km 一个路点），使行军轨迹贴合山谷河流而非生硬折线！
  const dense: RouteWaypointKm[] = [];
  let cumKm = 0;

  for (let i = 0; i < rawWorldPts.length - 1; i++) {
    const a = rawWorldPts[i];
    const b = rawWorldPts[i + 1];
    const segPx = Math.hypot(b.wx - a.wx, b.wy - a.wy);
    const segKm = segPx / PX_PER_KM;
    const subSteps = Math.max(1, Math.min(28, Math.ceil(segKm / 10)));
    const nx = segPx > 1 ? -(b.wy - a.wy) / segPx : 0;
    const ny = segPx > 1 ? (b.wx - a.wx) / segPx : 0;

    for (let s = i === 0 ? 0 : 1; s <= subSteps; s++) {
      const t = s / subSteps;
      // 两端归零的正弦山谷微弯
      const swayAmp = Math.min(48, segPx * 0.055) * Math.sin(Math.PI * t);
      const wave = Math.sin(t * Math.PI * 2 + (a.wx + a.wy) * 0.001) * swayAmp;
      const wx = a.wx + (b.wx - a.wx) * t + nx * wave;
      const wy = a.wy + (b.wy - a.wy) * t + ny * wave;
      const prev = dense.length > 0 ? dense[dense.length - 1] : null;
      if (prev) {
        cumKm += Math.hypot(wx - prev.wx, wy - prev.wy) / PX_PER_KM;
      }
      const g = worldToGrid(wx, wy);
      dense.push({ x: g.gx, y: g.gy, wx, wy, cumKm });
    }
  }

  const totalKm = Math.max(0.2, Math.round(cumKm * 10) / 10);
  // 古代近东带牛羊家眷商队日均脚程约 26 公里
  const estimatedDays = Math.max(1, Math.round(totalKm / 26));
  return { waypoints: dense, totalKm, estimatedDays };
}

/** 导出全图常驻古商道折线集合，供地表渲染与战略视图绘制真实驿道网 */
export function getAllAncientRoadPolylinesUv(): Array<Array<[number, number]>> {
  const seen = new Set<string>();
  const lines: Array<Array<[number, number]>> = [];
  for (const nd of Object.values(ANCIENT_ROAD_NODES)) {
    for (const nbId of nd.neighbors) {
      const key = nd.id < nbId ? `${nd.id}__${nbId}` : `${nbId}__${nd.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const nb = ANCIENT_ROAD_NODES[nbId];
      if (!nb) continue;
      lines.push([
        [nd.u, nd.v],
        [nb.u, nb.v],
      ]);
    }
  }
  return lines;
}
