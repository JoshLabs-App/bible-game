import type { DiscoveryId } from '../../data/ch33GameStudy';

export type Ch33ActId =
  | 'dawn'
  | 'ranks'
  | 'bows'
  | 'blessing'
  | 'pace'
  | 'crossroads'
  | 'epilogue';

export type FamilyGroupId = 'maids' | 'leah' | 'rachel';
export type RankSlotId = 'front' | 'mid' | 'back';

export type PaceMode = 'rest' | 'slow' | 'rush';

export type TenderUnitId = 'joseph' | 'ewes' | 'calves';

export interface TenderUnitState {
  id: TenderUnitId;
  label: string;
  stamina: number; // 0..100
  lag: number; // 0..1 visual lag behind Jacob
  needsCare: boolean;
  carePulse: number;
}

export interface DialogueBubble {
  speaker: '雅各' | '以扫' | '旁白';
  side: 'left' | 'right' | 'center';
  verseRef: string;
  text: string;
  clipId?: string;
}

export interface ParticleFx {
  x: number; // 0..1 normalized viewport
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'dust' | 'gold' | 'shatter' | 'water' | 'ember' | 'tear';
}

export interface Ch33EngineEvents {
  onPlayVoice?: (clipId: string, queue?: string[]) => void;
  onStopVoice?: () => void;
  onPlaySfx?: (
    kind:
      | 'step_good'
      | 'step_limp'
      | 'bow'
      | 'shatter'
      | 'embrace'
      | 'chime'
      | 'warn'
      | 'bell'
      | 'sheep'
      | 'build_house'
      | 'build_booth'
      | 'water'
      | 'silver'
      | 'stone'
      | 'fire'
  ) => void;
  onVibrate?: (pattern: number | number[]) => void;
  onDiscoveryUnlocked?: (id: DiscoveryId) => void;
  onDialogueChange?: (entry: DialogueBubble | null) => void;
}

export interface Ch33GameState {
  act: Ch33ActId;
  time: number;
  shakeTime: number;
  shakePower: number;
  discoveries: Set<DiscoveryId>;
  dialogue: DialogueBubble | null;
  toastText: string;
  toastTimer: number;
  toastTone: 'neutral' | 'gold' | 'warn';
  particles: ParticleFx[];

  // Act 0: 毗努伊勒的黎明（32:30–31）
  dawnPhase: 'crouch' | 'risen' | 'horizon_dust';
  liftProgress: number; // 0..1
  sunrise: number; // 0..1
  horizonDust: number; // 0..1

  // Act 1: 排队的恐惧（33:1–2）
  ranksPhase: 'arrange' | 'compare' | 'settled';
  rankSlots: Record<RankSlotId, FamilyGroupId | null>;
  selectedGroup: FamilyGroupId | null;
  playerMatchedBible: boolean;
  playerSnapshot: Record<RankSlotId, FamilyGroupId | null> | null;
  dangerApproach: number; // 0..1

  // Act 2: 七次俯伏与一秒作废（33:3–7）
  bowsPhase: 'approach' | 'esau_run' | 'embrace' | 'family_bow' | 'done';
  jacobX: number; // 0..100
  jacobWalkCycle: number;
  limpPhase: number;
  isHoldingWalk: boolean;
  isHoldingBow: boolean;
  bowHoldProgress: number; // 0..1
  bowCount: number; // 0..7
  bowAnim: number; // 0..1 visual bow bend
  esauX: number; // 0..100
  esauTension: number; // 1 -> 0
  guardWarningTimer: number;
  shatterProgress: number; // 0..1
  embraceProgress: number; // 0..1
  countedVerbs: boolean[]; // 4 active actions of Esau
  familyBowIndex: number; // 0..3
  familyBowTimer: number;
  footprints: Array<{ x: number; y: number; alpha: number; isLimp: boolean }>;

  // Act 3: 把祝福还回去（33:8–11）
  blessingPhase: 'panim' | 'seal' | 'accepted';
  panimMatched: boolean;
  gen27Peeked: boolean;
  minhahTried: boolean;
  berakahAccepted: boolean;
  blessingGlow: number;

  // Act 4: 照着孩童和乳畜的脚力（33:12–16）
  pacePhase: 'intro' | 'herding' | 'guards_choice' | 'esau_depart';
  paceMode: PaceMode;
  caravanProgress: number; // 0..100
  esauRunnerProgress: number; // 0..115
  tenders: TenderUnitState[];
  herderCareAnim: number;
  haltedByStrain: boolean;
  guardsTriedAccept: boolean;
  departProgress: number; // 0..1

  // Act 5: 西珥、疏割与示剑的坛（33:16–20）
  crossroadsPhase: 'compass' | 'succoth' | 'ford' | 'scale' | 'altar' | 'altar_name';
  examinedSeir: boolean;
  examinedBethel: boolean;
  succothHouse: boolean;
  succothBooths: number; // 0..2
  fordProgress: number; // 0..1
  isHoldingFord: boolean;
  silverCount: number; // 0, 25, 50, 75, 100
  scaleTilt: number; // -1..1 physics angle
  scaleVel: number;
  altarStones: number; // 0..3
  altarFire: number; // 0..1
  altarNameWrong: string;

  // Epilogue
  epilogueReveal: number; // 0..1
  reflectionIndex: number; // 0..2
}

export const BOW_MARKERS = [24, 34, 44, 54, 64, 74, 84] as const;

export const ESAU_FOUR_VERBS = [
  { id: 0, label: '跑来迎接', verse: '以扫跑来迎接他' },
  { id: 1, label: '抱住颈项', verse: '将他抱住，又搂着他的颈项' },
  { id: 2, label: '与他亲嘴', verse: '与他亲嘴' },
  { id: 3, label: '两人哭了', verse: '两个人就哭了' },
] as const;
