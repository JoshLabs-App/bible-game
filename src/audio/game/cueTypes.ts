/**
 * 游戏声音系统 · 提示音名称与参数类型（纯类型与常量，Node 里可直接检查）。
 * 名称必须登记在 docs/audio/CUE_SHEET.md（scripts/audit-audio.mjs 校验）。
 * 红线：没有「神的声音」「天使的声音」类提示音；暴力与灾难只做风、水、火的低沉后果声。
 */

export const CUE_NAMES = [
  'drag_tension',
  'drag_release',
  'give_land',
  'wind_rise',
  'step',
  'sheep',
  'cattle',
  'camel',
  'donkey',
  'bell',
  'stone_place',
  'stone_stack',
  'water_pour',
  'well_water',
  'fire_crackle',
  'tent_pitch',
  'verse_card',
  'mark_left',
  'direction_light',
  'chapter_end',
] as const;
export type CueName = (typeof CUE_NAMES)[number];

export const AMBIENCE_NAMES = ['wilderness_wind', 'birds', 'night_insects', 'river', 'town_far'] as const;
export type AmbienceName = (typeof AMBIENCE_NAMES)[number];

export type ChannelName = 'sfx' | 'ambience' | 'music' | 'narration';
export const CHANNELS: readonly ChannelName[] = ['sfx', 'ambience', 'music', 'narration'];

export type GroundKind = 'dirt' | 'grass' | 'stone' | 'sand';
export type MarkKind = 'altar' | 'pillar' | 'trail';

/** 所有提示音共用的参数；没用到的字段被忽略。 */
export interface CueParams {
  /** 强度 0–1（拖拽张力、脚步速度、叫声大小……）。缺省 0.6。 */
  strength?: number;
  /** 音高微调，单位半音（可小数）。缺省 0。 */
  pitch?: number;
  /** 随机变化量 0–1。0 = 每次一样，1 = 变化最大。缺省 0.5。 */
  variation?: number;
  /** 固定随机种子（QA 复现用）。缺省每次不同。 */
  seed?: number;
  /** 持续时长（秒），只对风起、倒水、火苗等有时长的提示音生效。 */
  dur?: number;
  /** step：地面。 */
  ground?: GroundKind;
  /** step：哪只脚，0 或 1（左右脚音高略不同）。 */
  foot?: 0 | 1;
  /** mark_left：记号种类。 */
  kind?: MarkKind;
  /** direction_light：0 东、1 西、2 南、3 北。 */
  dir?: 0 | 1 | 2 | 3;
  /** direction_light：四向都亮齐时 true，多一个低沉的收束音。 */
  all?: boolean;
  /** stone_stack：垒到第几块（1 起）。 */
  count?: number;
  /** bell：晃几下（1–3）。 */
  swings?: number;
}

/** 提示音的运行时句柄：stop 立刻淡出；持续型提示音还有 update / duration=Infinity。 */
export interface CueHandle {
  /** 自开始起预计发声多少秒（持续型为 Infinity，直到 stop）。 */
  duration: number;
  /** 在 fade 秒内淡出并停掉所有振荡器和噪声源。 */
  stop(fade?: number): void;
  /** 仅持续型（drag_tension）：随时改强度。 */
  update?(p: CueParams): void;
}

export type CueChannel = 'sfx' | 'ambience';

export interface CueMeta {
  name: CueName;
  channel: CueChannel;
  /** 抢声优先级：越大越不容易被挤掉。 */
  priority: number;
  /** 同名提示音最小间隔（秒），挡住连点刷屏。 */
  minGap: number;
  /** 持续型（需要 hold / release）。 */
  sustained?: boolean;
}
