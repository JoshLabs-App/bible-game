/**
 * 模板 D「让出」写法的完整实现（第 13 章幕 3）：从 d.ts 拆出来，让第 13 章老入口只带这一块（dLite.ts），分步写法（d/steps.ts）走按需载入。
 * 这里不许引入 d/steps、d/types 的运行时代码（types 只能 import type），否则老入口体积会涨。
 */
import type { CameraGoal } from '../../../engine/shell/camera';
import type { DrawLayer, ShellCtx, ShellHint, ShellPointer } from '../../shell/types';
import { moverHotspots, Timers } from '../shared';
import { GiveMachine } from './give';
import type { DGiveConfig } from './types';

export interface DGiveState {
  kind: 'give';
  cfg: DGiveConfig;
  t: number;
  timers: Timers;
  gm: GiveMachine;
  delivered: boolean;
  finished: boolean;
  goals: CameraGoal[] | null;
  /** 第 13 章页面与 QA 钩子按旧形状读这三项（ch13Compat / ch13Qa）：名字与含义不能变，只能加。 */
  readonly step: 'give' | 'given';
  readonly marker: GiveMachine['marker'];
}
export function initGive(ctx: ShellCtx, cfg: DGiveConfig): DGiveState {
  const s = {
    kind: 'give', cfg, t: 0, timers: new Timers(), delivered: false, finished: false, goals: null,
    get step() { return this.delivered ? 'given' : 'give'; },
    get marker() { return this.gm.marker; },
  } as DGiveState;
  s.gm = new GiveMachine({ from: { mover: cfg.giver }, to: { mover: cfg.receiver }, homeUp: cfg.homeUp, label: cfg.label, givenLabel: cfg.givenLabel }, {
    onGrab: () => {},
    onBounce: () => {},
    onDeliver: () => {
      s.delivered = true;
      for (const b of cfg.beats) {
        if (b.after <= 0) ctx.reveal(b.verse);
        else s.timers.after(s.t, b.after, () => ctx.reveal(b.verse));
      }
      s.timers.after(s.t, cfg.doneAfter, () => { s.finished = true; });
    },
  }, ctx);
  return s;
}

export function validateGive(s: DGiveState, ctx: ShellCtx): string[] {
  const bad = s.gm.validate(ctx);
  const m = s.gm.marker, cfg = s.cfg;
  if (!Number.isFinite(s.t)) bad.push(`time 不是有限数字：${s.t}`);
  if (s.t < 0) bad.push(`游戏时间为负：${s.t}`);
  if (!s.delivered && m.mode === 'given') bad.push('还在让出，标记却已是「交出」');
  if (s.delivered && m.mode !== 'given') bad.push(`让出已完成，标记却是 ${m.mode}`);
  const first = cfg.beats[0]?.verse;
  if (s.delivered && first !== undefined && !ctx.verses.includes(first)) bad.push(`交出了却没有出现第 ${first} 节经文`);
  if (!s.delivered && ctx.verses.length > 0 && !ctx.act.verses.every((v) => !ctx.verses.includes(v))) bad.push(`让出前就有经文：${ctx.verses.join(',')}`);
  if (s.finished && !s.delivered) bad.push('没有交出，本幕却已做完');
  for (const t of s.timers.list) { if (!Number.isFinite(t.at)) bad.push(`计时器时间不是有限数字：${t.at}`); else if (t.at > s.t + 120) bad.push(`计时器排在 ${(t.at - s.t).toFixed(0)} 秒以后（异常远）`); }
  return bad;
}


export function updateGive(s: DGiveState, dt: number, ctx: ShellCtx): void {
  s.t += dt;
  s.timers.run(s.t);
  s.gm.update(dt, ctx);
}

export function hotspotsGive(s: DGiveState, ctx: ShellCtx) {
  return [...moverHotspots(ctx, [s.cfg.giver, s.cfg.receiver]), s.gm.hotspot(ctx)];
}

export function hintGive(s: DGiveState, ctx: ShellCtx): ShellHint | null {
  const H = (text: string, tone: ShellHint['tone'] = 'normal'): ShellHint => ({ text, button: null, chips: null, tone });
  if (s.delivered) return null;
  const m = s.gm.marker;
  if (m.mode === 'drag' && s.gm.fingerOnTarget(ctx)) return H(s.cfg.hints.onTarget, 'strain');
  return m.mode === 'drag' && m.strain > 0.35 ? H(s.cfg.hints.heavy, 'strain') : H(s.cfg.hints.idle);
}

export const pointerGive = (s: DGiveState, ev: ShellPointer, ctx: ShellCtx): void => s.gm.pointer(ev, ctx);
export const drawGive = (s: DGiveState, layer: DrawLayer, ctx: ShellCtx): void => s.gm.draw(layer, ctx, true);

export function prewarmGive(s: DGiveState, ctx: ShellCtx): CameraGoal[] {
  const next = s.cfg.next;
  if (!next) return [];
  return (s.goals ??= next.map((n) => { const p = ctx.site(n.at); return { x: p.x, y: p.y, zoom: n.zoom }; }));
}

export const snapshotGive = (s: DGiveState): Record<string, unknown> => ({ step: s.delivered ? 'given' : 'give', t: s.t, marker: { ...s.gm.marker }, pointer: s.gm.ptr ? s.gm.ptr.id : null, timers: s.timers.list.map((x) => x.at) });
