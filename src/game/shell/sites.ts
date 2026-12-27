/**
 * 站点解析：章数据里的站点引用（SiteRef）→ 世界坐标，和镜头限位。
 * 区域：'dev'（平地，原点 origin）与真实区域（canaan 原点伯特利、egypt 原点歌珊；章节单位 = 主沙盘世界像素）。
 * 真实区域的范围、原点来自 src/data/regions/<id>.ts，换算在 src/data/chapterMap.ts；MIDDLE_EAST_SITES 的站点全部查主沙盘站点表，
 * 站点不在区域矩形内就抛错（写明站点与区域范围），区域外的名牌用 offMap: true。没接入的区域直接抛错，不偷偷退回平地。
 */
import type { At, ChapterDef, RegionId, SiteRef } from '../../data/chapters/types';
import { inRegion, regionRect, siteChapter } from '../../data/chapterMap';
import { CH13_LOT_STOPS, CH13_RIVER, CH13_SEA } from '../../data/ch13/ch13Map';
import { isRealRegion, REAL_REGIONS, type RealRegionId } from '../../data/regions';
import type { CameraBounds } from '../../engine/shell/camera';

export type SiteTable = Record<string, { x: number; y: number }>;

/** 图外名牌（offMap）：站点在区域外时，按「区域中心 → 站点」的方向落在区域边缘内这么远（章节单位，≈ 10 公里）。 */
const OFFMAP_INSET = 300;

const DEV_BOUNDS: CameraBounds = { x0: -450, y0: -450, x1: 450, y1: 450 };
/** 区域自带的地标（from: 'REGION_SITES'）。 */
const REGION_SITES: Partial<Record<RegionId, SiteTable>> = {
  dev: {},
  canaan: {
    lotStop1: { x: CH13_LOT_STOPS[1]![0], y: CH13_LOT_STOPS[1]![1] },
    lotStop2: { x: CH13_LOT_STOPS[2]![0], y: CH13_LOT_STOPS[2]![1] },
    riverMid: { x: CH13_RIVER[4]![0], y: CH13_RIVER[4]![1] },
    seaWest: { x: CH13_SEA[0]![0], y: CH13_SEA[0]![1] },
  },
  egypt: {},
};

/** 有真实地图的区域（外壳要画区域地面）。 */
export const hasRegionMap = (region: RegionId): boolean => isRealRegion(region);

/** 镜头限位（章节坐标）：真实区域 = 裁片范围（由区域数据文件的 px 现算），dev = 平地。 */
export function regionBounds(region: RegionId): CameraBounds {
  if (region === 'dev') return DEV_BOUNDS;
  if (isRealRegion(region)) return regionRect(region);
  throw new Error(`区域 ${region} 还没有接入外壳（只接了 dev、${Object.keys(REAL_REGIONS).join('、')}）`);
}

const fmt = (n: number) => String(Math.round(n));
function outsideMsg(region: RealRegionId, id: string, x: number, y: number): string {
  const r = regionRect(region);
  return `站点 ${id} 不在区域 ${region} 内（章节坐标 ${fmt(x)}, ${fmt(y)}；区域范围 x ${fmt(r.x0)}…${fmt(r.x1)}、y ${fmt(r.y0)}…${fmt(r.y1)}）。`
    + '要把它当「图外名牌」用，请在 sites 里给这个站点写 offMap: true；否则换一个区域内的站点（docs/SHELL.md 第十节）';
}

/** 图外站点：沿「区域中心 → 站点」的方向，落到区域边缘内 OFFMAP_INSET 处（名牌贴边显示，方向对）。 */
function edgePoint(region: RealRegionId, x: number, y: number): { x: number; y: number } {
  const r = regionRect(region);
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const hx = (r.x1 - r.x0) / 2 - OFFMAP_INSET, hy = (r.y1 - r.y0) / 2 - OFFMAP_INSET;
  const dx = x - cx, dy = y - cy;
  const t = Math.min(hx / Math.max(Math.abs(dx), 1e-9), hy / Math.max(Math.abs(dy), 1e-9), 1);
  return { x: cx + dx * t, y: cy + dy * t };
}

/** 本章里标了 offMap 的站点 id（图外名牌）；外壳与检查据此知道它们只能当名牌，不能放人、放布景。 */
export function offMapIds(def: ChapterDef): Set<string> {
  return new Set((def.sites as SiteRef[]).filter((s) => 'from' in s && s.from === 'MIDDLE_EAST_SITES' && s.offMap).map((s) => s.id));
}

export function resolveSites(def: ChapterDef): SiteTable {
  const region = def.region;
  const reg = REGION_SITES[region];
  if (!reg) throw new Error(`区域 ${region} 还没有接入外壳`);
  const real = isRealRegion(region) ? region : null;
  if (!real && region !== 'dev') throw new Error(`区域 ${region} 还没有接入外壳`);
  const t: SiteTable = region === 'dev' ? { origin: { x: 0, y: 0 } } : {};
  for (const s of def.sites as SiteRef[]) {
    if ('from' in s) {
      if (s.from === 'MIDDLE_EAST_SITES') {
        if (!real) throw new Error(`站点 ${s.id} 在区域 ${region} 的 MIDDLE_EAST_SITES 里没有`);
        const [x, y] = siteChapter(real, s.id); // 站点表里没有这个 id 会抛「主沙盘站点表里没有站点 X」
        const inside = inRegion(real, x, y);
        if (s.offMap) {
          if (inside) throw new Error(`站点 ${s.id} 在区域 ${region} 内，不能标 offMap（offMap 只给区域外的站点）`);
          t[s.id] = edgePoint(real, x, y);
        } else {
          if (!inside) throw new Error(outsideMsg(real, s.id, x, y));
          t[s.id] = { x, y };
        }
        continue;
      }
      const p = reg[s.id];
      if (!p) throw new Error(`站点 ${s.id} 在区域 ${region} 的 ${s.from} 里没有`);
      t[s.id] = { x: p.x, y: p.y };
      continue;
    }
    const base = t[s.nearSite];
    if (!base) throw new Error(`站点 ${s.id} 的参照站点 ${s.nearSite} 不存在（要先于它声明）`);
    t[s.id] = { x: base.x + s.dx, y: base.y + s.dy };
  }
  return t;
}

export function resolveAt(table: SiteTable, at: At | string): { x: number; y: number } {
  const a: At = typeof at === 'string' ? { site: at } : at;
  const base = table[a.site];
  if (!base) throw new Error(`站点 ${a.site} 不存在`);
  return { x: base.x + (a.dx ?? 0), y: base.y + (a.dy ?? 0) };
}
