// 由 scripts/gen-chapter-index.mjs 自动生成，请勿手改（新增一章 = 新增 src/data/chapters/genNN.ts，然后 npm run chapters）。
import type { ChapterDef } from './types';

/** 开发假章的懒加载入口（只在开发和测试入口里引用，线上入口不 import 本文件）。 */
export const DEV_CHAPTER_LOADERS: Record<number, () => Promise<{ default: ChapterDef }>> = {
  0: () => import('./dev/gen00'),
  91: () => import('./dev/gen91'),
  93: () => import('./dev/gen93'),
  94: () => import('./dev/gen94'),
  95: () => import('./dev/gen95'),
  98: () => import('./dev/gen98'),
  99: () => import('./dev/gen99'),
  100: () => import('./dev/gen100'),
};
