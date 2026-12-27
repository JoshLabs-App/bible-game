/**
 * 圣经真实地理沙盘 · 卡带数据层（通用）
 *
 * 数据来源：「看到3D圣经世界」项目 src/cartridges/** 的章节卡带，
 * 经 scripts/convert-cartridges.mjs 批量导出为 JSON 快照（src/data/geography/cartridges/*.json）。
 *
 * 本模块只做三件事：
 * 1. 声明卡带 JSON 的类型化结构；
 * 2. 建立「章节 id → 快照」的静态注册表（Vite 可静态分析，避免动态 import 警告）；
 * 3. 提供衣冠时代常量与精灵路径改写（3D 项目 /sprites/x → 本项目 /sprites/atlas/x 或复用本项目已有精灵）。
 *
 * 门禁约束（见 AGENTS.md 六道门禁）：
 * - 时代衣冠由卡带自带的 eraStage 决定，不得跨时代挪用人物精灵；
 * - 创世记 1 章（creation）属未受造/受造期，不得出现任何人类立牌。
 */

export type Certainty = 'certain' | 'mainstream' | 'debated';

/** 卡带自带的衣冠时代标识，与 3D 项目 ClothingEraStage 一一对应。 */
export type ClothingEraStage =
  | 'stage0_eden'
  | 'stage1_skins'
  | 'stage2_patriarch_wool'
  | 'stage3_joseph_egypt'
  | 'stage3b_exodus_bronze'
  | 'stage3c_iron_kingdom'
  | 'stage3d_exile_babylon'
  | 'stage3e_persian_return'
  | 'stage4_galilee_first_century'
  | 'stage4b_jerusalem_temple'
  | 'stage5_greco_roman_acts';

export interface CartridgeLandmark {
  id: string;
  name: string;
  hebrewSub: string;
  wx: number;
  wz: number;
  elevationMeters: number;
  certainty: Certainty;
  modernSite: string;
  summary: string;
  biblicalAnchor: string;
  /** 显式水域标记（河谷旱地不算水域，见转换器 WATER_LANDMARK_IDS） */
  isWater: boolean;
  /** 真实纬度（null = 该地标无真实地理，如创世记 1 章受造之时） */
  lat: number | null;
  /** 真实经度 */
  lon: number | null;
}

export interface CartridgeAct {
  id: string;
  index: number;
  shortLabel: string;
  title: string;
  versesLabel: string;
  startVerse: number;
  endVerse: number;
  landmarkId: string;
  tagline: string;
  interactive: { kind: string; promptTitle: string; promptHint: string } | null;
}

export interface CartridgeVerse {
  verse: number;
  startSec: number;
  endSec: number;
  text: string;
  actId: string;
  landmarkId: string;
  sceneFact: string;
  routeProgress: number;
}

export interface CartridgeStudyCard {
  id: string;
  category: 'geo' | 'hebrew' | 'artifact' | 'world';
  categoryLabel: string;
  title: string;
  verses: string;
  certainty: Certainty;
  hebrewTerm: string | null;
  hebrewTranslit: string | null;
  hebrewMeaning: string | null;
  oneLineInsight: string;
  detail: string;
  crossRef: string;
  focusLandmarkId: string;
}

export interface CartridgeActor {
  id: string;
  label: string;
  personId: string | null;
  lifeStage: string | null;
  spriteUrl: string;
  x: number;
  z: number;
  size: number;
  visible: boolean;
  flipX: boolean;
}

export interface CartridgeProp {
  id: string;
  kind: string;
  spriteUrl: string | null;
  x: number;
  z: number;
  size: number;
}

export interface CartridgeHerd {
  spriteUrl: string;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  count: number;
  size: number;
}

export interface CartridgeStage {
  id: string;
  actors: CartridgeActor[];
  props: CartridgeProp[];
  herds: CartridgeHerd[];
}

