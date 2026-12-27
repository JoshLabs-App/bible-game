/**
 * 名册（家谱带）的留存：名字留下后，后面的章读得回来（16 章首读到「亚伯兰」，17 章把它改成「亚伯拉罕」，之后各章读到的就是新名）。
 * 和地图账本（ledger.ts，键 gen_ledger_v1）一样：存浏览器本机 localStorage，只记「做完」的，坏数据 / 旧版本 / 存不进都当没有，不抛错；
 * 键是 gen_ledger_v1 的姊妹键 gen_roster_v1，结构按章：同一章重玩只覆盖自己那一章。
 * 外壳账本的 LedgerMark 目前没有「名字」字段（要加可选字段属外壳变更，见 docs/templates/h.md「外壳变更请求」）；加上以后只需把 commit / read 转到账本里，调用方不变。
 */
export const ROSTER_KEY = 'gen_roster_v1';
export const ROSTER_VERSION = 1;

export interface RosterEntry {
  /** 稳定的人 id（abram、sarai、hagar…），不是名字；同名异人用不同的 id。 */
  id: string;
  /** 现在的名字。 */
  text: string;
  /** 改名前的旧名（亚伯兰 → 亚伯拉罕）。旧牌淡出以后找不回来，但账本里留着。 */
  was?: string[];
  /** 这一格是不是还只是个虚线位（以撒：名先立、人未到）。 */
  ghost?: boolean;
}
export interface RosterChapter { ch: number; doneAt: number; entries: RosterEntry[] }
export interface RosterData { v: typeof ROSTER_VERSION; chapters: Record<string, RosterChapter> }
export interface RosterStore { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const emptyRoster = (): RosterData => ({ v: ROSTER_VERSION, chapters: {} });

export function parseRoster(raw: string | null): RosterData | null {
  if (raw === null) return null;
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return null; }
  if (typeof j !== 'object' || j === null) return null;
  const o = j as Record<string, unknown>;
  if (o.v !== ROSTER_VERSION || typeof o.chapters !== 'object' || o.chapters === null) return null;
  const out = emptyRoster();
  for (const [k, c] of Object.entries(o.chapters as Record<string, unknown>)) {
    const ch = Number(k);
    if (!Number.isInteger(ch) || ch < 1 || ch > 50 || typeof c !== 'object' || c === null) continue;
    const cc = c as Record<string, unknown>;
    if (cc.ch !== ch || !Number.isFinite(cc.doneAt) || !Array.isArray(cc.entries)) continue;
    const entries: RosterEntry[] = [];
    for (const e of cc.entries as unknown[]) {
      const ee = e as Record<string, unknown>;
      if (typeof e !== 'object' || e === null || typeof ee.id !== 'string' || !ee.id || typeof ee.text !== 'string' || !ee.text) continue;
      const was = Array.isArray(ee.was) ? (ee.was as unknown[]).filter((x): x is string => typeof x === 'string') : [];
      entries.push({ id: ee.id, text: ee.text, ...(was.length ? { was } : {}), ...(ee.ghost === true ? { ghost: true } : {}) });
    }
    out.chapters[k] = { ch, doneAt: cc.doneAt as number, entries };
  }
  return out;
}

const defaultStore = (): RosterStore | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export function loadRoster(store: RosterStore | null = defaultStore()): RosterData {
  try { return parseRoster(store?.getItem(ROSTER_KEY) ?? null) ?? emptyRoster(); } catch { return emptyRoster(); }
}

/** 读回名册：按章号从小到大叠，后面的章改了名就以后面的为准。返回 id → 现名（及旧名）。 */
export function readRoster(store: RosterStore | null = defaultStore()): Map<string, RosterEntry> {
  const out = new Map<string, RosterEntry>();
  const d = loadRoster(store);
  for (const k of Object.keys(d.chapters).map(Number).sort((a, b) => a - b)) {
    for (const e of d.chapters[String(k)]!.entries) {
      const prev = out.get(e.id);
      const was = [...(prev?.was ?? []), ...(e.was ?? [])];
      if (prev && prev.text !== e.text && !was.includes(prev.text)) was.push(prev.text);
      out.set(e.id, { id: e.id, text: e.text, ...(was.length ? { was } : {}), ...(e.ghost ? { ghost: true } : {}) });
    }
  }
  return out;
}

/** 本章做完：写下本章名册里亮着的格（只覆盖本章自己的记录）。存不进就这次不记。 */
export function commitRoster(ch: number, entries: readonly RosterEntry[], store: RosterStore | null = defaultStore(), now = Date.now()): void {
  if (!store || !Number.isInteger(ch) || ch < 1 || ch > 50) return;
  try {
    const d = loadRoster(store);
    d.chapters[String(ch)] = { ch, doneAt: now, entries: entries.map((e) => ({ ...e, ...(e.was ? { was: [...e.was] } : {}) })) };
    store.setItem(ROSTER_KEY, JSON.stringify(d));
  } catch { /* 存储满了或被禁用：这次不记 */ }
}
