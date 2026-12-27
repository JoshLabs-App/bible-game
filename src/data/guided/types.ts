export type CreationVisualStage =
  | 'sinai_prologue'
  | 'void_waters'
  | 'day1_light'
  | 'day2_sky'
  | 'day3_land_flora'
  | 'day4_luminaries'
  | 'day5_sea_birds'
  | 'day6_animals_human'
  | 'ch2_sabbath'
  | 'ch2_form_adam'
  | 'ch2_eden_rivers'
  | 'ch2_covenant_cmd'
  | 'ch2_name_animals'
  | 'ch2_build_eve'
  | 'ch33_reconcile'
  | 'scripture_journey';

export type TaskIconKind =
  | 'burning_bush'
  | 'spirit_ripple'
  | 'light_divide'
  | 'sky_vault'
  | 'land_rise'
  | 'seed_grass'
  | 'seed_grain'
  | 'seed_fruit'
  | 'luminary_sun'
  | 'luminary_moon'
  | 'sea_whale'
  | 'sky_birds'
  | 'land_beasts'
  | 'image_humans'
  | 'very_good'
  | 'sabbath_fire'
  | 'dust_breath'
  | 'eden_trees'
  | 'river_pishon_gold'
  | 'river_gihon'
  | 'river_tigris_euphrates'
  | 'tend_fruits'
  | 'covenant_boundary'
  | 'name_sheep'
  | 'name_lions'
  | 'sleep_eve'
  | 'family_ranks'
  | 'seven_bows'
  | 'blessing_flock'
  | 'succoth_booth'
  | 'silver_altar';

export interface FourDimBibleStudy {
  /** ① 地理秩序与人物/受造关系 */
  geoAndRelation: { title: string; body: string };
  /** ② 经文细节观察（防漏读） */
  scriptureDetail: { title: string; body: string };
  /** ③ 原文词义与新旧约救恩呼应 */
  hebrewAndRedemption: { title: string; body: string };
  /** ④ 同期世界与古代近东背景对照 */
  worldHistorySync: { title: string; body: string };
}

export interface SandtableTask {
  id: string;
  /** 底部《帝国时代》技能槽短标题 */
  label: string;
  /** 沙盘地面目标圈悬停/浮标提示 */
  mapPrompt: string;
  /** 2.5D 等轴测网格坐标 */
  gx: number;
  gy: number;
  iconKind: TaskIconKind;
  /** 完成后解锁并由原机实时语音朗读的经文区间 [startV, endV]；[0,0] 表示西奈序幕引火 */
  unlockVerses: [number, number];
  /** 完成时沙盘升起的金字成就飘字 */
  rewardToast: string;
}

export interface GuidedBeat {
  id: string;
  stepBadge: string;
  shortTab: string;
  title: string;
  startVerse: number;
  endVerse: number;
  visualStage: CreationVisualStage;
  cameraZoom: number;
  focusGrid: { gx: number; gy: number };
  /** 摩西站在西奈/异象中的历史追问（制造好奇心与悬念，告别枯燥点读） */
  mosesQuestion: string;
  /** 本幕破除的古埃及/美索不达米亚异教迷思标签 */
  mythBrokenTag: string;
  /** 底部操作引导说明 */
  guidedInstruction: string;
  /** 本幕在 2.5D 沙盘上的具体行动任务（1–4 个空间目标） */
  tasks: SandtableTask[];
  study: FourDimBibleStudy;
}

export interface ChapterReviewQuizItem {
  id: string;
  dimBadge: string;
  question: string;
  verseHint: string;
  options: Array<{
    label: string;
    isCorrect: boolean;
    explanation: string;
  }>;
}

export interface GuidedChapterScript {
  chapter: number;
  chapterTitle: string;
  chapterSubtitle: string;
  beats: GuidedBeat[];
  review: {
    title: string;
    subtitle: string;
    fourDimTakeaways: Array<{ badge: string; text: string }>;
    questions: ChapterReviewQuizItem[];
    nextChapterButtonLabel: string;
  };
}


/**
 * 每一幕（Beat）与跨章转场的「承上启下叙事帷幕」文案：
 * 彻底消除生硬跳切，用《创世记》“有晚上，有早晨”的庄严韵律串联西奈山、创世六日、第七日安息与伊甸园。
 */
export interface BeatTransitionNarrative {
  eyebrow: string;
  headline: string;
  bridge: string;
}
