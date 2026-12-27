/**
 * 模板 A「走路迁徙」：点选队伍，沿经文记下的路一站一站带到目的地，地名按经文次序亮起，走完才出经文；走过的路留在地图上。
 * 两个变体（config.mode）：
 *   'route'（新）：按站走的路线，见 ./a/route.ts 与 docs/templates/a.md；
 *   'lines' 或不写（第 13 章幕 5「走遍这地」的最小实现，原样保留）：见 ./a/lines.ts。
 * 外壳只认这一个模板对象，按 config 分派给两个变体。
 */
import type { Template } from '../shell/types';
import { linesTemplate, type ALinesConfig, type ALinesState } from './a/lines';
import { routeTemplate, type AHow, type ARouteConfig, type ARouteState, type AStop } from './a/route';

export type { ALinesConfig, ARouteConfig, AHow, AStop };
export type AConfig = ALinesConfig | ARouteConfig;
export type AState = ALinesState | ARouteState;

const isRoute = (s: AState | AConfig): boolean => ('cfg' in s ? s.cfg : s).mode === 'route';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pick = (s: AState): Template<any, any> => (isRoute(s) ? routeTemplate : linesTemplate);

export const templateA: Template<AConfig, AState> = {
  id: 'A',
  init: (ctx, cfg) => (cfg.mode === 'route' ? routeTemplate.init(ctx, cfg) : linesTemplate.init(ctx, cfg as ALinesConfig)),
  update: (s, dt, ctx) => pick(s).update(s, dt, ctx),
  pointer: (s, ev, ctx) => pick(s).pointer(s, ev, ctx),
  done: (s) => pick(s).done(s),
  hotspots: (s, ctx) => pick(s).hotspots(s, ctx),
  draw: (s, layer, ctx) => pick(s).draw(s, layer, ctx),
  drawUnder: (s, layer, ctx) => pick(s).drawUnder?.(s, layer, ctx),
  hint: (s, ctx) => pick(s).hint?.(s, ctx) ?? null,
  validate: (s, ctx) => pick(s).validate(s, ctx),
  snapshot: (s) => pick(s).snapshot?.(s),
};
