/**
 * chapter.html 的地址参数（B0-6a）：纯函数，不碰 DOM，剧本与页面共用同一份判断。
 * 地址：chapter.html?ch=N[&act=K][&verse=V][&step=<幕 id>][&qa=1]（embed 等嵌入参数是 B0-6b）。
 * 本文件只管「进了本章以后从哪一幕起」（第 13 章老页面也用，所以不引章名表）；「去哪一章」在 entryPlan.ts。
 * 非法参数一律回安全默认，不抛错：幕号越界 / 节号不在本章 → 第 1 幕。
 */
import type { ChapterDef } from '../../data/chapters/types';

export const asInt = (v: string | null): number | null => (v !== null && /^\d{1,4}$/.test(v) ? Number(v) : null);

/** ?act=K → 幕序号（0 起）；章里有 uiAct 就按界面幕号找它的第一幕，没有就是第几幕（1 起）。越界 / 不是数 → null。 */
export function actParamIndex(def: ChapterDef, v: string | null): number | null {
  const k = asInt(v);
  if (k === null || k < 1) return null;
  if (def.acts.some((a) => a.uiAct !== undefined)) { const i = def.acts.findIndex((a) => a.uiAct === k); return i >= 0 ? i : null; }
  return k <= def.acts.length ? k - 1 : null;
}

/** ?verse=V → 所在幕的序号：各幕声明的节号里有它就是那一幕；没写但在本章范围内，取它之前最后开始的那一幕；不在本章 → null。 */
export function verseParamIndex(def: ChapterDef, v: string | null): number | null {
  const n = asInt(v);
  if (n === null || n < def.verseRange[0] || n > def.verseRange[1]) return null;
  const hit = def.acts.findIndex((a) => a.verses.includes(n));
  if (hit >= 0) return hit;
  let last = 0;
  def.acts.forEach((a, i) => { if (a.verses.length && Math.min(...a.verses) < n) last = i; });
  return last;
}

/** 起始幕（0 起）：?step=<幕 id> > ?act= > ?verse=；都没有或都不合法 = 第 1 幕。之前的幕外壳按「已完成」摆好。 */
export function resolveStartAct(def: ChapterDef, params: URLSearchParams): number {
  const step = params.get('step');
  if (step) { const i = def.acts.findIndex((a) => a.id === step); if (i >= 0) return i; }
  return actParamIndex(def, params.get('act')) ?? verseParamIndex(def, params.get('verse')) ?? 0;
}
