/**
 * 地图账本（台账）：每章做完，在地图上留下的路、坛、井、石柱、坟，累积存在浏览器本机 localStorage（键 gen_ledger_v1）。
 * 只记「已完成」和留痕，不存进行中的进度（刷新回到章首）。读不到、坏数据、满了都当没有账本，不让页面因此出错。
 * 结构与存取是纯逻辑：存储可注入（测试用内存实现），不碰 DOM。
 */
import type { At, LedgerKind, RegionId, SiteRef } from '../../data/chapters/types';

export const LEDGER_KEY = 'gen_ledger_v1';
export const LEDGER_VERSION = 1;
/** 全部种类（SHELL-3a 加了后六种）；旧账本里只有前五种，照样读得进来，不改版本号、不迁移。 */
export const LEDGER_KINDS: readonly LedgerKind[] = ['road', 'altar', 'well', 'pillar', 'grave', 'tent', 'heap', 'ark', 'tower', 'granary', 'hospitality'];
const KINDS = LEDGER_KINDS;

export interface LedgerMark {
  kind: LedgerKind;
  /** 站点（+ 偏移），不存坐标：和章数据一样引用地图站点。 */
  at: At;
  to?: string;
  tag?: '示意';
  /** 可选的名字（旧账本没有这个字段）。 */
  name?: string;
  /** 可选：at / to 是本章自己声明的「某站点 + 偏移」时，这里是折回到主沙盘站点 / 区域地标的写法（别的章也认得），画到地图上用它。 */
  ref?: At;
  toRef?: At;
}
export interface LedgerChapter {
  /** 章号。 */
  ch: number;
  /** 完成的时间（毫秒时间戳，只给界面「几天前」之类用）。 */
  doneAt: number;
  marks: LedgerMark[];
  /** 可选：这一章在哪个区域（地图上只画当前章所在区域的留痕）。 */
  region?: RegionId;
}
export interface LedgerData { v: typeof LEDGER_VERSION; chapters: Record<string, LedgerChapter> }

export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function emptyLedger(): LedgerData { return { v: LEDGER_VERSION, chapters: {} }; }

const isAt = (a: unknown): a is At => {
  if (typeof a !== 'object' || a === null) return false;
  const o = a as Record<string, unknown>;
  return typeof o.site === 'string' && (o.dx === undefined || Number.isFinite(o.dx)) && (o.dy === undefined || Number.isFinite(o.dy));
};

/** 把「某站点 + 偏移」折回到根站点（主沙盘站点 / 区域地标）+ 累计偏移；本来就是根站点就原样返回。 */
export function rootAt(sites: readonly SiteRef[], at: At): At {
  let site = at.site, dx = at.dx ?? 0, dy = at.dy ?? 0;
  for (let guard = 0; guard < 16; guard++) {
    const s = sites.find((x) => x.id === site);
    if (!s || !('nearSite' in s)) break;
    dx += s.dx; dy += s.dy; site = s.nearSite;
  }
  return { site, ...(dx ? { dx } : {}), ...(dy ? { dy } : {}) };
}

/** 逐字段检查；返回合法的账本，或 null（不是账本）。多余字段丢掉，坏的单章丢掉，不整本作废。 */
export function parseLedger(raw: string | null): LedgerData | null {
  if (raw === null) return null;
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return null; }
  if (typeof j !== 'object' || j === null) return null;
  const o = j as Record<string, unknown>;
  if (o.v !== LEDGER_VERSION || typeof o.chapters !== 'object' || o.chapters === null) return null;
  const out = emptyLedger();
  for (const [k, c] of Object.entries(o.chapters as Record<string, unknown>)) {
    const ch = Number(k);
    if (!Number.isInteger(ch) || ch < 0 || ch > 50 || typeof c !== 'object' || c === null) continue;
    const cc = c as Record<string, unknown>;
    if (cc.ch !== ch || !Number.isFinite(cc.doneAt) || !Array.isArray(cc.marks)) continue;
    const marks: LedgerMark[] = [];
    for (const m of cc.marks as unknown[]) {
      const mm = m as Record<string, unknown>;
      if (typeof m !== 'object' || m === null || !KINDS.includes(mm.kind as LedgerKind) || !isAt(mm.at)) continue;
      const cleanAt = (a: At): At => ({ site: a.site, ...(a.dx !== undefined ? { dx: a.dx } : {}), ...(a.dy !== undefined ? { dy: a.dy } : {}) });
      marks.push({
        kind: mm.kind as LedgerKind, at: cleanAt(mm.at),
        ...(typeof mm.to === 'string' ? { to: mm.to } : {}), ...(mm.tag === '示意' ? { tag: '示意' as const } : {}),
        ...(typeof mm.name === 'string' && mm.name.length <= 40 ? { name: mm.name } : {}),
        ...(isAt(mm.ref) ? { ref: cleanAt(mm.ref) } : {}), ...(isAt(mm.toRef) ? { toRef: cleanAt(mm.toRef) } : {}),
      });
    }
    out.chapters[k] = { ch, doneAt: cc.doneAt as number, marks, ...(typeof cc.region === 'string' && /^[a-z]{2,16}$/.test(cc.region) ? { region: cc.region as RegionId } : {}) };
  }
  return out;
}

export class Ledger {
  data: LedgerData = emptyLedger();
  constructor(private store: KeyValueStore | null = defaultStore()) { this.load(); }

  load(): void {
    try { this.data = parseLedger(this.store?.getItem(LEDGER_KEY) ?? null) ?? emptyLedger(); } catch { this.data = emptyLedger(); }
  }
  private save(): void {
    try { this.store?.setItem(LEDGER_KEY, JSON.stringify(this.data)); } catch { /* 存储满了或被禁用：这次不记，下次再说 */ }
  }

  isDone(ch: number): boolean { return !!this.data.chapters[String(ch)]; }
  doneChapters(): number[] { return Object.values(this.data.chapters).map((c) => c.ch).sort((a, b) => a - b); }
  marks(ch?: number): LedgerMark[] {
    return ch === undefined ? Object.values(this.data.chapters).flatMap((c) => c.marks) : this.data.chapters[String(ch)]?.marks ?? [];
  }

  /** 章做完：记完成与留痕。同一章重玩只覆盖这一章自己的记录（不重复叠加）。 */
  complete(ch: number, marks: readonly LedgerMark[], now = Date.now(), region?: RegionId): void {
    this.data.chapters[String(ch)] = { ch, doneAt: now, marks: marks.map((m) => ({ ...m, at: { ...m.at } })), ...(region ? { region } : {}) };
    this.save();
  }
  clear(): void { this.data = emptyLedger(); this.store?.removeItem(LEDGER_KEY); }
}

function defaultStore(): KeyValueStore | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
