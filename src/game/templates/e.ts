/**
 * 模板 E「数算与点验」：数字就是关卡——数不完的星、七只母羊羔、四百舍客勒银子、七十个人。
 * 四种做法由 config.kind 选：overflow 数不过来（15 数星、41 数粮）/ count 点数（21 七只羊羔、40 三根枝子、23 点验三处）/
 * rounds 按住分轮（23 称银、18 六次开口、32 九群点验、31 二十年）/ roll 点名册（46 七十人）。
 * 玩家的手先做，做完再出经文；做不到时画面静一下，直接出经文原句，不弹失败、不扣分、不重来；另一条路只能「摸到边」，不会开出另一个结局。
 * 人和牲畜只经外壳 Mover / Herd（本幕 movers / herds 声明），朝向只来自 facing.ts；模板只画亮区、路、标记，颜色全用令牌；点击区不小于 44px。
 * 配置字段、每个字段哪章用、做不到时的表现见 docs/templates/e.md。
 */
import type { DrawLayer, Hotspot, ShellCtx, ShellHint, ShellPointer, Template } from '../shell/types';
import { count, type CountState } from './e/count';
import { checkEConfig, type EConfig } from './e/config';
import { overflow, type OverflowState } from './e/overflow';
import { roll, type RollState } from './e/roll';
import { rounds, type RoundsState } from './e/rounds';

export type { EConfig, OverflowCfg, CountCfg, RoundsCfg, RollCfg } from './e/config';
export { checkEConfig, eMinSec, MIN_HIT } from './e/config';

export type EState = OverflowState | CountState | RoundsState | RollState;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const impl: Record<EState['k'], any> = { overflow, count, rounds, roll };
const of = (s: EState) => impl[s.k];

export const templateE: Template<EConfig, EState> = {
  id: 'E',
  init(ctx: ShellCtx, cfg: EConfig): EState {
    const bad = checkEConfig(cfg, ctx.act.verses);
    if (bad.length) throw new Error(`模板 E 配置不合法（幕 ${ctx.act.id}）：${bad.join('；')}`);
    return impl[cfg.kind].init(ctx, cfg);
  },
  update: (s, dt, ctx) => of(s).update(s, dt, ctx),
  pointer: (s: EState, ev: ShellPointer, ctx: ShellCtx) => of(s).pointer(s, ev, ctx),
  done: (s) => of(s).done(s),
  hotspots: (s, ctx): Hotspot[] => of(s).hotspots(s, ctx),
  hint: (s, ctx): ShellHint | null => of(s).hint(s, ctx),
  drawUnder: (s, layer: DrawLayer, ctx) => { of(s).drawUnder?.(s, layer, ctx); },
  draw: (s, layer: DrawLayer, ctx) => of(s).draw(s, layer, ctx),
  validate: (s, ctx): string[] => of(s).validate(s, ctx),
  snapshot: (s) => of(s).snapshot(s),
};
