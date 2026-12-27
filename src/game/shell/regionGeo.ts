/**
 * 区域几何（给模板的亮区、雾、园子用）：区域里命名的多边形。目前只有迦南（取自 src/data/ch13/ch13Map.ts 同一批折线现算），别的区域接入时加一行。
 */
import { CH13_PLAIN, type Pt } from '../../data/ch13/ch13Map';
import type { RegionId } from '../../data/chapters/types';

export interface RegionGeo { plain: readonly Pt[] }

export function regionGeo(region: RegionId): RegionGeo {
  if (region === 'canaan') return { plain: CH13_PLAIN };
  return { plain: [] };
}
