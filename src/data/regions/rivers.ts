/**
 * 新区域用到的手绘水系折线（canaan.ts 里的约旦河、雅博河等不动，新折线都放这里）。
 * 来源：src/engine/terrainSplatRenderer.ts（主沙盘）顶部同名常量，数值逐个原样复制（NILE_RIVER_UV 第 67 行、NILE_EAST_ARM_UV 第 74 行）。
 * 复制处（任务 B0-4 要与主沙盘合并，届时主沙盘改用本文件，删掉主沙盘那一份）。
 * 一致性：scripts/flow-tests 的 egypt-ground-same（埃及取样与主沙盘逐点比对）；scripts/audit-regions.mjs 检查折线与主沙盘源码里的数字相同。
 */
import type { UvPath } from './plate';

/** 尼罗河干流（孟菲斯东岸主河道）。 */
export const NILE_RIVER_UV: UvPath = [
  [0.225, 0.960],
  [0.165, 0.800],
  [0.125, 0.652], // 孟菲斯东岸主河道
  [0.105, 0.578],
];

/** 尼罗河东支（歌珊地）。 */
export const NILE_EAST_ARM_UV: UvPath = [
  [0.125, 0.652],
  [0.153, 0.595], // 歌珊地尼罗河东支
  [0.162, 0.575],
];
