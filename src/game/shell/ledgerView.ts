/**
 * 台账 → 地图上的留痕（纯逻辑，不碰画布）：把账本里别的章留下的路 / 坛 / 井 / 石柱 / 坟，换算成当前章区域里的世界坐标。
 * 规则：只取「已完成」且同区域的章；当前这一章自己的留痕不画（重玩时它们还没「做出来」，画上去会剧透）；
 * 站点按主沙盘站点 / 区域地标（根站点 + 偏移）解析，解析不出来的、落在区域之外的都丢掉；不抛错。
 */
import type { ChapterDef, LedgerKind, RegionId } from '../../data/chapters/types';
import type { Ledger, LedgerMark } from './ledger';
import { regionBounds, resolveAt, resolveSites, type SiteTable } from './sites';

export interface OverlayItem {
  kind: LedgerKind;
  /** 世界坐标（章节单位）；road 另有终点 x2 / y2。 */
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  /** 哪一章留下的。 */
  ch: number;
  tag?: '示意';
}

/** 画在区域外多远以内还算（章节单位）：站点贴着边界时，图标可以探出一点。 */
const MARGIN = 150;

const rootCache = new Map<string, SiteTable | null>();
/** 一个根站点（主沙盘站点或区域地标）在某区域里的世界坐标；没有 = null。 */
function rootTable(region: RegionId, id: string): SiteTable | null {
  const key = region + ':' + id;
  const hit = rootCache.get(key);
  if (hit !== undefined) return hit;
  let out: SiteTable | null = null;
  for (const from of ['MIDDLE_EAST_SITES', 'REGION_SITES'] as const) {
    try { out = resolveSites({ region, sites: [{ id, from }] } as unknown as ChapterDef); break; } catch { /* 这个表里没有，换下一个 */ }
  }
  rootCache.set(key, out);
  return out;
}

export function overlayItems(ledger: Ledger, def: ChapterDef, sites: SiteTable): OverlayItem[] {
  const out: OverlayItem[] = [];
  let bounds: ReturnType<typeof regionBounds>;
  try { bounds = regionBounds(def.region); } catch { return out; }
  const inside = (x: number, y: number) => Number.isFinite(x) && Number.isFinite(y) && x >= bounds.x0 - MARGIN && x <= bounds.x1 + MARGIN && y >= bounds.y0 - MARGIN && y <= bounds.y1 + MARGIN;
  const at = (a: { site: string; dx?: number; dy?: number }): { x: number; y: number } | null => {
    try {
      const root = rootTable(def.region, a.site) ?? (sites[a.site] ? sites : null);
      return root ? resolveAt(root, a) : null;
    } catch { return null; }
  };
  const resolveMark = (m: LedgerMark, ch: number): OverlayItem | null => {
    const p = at(m.ref ?? m.at);
    if (!p || !inside(p.x, p.y)) return null;
    const it: OverlayItem = { kind: m.kind, x: p.x, y: p.y, ch, ...(m.tag ? { tag: m.tag } : {}) };
    if (m.kind === 'road') {
      const q = m.to ? at(m.toRef ?? { site: m.to }) : null;
      if (!q || !inside(q.x, q.y)) return null; // 没有终点的路画不出来
      it.x2 = q.x; it.y2 = q.y;
    }
    return it;
  };
  let chapters;
  try { chapters = Object.values(ledger.data.chapters); } catch { return out; }
  for (const c of chapters) {
    if (c.ch === def.id) continue;
    if (c.region !== undefined && c.region !== def.region) continue;
    for (const m of c.marks) { const it = resolveMark(m, c.ch); if (it) out.push(it); }
  }
  return out;
}
