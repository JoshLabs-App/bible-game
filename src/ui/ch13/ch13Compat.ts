/**
 * 第 13 章「旧形状」的只读视图：声音层（ch13Sound.ts）和旧名字的检查钩子（window.__ch13）按第 13 章专用引擎的 state 形状读状态，
 * 迁到外壳以后引擎是 ShellEngine + 模板 D / I / A；这里把外壳状态与模板快照翻译成旧形状（幕号 3/4/5、步骤名 give … end、marker、dirSeen、walk……）。
 * 只读、不改任何状态；声音层与检查钩子因此不用改读法。
 */
import type { Mover } from '../../engine/shell/mover';
import type { ShellEngine } from '../../game/shell/shell';

export type Ch13ActId = 3 | 4 | 5;
export interface Ch13Marker { mode: 'home' | 'drag' | 'back' | 'given'; x: number; y: number; strain: number; held: number; gaveAfter: number; landT: number; finger: { x: number; y: number } | null }
export interface Ch13LegacyState {
  act: Ch13ActId;
  step: string;
  time: number;
  marker: Ch13Marker;
  dirSeen: Record<'e' | 'w' | 's' | 'n', boolean>;
  abram: Mover;
  lot: Mover;
  herd: { m: Mover }[];
  camp: Mover[];
  walk: { line: number; p: number; auto: boolean; done: boolean[] };
  walked: number[];
}

const GIVEN: Ch13Marker = { mode: 'given', x: 0, y: 0, strain: 0, held: 0, gaveAfter: 0, landT: 99, finger: null };

export class Ch13Compat {
  constructor(private engine: ShellEngine) {}

  get camera() { return this.engine.camera; }
  get lockTries(): number { return this.engine.lockTries; }
  /** 旧页面每一幕都从头计时（幕 5 的三个模板幕连着计）：取界面幕时钟。 */
  get time(): number { return this.engine.groupTime; }

  /** 旧的步骤名：give / given / give_done / look / look_done / quad / quad_done / dust / dust_done / walk / walk_done / end。 */
  get step(): string {
    const e = this.engine, id = e.act.id;
    if (e.phase === 'end') return 'end';
    if (e.phase === 'between') return `${id}_done`;
    const st = (e.templateState() as { step?: string } | undefined)?.step;
    return st ?? id;
  }

  get state(): Ch13LegacyState {
    const e = this.engine;
    const id = e.act.id;
    const ts = e.templateState() as Record<string, unknown>;
    const all = e.moverList();
    const dirKeys = ['e', 'w', 's', 'n'] as const;
    const seenNow = (id === 'quad' ? ts.dirSeen : null) as Record<string, boolean> | null;
    const afterQuad = id === 'dust' || id === 'walk';
    const dirSeen = Object.fromEntries(dirKeys.map((k) => [k, afterQuad ? true : !!seenNow?.[k]])) as Ch13LegacyState['dirSeen'];
    const walkSnap = id === 'walk' ? (e.tpl.snapshot?.(ts) as { walk: Ch13LegacyState['walk']; walked: number[] }) : null;
    const marker = id === 'give' ? ({ ...(ts.marker as Ch13Marker) }) : { ...GIVEN };
    return {
      act: e.uiAct as Ch13ActId,
      step: this.step,
      time: this.time,
      marker,
      dirSeen,
      abram: e.movers.get('abram')!,
      lot: e.movers.get('lot')!,
      herd: all.filter((m) => m.id.startsWith('lot-')).map((m) => ({ m })),
      camp: all.filter((m) => m.id.startsWith('camp-')),
      walk: walkSnap ? walkSnap.walk : { line: 0, p: 0, auto: false, done: [false, false] },
      walked: walkSnap ? walkSnap.walked : [0, 0],
    };
  }
}
