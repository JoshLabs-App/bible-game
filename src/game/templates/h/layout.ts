/** 名册带的版面（纯计算）：每一格的屏幕矩形、寿线起点。点击区与画法都从这里取，保证不小于 MIN_HIT。 */
import { MIN_HIT, type HBand, type SlotState } from './config';

export interface Rect { x: number; y: number; w: number; h: number }
export interface LaidSlot extends Rect { id: string; lineX: number; lineMax: number }
export interface LayItem { id: string; text: string; state: SlotState; group?: string; pile?: boolean }
export interface Size { vw: number; vh: number; top: number; bottom: number }

const PAD = 16;
const GAP = 8;
const ROW_H = 48;
const CH_W = 15;

/** 名牌宽：按字数，不小于 MIN_HIT（与配置的 tile.w），不超过屏宽。 */
export const tileW = (text: string, band: HBand, vw: number): number =>
  Math.min(vw - 2 * GAP, Math.max(MIN_HIT, band.tile?.w ?? 0, text.length * CH_W + 20));
export const tileH = (band: HBand): number => Math.max(MIN_HIT, band.tile?.h ?? 0);

/** 带所在的竖向区间。 */
export function bandArea(band: HBand, z: Size): { y0: number; y1: number } {
  const t = z.top + 56;
  if (band.at === 'top') return { y0: t, y1: Math.max(t + 120, z.vh * 0.56) };
  if (band.at === 'middle') return { y0: Math.max(t, z.vh * 0.2), y1: Math.max(t + 120, z.vh * 0.6) };
  return { y0: Math.max(t, z.vh * 0.42), y1: Math.max(t + 120, z.vh * 0.64) };
}

/** 排版。spread（0–1）：名牌堆（pile）之间的间距从并排拉开到铺满一行。内容放不下时整体上移（不出屏）。 */
export function layoutBand(band: HBand, items: readonly LayItem[], z: Size, spread = 0): { slots: LaidSlot[]; shift: number; area: { y0: number; y1: number } } {
  const area = bandArea(band, z);
  const out: LaidSlot[] = [];
  const h = tileH(band);
  let bottom = area.y0;
  if (band.layout === 'column') {
    const boxW = Math.min(z.vw * 0.3, Math.max(72, ...items.map((i) => tileW(i.text, band, z.vw))));
    const lineMax = Math.max(40, Math.min(250, z.vw - PAD - boxW - GAP - PAD));
    items.forEach((it, i) => {
      const y = area.y0 + i * Math.max(ROW_H, h + 4);
      out.push({ id: it.id, x: PAD, y, w: boxW, h, lineX: PAD + boxW + GAP, lineMax });
      bottom = y + h;
    });
  } else {
    let x = PAD, y = area.y0, g: string | undefined, first = true;
    const piles = items.filter((i) => i.pile);
    const flow = items.filter((i) => !i.pile);
    for (const it of flow) {
      const w = tileW(it.text, band, z.vw);
      const newGroup = band.layout === 'tiles' && !first && it.group !== g;
      if (!first && (x + w > z.vw - PAD || newGroup)) { x = PAD; y += h + GAP + (newGroup ? GAP : 0); }
      out.push({ id: it.id, x, y, w, h, lineX: x + w, lineMax: 0 });
      x += w + GAP; g = it.group; first = false; bottom = y + h;
    }
    if (piles.length) {
      const ws = piles.map((p) => tileW(p.text, band, z.vw));
      const total = ws.reduce((a, b) => a + b, 0);
      const free = Math.max(0, z.vw - 2 * PAD - total);
      const gap = GAP + (free / Math.max(1, piles.length - 1) - GAP) * Math.max(0, Math.min(1, spread));
      const span = total + gap * (piles.length - 1);
      let px = Math.max(PAD, (z.vw - span) / 2);
      const py = first ? area.y0 : y + h + GAP * 2;
      piles.forEach((p, i) => { out.push({ id: p.id, x: px, y: py, w: ws[i]!, h, lineX: px + ws[i]!, lineMax: 0 }); px += ws[i]! + gap; });
      bottom = py + h;
    }
  }
  // 放不下：整体上移，让最后一格落在带的下沿以内（第一格不超出屏顶）
  const over = bottom - area.y1;
  const shift = over > 0 ? Math.min(over, Math.max(0, area.y0 - (z.top + 8))) : 0;
  if (shift > 0) for (const s of out) s.y -= shift;
  return { slots: out, shift, area };
}

export const inRect = (r: Rect, x: number, y: number, pad = 0): boolean => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
