/**
 * 各提示音的校准增益：用离线渲染把每个提示音（强度 0.6）的峰值拉到大致相同的响度后填入。
 * 校准方法见 docs/audio/CUE_SHEET.md「声音检查」一节。
 */
import type { CueName } from './cueTypes';

/** 整体补偿：手机扬声器小，离线校准后统一抬 3.5 dB（峰值仍在 -1 dBFS 以下，由总线软限幅保证）。 */
const MAKEUP = 1.5;

const BASE: Record<CueName, number> = {
  drag_tension: 1.0,
  drag_release: 1.35,
  give_land: 0.59,
  wind_rise: 1.55,
  step: 0.75,
  sheep: 1.0,
  cattle: 0.76,
  camel: 0.68,
  donkey: 1.6,
  bell: 1.3,
  stone_place: 1.45,
  stone_stack: 1.5,
  water_pour: 1.1,
  well_water: 1.1,
  fire_crackle: 1.2,
  tent_pitch: 0.75,
  verse_card: 1.7,
  mark_left: 1.0,
  direction_light: 1.0,
  chapter_end: 0.56,
};

export const CUE_TRIMS = Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, +(v * MAKEUP).toFixed(3)])) as Record<CueName, number>;
