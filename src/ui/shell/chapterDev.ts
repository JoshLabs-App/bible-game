/** chapter.html 的开发补充（只在 npm run dev 里载入：chapterMain 用 import.meta.env.DEV 守着，构建产物里没有）：开发假章与 dev 模板。 */
import { DEV_CHAPTER_LOADERS } from '../../data/chapters/index.dev.gen';
import type { TemplateLoaders } from '../../game/shell/types';

export { DEV_CHAPTER_LOADERS };
export const DEV_TEMPLATE_LOADERS: TemplateLoaders = {
  'dev-tap': () => import('../../game/templates/devTap').then((m) => m.devTap),
  'dev-walk': () => import('../../game/templates/devWalk').then((m) => m.devWalk),
};
