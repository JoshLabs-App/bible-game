/**
 * 声音状态：总开关、总音量、四类通道音量；存取 localStorage（键 bibgame_audio_v1）。
 * 纯函数，不碰 AudioContext，Node 里可测。
 */
import { CHANNELS, type ChannelName } from './cueTypes';
import { clamp01 } from './rng';

export const AUDIO_STORAGE_KEY = 'bibgame_audio_v1';

export interface AudioState {
  v: 1;
  /** 总开关：false 时不创建任何节点、不发声。 */
  enabled: boolean;
  /** 总音量 0–1。 */
  master: number;
  /** 四类通道各自的音量 0–1。 */
  volumes: Record<ChannelName, number>;
  /** 朗读通道开关（默认关，由下一阶段决定）。 */
  narrationOn: boolean;
}

export function defaultState(): AudioState {
  return {
    v: 1,
    enabled: true,
    master: 0.8,
    // 音乐默认较轻；朗读通道音量只在 narrationOn 时生效
    volumes: { sfx: 0.9, ambience: 0.6, music: 0.3, narration: 1 },
    narrationOn: false,
  };
}

/** 把任意读出来的东西洗成合法状态（坏数据回落默认值）。 */
export function sanitizeState(raw: unknown): AudioState {
  const d = defaultState();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1) return d;
  const num = (x: unknown, fb: number) => (typeof x === 'number' && Number.isFinite(x) ? clamp01(x) : fb);
  const vols = (r.volumes && typeof r.volumes === 'object' ? r.volumes : {}) as Record<string, unknown>;
  const volumes = { ...d.volumes };
  for (const ch of CHANNELS) volumes[ch] = num(vols[ch], d.volumes[ch]);
  return {
    v: 1,
    enabled: typeof r.enabled === 'boolean' ? r.enabled : d.enabled,
    master: num(r.master, d.master),
    volumes,
    narrationOn: typeof r.narrationOn === 'boolean' ? r.narrationOn : d.narrationOn,
  };
}

export interface KeyValueStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function loadState(storage: KeyValueStorage | null | undefined): AudioState {
  if (!storage) return defaultState();
  try {
    const s = storage.getItem(AUDIO_STORAGE_KEY);
    return s ? sanitizeState(JSON.parse(s)) : defaultState();
  } catch {
    return defaultState();
  }
}

export function saveState(storage: KeyValueStorage | null | undefined, st: AudioState): void {
  if (!storage) return;
  try {
    storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(st));
  } catch {
    // 隐私模式 / 配额满：忽略，本次会话照常
  }
}

/** 压低方案：朗读开始时音乐与环境声自动压低。 */
export type DuckMode = 'none' | 'narration' | 'reading';

export function duckFactors(mode: DuckMode): Record<ChannelName, number> {
  switch (mode) {
    case 'narration': // 游戏内朗读：音乐、环境声退后，音效略收
      return { sfx: 0.7, ambience: 0.4, music: 0.3, narration: 1 };
    case 'reading': // 读经页播放真人读经（askbible:reading-audio）：沿用读经页约定
      return { sfx: 0.16, ambience: 0.2, music: 0.12, narration: 1 };
    default:
      return { sfx: 1, ambience: 1, music: 1, narration: 1 };
  }
}

/** 某通道最终增益 = 总音量 × 通道音量 × 压低系数；总开关关或朗读关时为 0。 */
export function channelGain(st: AudioState, ch: ChannelName, duck: DuckMode): number {
  if (!st.enabled) return 0;
  if (ch === 'narration' && !st.narrationOn) return 0;
  return clamp01(st.master) * clamp01(st.volumes[ch]) * duckFactors(duck)[ch];
}
