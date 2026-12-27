/**
 * 第 13 章试玩样板的地图：主沙盘的真实坐标，不再手写示意比例。
 *
 * 坐标：章节单位 = 主沙盘世界像素（CH13_UNIT_PX = 1，1 公里 = 30 单位），原点 = 伯特利，x 向东、y 向南。
 *   所以镜头缩放与主沙盘缩放同一个数，日后接进主沙盘只需加上原点平移（见 toMainWorld）。
 *   （方案原稿写 K = 8；实做取 1：伯特利—所多玛才不会被压成 450 单位，本章手绘的近景布景也不用整体重排。）
 * 站点：bethel / hebron / sodom 取自 src/data/geography/middleEastSites.ts 的 MIDDLE_EAST_SITES；
 *   scripts/audit-ch13.mjs 检查这三个 id 仍在表里。艾（Ai）不在 MIDDLE_EAST_SITES（那是主沙盘线的文件），
 *   放在本章自己的补充表：创 12:8「西边是伯特利，东边是艾」，取伯特利正东约 3 公里，界面标「示意」。
 * 约旦河、死海、罗得所见平原：都由 src/data/regions/canaan.ts 里同一批折线现算，不手写多边形。
 * 「精确古城位置不能由游戏坐标推断」，所多玛标「示意」。
 */
import { gridToWorld } from '../../core/isoGrid';
import { plateUvToWorld } from '../../assets/terrainPlates';
import { MIDDLE_EAST_SITES } from '../geography/middleEastSites';
import { CANAAN_UV, DEAD_SEA_UV, JORDAN_RIVER_UV } from '../regions/canaan';

export type Pt = readonly [number, number];

export const CH13_UNIT_PX = 1;
const KM = 30; // 主沙盘 1 公里 = 30 世界像素

function siteWorld(id: 'bethel' | 'hebron' | 'sodom'): { wx: number; wy: number } {
  const s = MIDDLE_EAST_SITES[id];
  return gridToWorld(s.gx, s.gy);
}

/** 章节原点（伯特利）在主沙盘世界像素里的位置。 */
export const CH13_ORIGIN = siteWorld('bethel');

export function toChapter(wx: number, wy: number): Pt {
  return [(wx - CH13_ORIGIN.wx) / CH13_UNIT_PX, (wy - CH13_ORIGIN.wy) / CH13_UNIT_PX];
}
export function toMainWorld(x: number, y: number): { wx: number; wy: number } {
  return { wx: CH13_ORIGIN.wx + x * CH13_UNIT_PX, wy: CH13_ORIGIN.wy + y * CH13_UNIT_PX };
}
function uvToChapter(u: number, v: number): Pt {
  const w = plateUvToWorld('near_east', u, v);
  return toChapter(w.wx, w.wy);
}
function siteChapter(id: 'bethel' | 'hebron' | 'sodom'): Pt {
  const w = siteWorld(id);
  return toChapter(w.wx, w.wy);
}

const BETHEL = siteChapter('bethel');
const HEBRON = siteChapter('hebron');
const SODOM = siteChapter('sodom');

export const CH13_SITES = {
  bethel: { x: BETHEL[0], y: BETHEL[1], label: '伯特利' },
  hebron: { x: HEBRON[0], y: HEBRON[1], label: '希伯仑 · 幔利橡树' },
  sodom: { x: SODOM[0], y: SODOM[1], label: '所多玛（示意）' },
  ai: { x: BETHEL[0] + 3 * KM, y: BETHEL[1] + 4, label: '艾（示意）' },
} as const;

/** 地面裁片的范围（章节坐标）；镜头不出这块，免得露出没有地貌的边。 */
export const CH13_BOUNDS = (() => {
  const a = uvToChapter(CANAAN_UV.u0, CANAAN_UV.v0);
  const b = uvToChapter(CANAAN_UV.u1, CANAAN_UV.v1);
  return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] };
})();

// ---------- 水与平原：由同一批折线现算 ----------
/** 约旦河折线（章节坐标）。 */
export const CH13_RIVER: readonly Pt[] = JORDAN_RIVER_UV.map(([u, v]) => uvToChapter(u, v));

/** 死海（椭圆折线，章节坐标）。 */
export const CH13_SEA: readonly Pt[] = Array.from({ length: 48 }, (_, i) => {
  const a = (i / 48) * Math.PI * 2;
  return uvToChapter(DEAD_SEA_UV.u + Math.cos(a) * DEAD_SEA_UV.ru, DEAD_SEA_UV.v + Math.sin(a) * DEAD_SEA_UV.rv);
});

/** 沿折线两侧各推 half 单位，得到一条带状多边形（相邻线段取平均法线）。 */
function ribbon(spine: readonly Pt[], halves: readonly number[]): Pt[] {
  const left: Pt[] = [], right: Pt[] = [];
  spine.forEach((p, i) => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    left.push([p[0] + nx * halves[i], p[1] + ny * halves[i]]);
    right.push([p[0] - nx * halves[i], p[1] - ny * halves[i]]);
  });
  return [...left, ...right.reverse()];
}

