/**
 * 模板 D「选择与让出」：走到经文里人物的决定点，做出经文里的那个决定（让出、归还、不拿、逃开、回答）；
 * 另一条路只能「摸到边」，不会开出另一个结局——画面静一下，出经文原句，不弹失败框、不扣分、不重来。
 * 手永远先做，做完经文才出；神的话只以经文原句出现，这里没有「神的声音」「使者」之类的形象与音效。
 *
 * 两种写法（配置类型与逐项说明见 d/types.ts、docs/templates/d.md）：
 *  - 让出（mode 不写 / 'give'）：第 13 章幕 3「把先挑交给罗得」——一个标记从让出者手上拖给接收者，手感在 dGive.ts（由第 13 章原样搬来，数值不改）；
 *  - 分步（mode: 'steps'）：按住 / 带着走 / 点一下 / 扛着拖 / 等，一步一步做下去（第 3、20、26、39、48、50 章的决定点）。
 * 人与牲畜只经外壳的 Mover / Herd（章数据 movers / herds 声明）；朝向由 Mover 自己从速度算（src/core/facing.ts），模板不画人、不算朝向；叠层只画亮区、环、虚线、标记，颜色用令牌。
 */
import type { CameraGoal } from '../../engine/shell/camera';
import type { ShellCtx, ShellHint, ShellPointer, Template } from '../shell/types';
import { drawGive, hintGive, hotspotsGive, initGive, pointerGive, prewarmGive, snapshotGive, updateGive, validateGive, type DGiveState } from './d/giveAct';
import { drawSteps, hintSteps, hotspotsSteps, initSteps, pointerSteps, snapshotSteps, updateSteps, validateSteps, type StepsState } from './d/steps';
import { checkDConfig, isSteps, type DConfig } from './d/types';

export type { DConfig, DGiveConfig, DStepsConfig, DStep, DHoldStep, DLeadStep, DTapStep, DCarryStep, DWaitStep, DSpot, DReveal, DWall, DDecoy } from './d/types';
export { checkDConfig } from './d/types';
export type { DGiveState } from './d/giveAct';

export interface DStepsRuntime { kind: 'steps'; s: StepsState; goals: CameraGoal[] | null }
export type DState = DGiveState | DStepsRuntime;

/** 本幕里已声明的会动的东西编号（含牧群成员）与站点编号：配置检查要用。 */
function actEnv(ctx: ShellCtx) {
  const movers = new Set<string>(ctx.act.movers.map((m) => m.id));
  for (const h of ctx.act.herds ?? []) h.members.forEach((m, i) => movers.add(`${h.id}-${m.species}-${i}`));
  const sites = new Set(ctx.def.sites.map((x) => x.id));
  return { verses: ctx.act.verses, movers, siteOk: (id: string) => sites.has(id) || id === 'origin' };
}

/** 完整版 D：让出 + 分步两种写法。线上页面走 loaders.ts 按需载入；第 13 章老入口只带 dLite.ts（让出写法）。 */
export const templateD: Template<DConfig, DState> = {
  id: 'D',

  init(ctx, cfg) {
    const errs = checkDConfig(cfg, actEnv(ctx));
    if (errs.length) throw new Error(`模板 D 的配置不合法（第 ${ctx.def.id} 章幕 ${ctx.act.id}）：${errs.join('；')}`);
    return isSteps(cfg) ? { kind: 'steps', s: initSteps(cfg), goals: null } : initGive(ctx, cfg);
  },

  update(s, dt, ctx) {
    if (s.kind === 'steps') updateSteps(s.s, dt, ctx);
    else updateGive(s, dt, ctx);
  },

  pointer(s, ev: ShellPointer, ctx) {
    if (s.kind === 'steps') pointerSteps(s.s, ev, ctx);
    else pointerGive(s, ev, ctx);
  },

  done: (s) => (s.kind === 'steps' ? s.s.finished : s.finished),

  hotspots(s, ctx) {
    return s.kind === 'steps' ? hotspotsSteps(s.s, ctx) : hotspotsGive(s, ctx);
  },

  hint(s, ctx): ShellHint | null {
    return s.kind === 'steps' ? hintSteps(s.s) : hintGive(s, ctx);
  },

  draw(s, layer, ctx) {
    if (s.kind === 'steps') drawSteps(s.s, layer, ctx);
    else drawGive(s, layer, ctx);
  },

  prewarm(s, ctx) {
    if (s.kind !== 'steps') return prewarmGive(s, ctx);
    const next = s.s.cfg.next;
    if (!next) return [];
    return (s.goals ??= next.map((n) => { const p = ctx.site(n.at); return { x: p.x, y: p.y, zoom: n.zoom }; }));
  },

  validate(s, ctx) {
    return s.kind === 'steps' ? validateSteps(s.s, ctx) : validateGive(s, ctx);
  },

  snapshot(s) {
    return s.kind === 'steps' ? snapshotSteps(s.s) : snapshotGive(s);
  },
};