export interface Cartridge {
  id: string;
  sceneId: string;
  bookId: string;
  bookName: string;
  chapter: number;
  title: string;
  subtitle: string;
  chapterTitle: string;
  eraStage: ClothingEraStage;
  bigIdea: string;
  audioUrl: string;
  durationSec: number;
  returnLatLon: readonly [number, number];
  landmarks: CartridgeLandmark[];
  acts: CartridgeAct[];
  verses: CartridgeVerse[];
  studyCards: CartridgeStudyCard[];
  stage: CartridgeStage | null;
  routes: { main: ReadonlyArray<readonly [number, number]>; secondary: ReadonlyArray<readonly [number, number]> };
}

/* eslint-disable @typescript-eslint/consistent-type-imports */
import creation from './cartridges/creation.json';
import ch27 from './cartridges/ch27.json';
import ch33 from './cartridges/ch33.json';
import moriah from './cartridges/moriah.json';
import exodus from './cartridges/exodus.json';
import temple from './cartridges/temple.json';
import carmel from './cartridges/carmel.json';
import galilee from './cartridges/galilee.json';
import calvary from './cartridges/calvary.json';
import athens from './cartridges/athens.json';
import patmos from './cartridges/patmos.json';

export const CARTRIDGES: readonly Cartridge[] = [
  creation, ch27, ch33, moriah, exodus, temple, carmel, galilee, calvary, athens, patmos,
] as unknown as readonly Cartridge[];

export const CARTRIDGE_IDS = CARTRIDGES.map((c) => c.id);

export function getCartridge(id: string): Cartridge | null {
  return CARTRIDGES.find((c) => c.id === id) ?? null;
}

/** 考古确定性标签与配色（与创 33 章沙盘保持一致的语义）。 */
export const CERTAINTY_LABEL: Record<Certainty, string> = {
  certain: '确定',
  mainstream: '主流',
  debated: '存疑',
};

export const CERTAINTY_COLOR: Record<Certainty, string> = {
  certain: '#4ade80',
  mainstream: '#fbbf24',
  debated: '#f87171',
};

/**
 * 时代衣冠说明（侧栏展示用）。卡带的 eraStage 是唯一权威，不得手工改写。
 */
export const ERA_LABEL: Record<ClothingEraStage, string> = {
  stage0_eden: '未堕落始祖 · 晨光枝叶遮映',
  stage1_skins: '洪水前后 · 粗糙兽皮衣',
  stage2_patriarch_wool: '列祖半游牧 · 天然羊毛条纹袍',
  stage3_joseph_egypt: '埃及王朝 · 细白麻衣与金链',
  stage3b_exodus_bronze: '出埃及 · 中青铜时代皮布甲与铜器',
  stage3c_iron_kingdom: '铁器王国 · 亚麻长袍与王冠',
  stage3d_exile_babylon: '巴比伦时期 · 华服',
  stage3e_persian_return: '波斯归回期 · 华服',
  stage4_galilee_first_century: '加利利第一世纪 · 亚麻长袍',
  stage4b_jerusalem_temple: '耶路撒冷圣殿期 · 祭司礼服',
  stage5_greco_roman_acts: '希腊罗马时期 · 城邦市民装束',
};

/**
 * 本项目自有精灵（门禁已审），卡带引用时优先复用，避免重复下载高清位图。
 */
const LOCAL_SPRITE_ALIASES: Record<string, string> = {
  '/sprites/camel.webp': '/sprites/camel.webp',
  '/sprites/esau.webp': '/sprites/esau.webp',
  '/sprites/matriarch.webp': '/sprites/matriarch.webp',
  '/sprites/patriarch.webp': '/sprites/patriarch.webp',
  '/sprites/sheep.webp': '/sprites/sheep.webp',
};

/**
 * 把卡带的精灵路径改写为本项目可访问路径。
 * - 本项目已有同名单精灵 → 直接复用（门禁已审版本）
 * - 否则 → 指向 public/sprites/atlas/ 下的迁移副本
 */
export function resolveAtlasSprite(url: string | null): string | null {
  if (!url) return null;
  const alias = LOCAL_SPRITE_ALIASES[url];
  if (alias) return alias;
  return url.replace(/^\/sprites\//, '/sprites/atlas/');
}
