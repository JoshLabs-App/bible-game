/** 线上模板的按需载入表（线上页面用）：首屏用的模板由页面入口直接带上（第 13 章页只带 D 的最小版 dLite，让出写法）；完整版 D（分步写法）在这里按需取，其余每个单独成块，页面空闲或用到时才取；开发和检查脚本直接用 index.ts 的 TEMPLATES。 */
import type { TemplateLoaders } from '../shell/types';

export const TEMPLATE_LOADERS: TemplateLoaders = {
  D: () => import('./d').then((m) => m.templateD),
  A: () => import('./a').then((m) => m.templateA),
  C: () => import('./c').then((m) => m.templateC),
  I: () => import('./i').then((m) => m.templateI),
  E: () => import('./e').then((m) => m.templateE),
  H: () => import('./h').then((m) => m.templateH),
};
