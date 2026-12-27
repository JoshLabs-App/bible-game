import { SINAI_3D_LANDMARKS } from '../../assets/terrainPlates';
import { SiteMonumentKind } from '../../data/worldGeographyAndEras';
import { SuccothEscort } from '../succothEscort';

export const STORAGE_KEY_PROGRESS = 'genesis_sinai_aoe_v4_progress';

export const SINAI_ANCHOR_GRID = SINAI_3D_LANDMARKS.summitBushCenter;

export type SinaiProloguePhase =
  | 'unlit_foot'
  | 'foot_narrating'
  | 'summit_lit'
  | 'summit_dialogue'
  | 'prologue_done';

export const SINAI_SWITCHBACK_WAYPOINTS: ReadonlyArray<{ x: number; y: number }> =
  SINAI_3D_LANDMARKS.stairWaypoints.map((wp) => ({ x: wp.gx, y: wp.gy }));

export type Ch33RankGroup = 'rank1' | 'rank2' | 'rank3';
export type Ch33BowPhase = 'idle' | 'walking' | 'bowing';

export interface Ch33SpeechBubble {
  id: string;
  speaker: string;
  text: string;
  unitId?: string;
  gx: number;
  gy: number;
  life: number;
  maxLife: number;
  priority: number;
}

export interface Ch33SandFootprint {
  gx: number;
  gy: number;
  angle: number;
  isLeft: boolean;
  life: number;
  maxLife: number;
}

export type Ch33ShowcasePhase =
  | 'act1_arrange'
  | 'act1_bow'
  | 'act1_embrace'
  | 'act1_done'
  | 'act2_gift_herd'
  | 'act2_gift_word'
  | 'act2_escort_intro'
  | 'act2_escort_active'
  | 'act2_done'
  | 'act3_ford'
  | 'act3_silver'
  | 'act3_altar_stones'
  | 'act3_altar_name'
  | 'act3_done';

export interface Ch33ShowcaseState {
  actIndex: 0 | 1 | 2;
  actTitle: string;
  phase: Ch33ShowcasePhase;
  verseRef: string;
  subtitle: string;
  warningText: string;
  rankOrder: Ch33RankGroup[];
  bowCount: number;
  bowPhase: Ch33BowPhase;
  bowTargetStep: number;
  esauTension: number;
  embraceSeqPhase: 'none' | 'esau_run' | 'embracing' | 'family_bow' | 'done';
  giftPhase: 'herd' | 'word_choice' | 'accepted';
  escortHud: ReturnType<SuccothEscort['getHud']> | null;
  succothHouseBuilt: boolean;
  succothBoothsBuilt: boolean;
  fordWading: boolean;
  silverStep: number;
  silverPaid: number;
  silverRemaining: number;
  eastTentPitched: boolean;
  altarStoneStep: number;
  covenantEchoActive: boolean;
  chapterCompleted: boolean;
}

export interface FogRevealCircle {
  gx: number;
  gy: number;
  curR: number;
  r: number;
}

export interface SavedGenesisProgress {
  chapter: number;
  verse: number;
  guidedBeatIndex: number;
  guidedUnlockedBeats: Record<number, number>;
  unlockedVerseMax: Record<number, number>;
  completedTaskIds: string[];
  completedChapters: number[];
  builtSites: Record<string, SiteMonumentKind>;
}

