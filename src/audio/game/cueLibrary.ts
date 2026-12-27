/**
 * 提示音库登记表：名称 → 优先级、限速、合成函数。
 * playCue 只依赖 BaseAudioContext，GameAudio 与离线试听（OfflineAudioContext）共用。
 */
import { camel, cattle, donkey, sheep } from './cuesAnimals';
import { chapterEnd, directionLight, dragRelease, dragTension, giveLand, markLeft, verseCard, windRise } from './cuesAction';
import { bell, fireCrackle, step, stonePlace, stoneStack, tentPitch, waterPour, wellWater } from './cuesWorld';
import { CUE_TRIMS } from './cueTrims';
import type { CueHandle, CueMeta, CueName, CueParams } from './cueTypes';
import { mulberry32, type Rng } from './rng';
import { resolveParams, Voice, type Resolved } from './synth';

type Make = (v: Voice, r: Resolved) => CueHandle | void;

interface CueDef extends CueMeta {
  make: Make;
  /** 缺省强度。 */
  defStrength?: number;
}

const D = (name: CueName, priority: number, minGap: number, make: Make, extra: Partial<CueDef> = {}): [CueName, CueDef] => [
  name,
  { name, channel: 'sfx', priority, minGap, make, ...extra },
];

export const CUE_LIBRARY: Record<CueName, CueDef> = Object.fromEntries([
  D('drag_tension', 5, 0.2, dragTension, { sustained: true, defStrength: 0.3 }),
  D('drag_release', 6, 0.15, dragRelease),
  D('give_land', 9, 1, giveLand),
  D('wind_rise', 7, 2, windRise),
  D('step', 2, 0.07, step),
  D('sheep', 3, 0.5, sheep),
  D('cattle', 3, 0.8, cattle),
  D('camel', 3, 0.8, camel),
  D('donkey', 3, 0.8, donkey),
  D('bell', 3, 0.08, bell),
  D('stone_place', 5, 0.08, stonePlace),
  D('stone_stack', 5, 0.1, stoneStack),
  D('water_pour', 4, 0.3, waterPour),
  D('well_water', 4, 0.3, wellWater),
  D('fire_crackle', 4, 0.5, fireCrackle),
  D('tent_pitch', 5, 0.5, tentPitch),
  D('verse_card', 8, 0.6, verseCard),
  D('mark_left', 8, 0.6, markLeft),
  D('direction_light', 8, 0.1, directionLight),
  D('chapter_end', 10, 2, chapterEnd),
]) as Record<CueName, CueDef>;

export function cueMeta(name: CueName): CueMeta {
  const d = CUE_LIBRARY[name];
  return { name: d.name, channel: d.channel, priority: d.priority, minGap: d.minGap, sustained: d.sustained };
}

/** 在 ctx 的 t0 时刻起播一个提示音，接到 out。返回句柄（duration 供名额管理）。 */
export function playCue(
  name: CueName,
  ctx: BaseAudioContext,
  out: AudioNode,
  t0: number,
  params: CueParams = {},
  rng?: Rng,
): CueHandle {
  const def = CUE_LIBRARY[name];
  const r = rng ?? (params.seed !== undefined ? mulberry32(params.seed) : Math.random);
  const v = new Voice(ctx, out, t0, r, CUE_TRIMS[name]);
  const res = resolveParams(params, r, def.defStrength ?? 0.6, name === 'step' ? 0.35 : 0.6);
  const custom = def.make(v, res);
  return custom ?? v.handle();
}