/** 折线抹圆（Chaikin 切角）：端点不动，宽度跟着插值，带状多边形的拐角就不再是硬折角。 */
function smooth(spine: readonly Pt[], halves: readonly number[], rounds: number): { spine: Pt[]; halves: number[] } {
  let pts: Pt[] = [...spine], hs = [...halves];
  for (let r = 0; r < rounds; r++) {
    const np: Pt[] = [pts[0]], nh: number[] = [hs[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      np.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      nh.push(hs[i] * 0.75 + hs[i + 1] * 0.25, hs[i] * 0.25 + hs[i + 1] * 0.75);
    }
    np.push(pts[pts.length - 1]); nh.push(hs[hs.length - 1]);
    pts = np; hs = nh;
  }
  return { spine: pts, halves: hs };
}

/**
 * 约旦河全平原（罗得举目所见，创 13:10）：沿约旦河（疏割以南到死海北端），
 * 绕死海东北岸、东岸，一路收到所多玛。
 */
const PLAIN_SPINE: readonly Pt[] = [
  ...JORDAN_RIVER_UV.slice(2).map(([u, v]) => uvToChapter(u, v)),
  uvToChapter(DEAD_SEA_UV.u + 0.009, DEAD_SEA_UV.v - DEAD_SEA_UV.rv - 0.002),
  uvToChapter(DEAD_SEA_UV.u + DEAD_SEA_UV.ru + 0.007, DEAD_SEA_UV.v - 0.004),
  uvToChapter(DEAD_SEA_UV.u + DEAD_SEA_UV.ru + 0.0065, DEAD_SEA_UV.v + 0.014),
  SODOM,
];
const PLAIN_SMOOTH = smooth(PLAIN_SPINE, [16, 16, 16, 16, 14, 12, 12, 12, 10].map((km) => km * KM * 0.5), 3);
export const CH13_PLAIN: readonly Pt[] = ribbon(PLAIN_SMOOTH.spine, PLAIN_SMOOTH.halves);
/** 平原的中轴（约但河 → 死海东北 → 所多玛边）与各点的半宽：水渠、树林沿它摆（幕 4「滋润如耶和华的园子」）。 */
export const CH13_PLAIN_SPINE: readonly Pt[] = PLAIN_SMOOTH.spine;
export const CH13_PLAIN_HALVES: readonly number[] = PLAIN_SMOOTH.halves;

/** 亚伯兰 / 罗得第一幕的站位（幕 3 隔着一段）；相对伯特利的近景手绘布景，示意。 */
export const CH13_ABRAM_HOME = { x: -90, y: 80 } as const;
export const CH13_LOT_HOME = { x: 100, y: 80 } as const;
/** 旧坛（13:4 的「起先筑坛的地方」，一直在）。 */
export const CH13_OLD_ALTAR = { x: 6, y: -8 } as const;

/** 罗得「渐渐挪移帐棚，直到所多玛」（13:12）：约旦河谷 → 死海东北 → 所多玛城边，最后扎在城边，不进城门。 */
export const CH13_LOT_STOPS: readonly Pt[] = [
  [CH13_LOT_HOME.x, CH13_LOT_HOME.y],
  uvToChapter(0.3165, 0.516),
  uvToChapter(0.3295, 0.5425),
  [SODOM[0] + 200, SODOM[1] - 560],
];

/**
 * 所多玛城区的摆放中心：站点（示意）往东挪 400 单位，落在岸上——站点本身离盐海西面水边只有约 180 单位，
 * 镜头拉远时楼房（按屏幕像素摆）会铺到水面上；城区也限制在 ±CH13_SODOM_SPREAD 单位以内。
 */
export const CH13_SODOM_CITY = { x: SODOM[0] + 400, y: SODOM[1] - 40 } as const;
export const CH13_SODOM_SPREAD = { x: 170, y: 130 } as const;

/** 所多玛城区（倾覆以前，连片画，不得出现废墟）：[精灵, 相对城心 x, y（屏幕像素，随缩放档缩放）, 高度]。 */
export const CH13_SODOM_BUILDINGS: ReadonlyArray<readonly [string, number, number, number]> = [
  ['mudbrick_market', -62, -20, 96],
  ['mudbrick_courtyard', 58, -14, 92],
  ['city_gatehouse', 0, 0, 120],
  ['mudbrick_homestead', -34, 40, 84],
  ['mudbrick_market', 40, 48, 90],
  ['mudbrick_courtyard', -96, 30, 86],
  ['mudbrick_homestead', 92, 36, 82],
];

/** 亚伯兰「举目向东西南北观看」的四个方向，以伯特利为立足点（13:14）。角度：0=东，顺时针（屏幕坐标，y 向下）。 */
export const CH13_DIRECTIONS = [
  { id: 'e', label: '东', from: -50, to: 80 },
  { id: 's', label: '南', from: 80, to: 140 },
  { id: 'w', label: '西', from: 140, to: 230 },
  { id: 'n', label: '北', from: 230, to: 310 },
] as const;
export type Ch13DirId = (typeof CH13_DIRECTIONS)[number]['id'];

/** 「看过某个方向」：镜头离开伯特利超过这么远（25 公里）。 */
export const CH13_LOOK_DIST = 25 * KM;
/** 亮区：伯特利周围的立足点光晕半径（36 公里）。 */
export const CH13_HOME_GLOW_R = 36 * KM;

/**
 * 走遍这地（13:17）：纵（南北）一条、横（东西）一条，都用主沙盘真实坐标（原点伯特利），不新编地名。
 *  - 纵：从伯特利以北约 30 公里（900 单位）起，经伯特利，一路向南到希伯仑 · 幔利橡树（约 107 公里）；
 *  - 横：从西边山地（伯特利以西约 57 公里）到约但河西岸（约 81 公里）。取南 27 公里一线（y=800），避开伯特利帐棚与旧坛。
 * 两条线都不压在水上（scripts 的 ch13 剧本用地面取样验证）。折线 = 若干点，亚伯兰沿折线走。
 */
export const CH13_WALK_LINES: readonly (readonly Pt[])[] = [
  [[0, -900], [0, 0], [HEBRON[0], HEBRON[1] + 40]],
  [[-1700, 800], [730, 800]],
];
