/**
 * 模板 D 的最小版：只含「让出」写法（第 13 章幕 3），给第 13 章老入口（ch13.html）用，首屏体积不涨。
 * 行为与完整版 d.ts 的让出写法逐帧一致（同一份 d/giveAct.ts）；没有配置检查（第 13 章的配置在章数据里，纯逻辑检查里验过）。
 * 分步写法（mode: 'steps'）在这里不存在：碰到就明确报错；那些章走 loaders.ts 按需载入完整版。
 * 不许在这里引入 d.ts、d/steps.ts、d/types.ts 的运行时代码（import type 可以）。
 */
import type { Template } from '../shell/types';
import { drawGive, hintGive, hotspotsGive, initGive, pointerGive, prewarmGive, snapshotGive, updateGive, validateGive, type DGiveState } from './d/giveAct';
import type { DGiveConfig } from './d/types';

export const templateDLite: Template<DGiveConfig, DGiveState> = {
  id: 'D',
  init(ctx, cfg) {
    if ((cfg as { mode?: string }).mode === 'steps') throw new Error(`模板 D 最小版只带「让出」写法，第 ${ctx.def.id} 章幕 ${ctx.act.id} 要用分步写法：请让页面按需载入完整版（templates/loaders.ts）`);
    return initGive(ctx, cfg);
  },
  update: updateGive,
  pointer: pointerGive,
  done: (s) => s.finished,
  hotspots: hotspotsGive,
  hint: hintGive,
  draw: drawGive,
  prewarm: prewarmGive,
  validate: validateGive,
  snapshot: snapshotGive,
};
