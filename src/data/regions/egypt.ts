/**
 * 区域裁片「埃及与南路」：近东底图 near_east_3d.webp（3840×3840）里裁出的一块，范围 x 380–1340、y 1760–2640（960×880 底图像素 ≈ 540×458 公里）。
 * 设计成「埃及到迦南南部的南路走廊」：多坍（y=1820）一直到孟菲斯，含希伯仑、别是巴、基拉耳、书珥、歌珊、孟菲斯、死海南岸、西珥；
 * 右界取 1340（不是 1320）是给基列（1313）留 27 像素边。docs/REGIONS_PLAN.md 第六节。
 * 产物由 scripts/gen-region-crops.mjs 生成；本文件 px 必须与脚本一致（scripts/audit-regions.mjs 逐值检查）。
 * 原点站点取歌珊：第 45–50 章的主舞台，在区域中部偏西；孟菲斯贴近区域左下角，用它当原点会让大部分站点坐标为正且很大，歌珊更居中。
 * 地面补的河：尼罗河干流与东支（regionField.ts）；幼发拉底 / 底格里斯 / 亚拉腊山岩离本区域超过影响半径，权重恒为 0，所以没补。
 */
import { regionUv, type RegionDef, type RegionUv } from './plate';

export const EGYPT_REGION = {
  id: 'egypt',
  url: '/terrains/regions/egypt_full.webp',
  fieldUrl: '/terrains/regions/egypt_field.webp',
  px: { x: 380, y: 1760, w: 960, h: 880 },
  origin: 'goshen',
  unit: 1,
  zoomFloor: { phone: 0.062, wide: 0.046 },
} as const satisfies RegionDef;

export const EGYPT_UV: RegionUv = regionUv(EGYPT_REGION.px);
