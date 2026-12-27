/** 有真实地图的区域表（外壳与检查脚本共用）。新区域在这里加一行。 */
import { CANAAN_REGION } from './canaan';
import { EGYPT_REGION } from './egypt';

export const REAL_REGIONS = { canaan: CANAAN_REGION, egypt: EGYPT_REGION } as const;
export type RealRegionId = keyof typeof REAL_REGIONS;
export const isRealRegion = (id: string): id is RealRegionId => Object.prototype.hasOwnProperty.call(REAL_REGIONS, id);
