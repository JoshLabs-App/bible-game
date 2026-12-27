import { Ch33ScriptureCardId, Ch33VoiceClipId, Ch33VoicePlayOptions } from '../audio/ch33VoicePlayer';
import { SoundEngine } from '../audio/soundEngine';
import { HistoricalCaravanRoute } from '../data/ancientRoadsKm';
import { ChapterVerseAnchor, GenesisChapterPlan } from '../data/genesis50ChaptersPlan';
import { CreationVisualStage, SandtableTask } from '../data/guidedCreationChapters';
import { ScholarRankMeta } from '../data/steleQuests';
import { buildRealisticMiddleEastMap, MACRO_MAP_SIZE, SiteMonumentKind } from '../data/worldGeographyAndEras';
import { FloatingEffect, ResourceNode, TileTerrain, Unit } from '../types';
import { SuccothEscort } from './succothEscort';
import { macroCh33ActionsAndCanvasMethods } from './macroWorld/ch33ActionsAndCanvas';
import { macroCh33ShowcaseStateMethods } from './macroWorld/ch33ShowcaseStateAndBows';
import { macroCh33SpawnMethods } from './macroWorld/ch33Spawn';
import { macroCh33UpdateMethods } from './macroWorld/ch33Update';
import { macroChapterAndUnitsMethods } from './macroWorld/chapterAndUnits';
import { macroCheckpointsAndMarchMethods } from './macroWorld/checkpointsAndMarch';
import { macroFrameUpdateMethods } from './macroWorld/frameUpdate';
import { macroGuidedEnvAndSpawnMethods } from './macroWorld/guidedEnvironmentAndSpawn';
import { macroGuidedTaskActionsMethods } from './macroWorld/guidedTaskActions';
import { macroPersistenceAndFogMethods } from './macroWorld/persistenceAndFog';
import {
  type Ch33BowPhase,
  type Ch33RankGroup,
  type Ch33SandFootprint,
  type Ch33ShowcasePhase,
  type Ch33ShowcaseState,
  type Ch33SpeechBubble,
  type FogRevealCircle,
  type SavedGenesisProgress,
  SINAI_ANCHOR_GRID,
  type SinaiProloguePhase,
} from './macroWorld/types';

export { SINAI_ANCHOR_GRID };
export type {
  Ch33BowPhase,
  Ch33RankGroup,
  Ch33SandFootprint,
  Ch33ShowcasePhase,
  Ch33ShowcaseState,
  Ch33SpeechBubble,
  FogRevealCircle,
  SavedGenesisProgress,
  SinaiProloguePhase,
};

const macroWorldMethods = {
  ...macroPersistenceAndFogMethods,
  ...macroCh33SpawnMethods,
  ...macroGuidedEnvAndSpawnMethods,
  ...macroCh33ShowcaseStateMethods,
  ...macroCh33ActionsAndCanvasMethods,
  ...macroGuidedTaskActionsMethods,
  ...macroChapterAndUnitsMethods,
  ...macroCheckpointsAndMarchMethods,
  ...macroCh33UpdateMethods,
  ...macroFrameUpdateMethods,
};

type MacroWorldMethods = typeof macroWorldMethods;
export interface MacroWorld extends MacroWorldMethods {}

export class MacroWorld {
  public readonly mapSize = MACRO_MAP_SIZE;
  public terrains: TileTerrain[][];
  public nodes: ResourceNode[];
  public units: Unit[] = [];
  public effects: FloatingEffect[] = [];

  public currentChapter = 1;
  public currentVerse = 1;
  public activeSiteId = 'horeb';
  public activeCaravanRoute: HistoricalCaravanRoute | null = null;
  public activeAnchor: ChapterVerseAnchor | null = null;
  public weather: 'clear' | 'flood' | 'sodom_fire' | 'starry_covenant' | 'famine' = 'clear';
  public floodLevel = 0;
  public timeSec = 0;

  /** 第 1–2 章「西奈山摩西追火勘探」核心状态 */
  public guidedBeatIndex = 0;
  public guidedUnlockedBeats: Record<number, number> = { 1: 0, 2: 0 };
  public unlockedVerseMax: Record<number, number> = { 1: 0, 2: 0 };
  public completedTaskIds: Set<string> = new Set();
  public activePendingTaskId: string | null = null;
  public pendingTaskTimer = 0;

  public creationStage: CreationVisualStage | null = 'sinai_prologue';
  /** 西奈山序幕专属：直立大山山巅延时降火与剧情阶段 */
  public sinaiPhase: SinaiProloguePhase = 'unlit_foot';
  public sinaiFireProgress = 0;
  public sinaiFireTarget = 0;
  public sinaiBeamProgress = 0;
  public sinaiHolyGround = false;
  public sinaiSpeaker = '';
  public sinaiSubtitle = '';
  /** 头一日圣光渐次铺展进度 (0..1) */
  public day1LightProgress = 0;
  /** 第二日穹苍云层渐次升起进度 (0..1) */
  public day2SkyProgress = 0;
  /** 第三日旱地隆起进度 (0..1) */
  public landRevealProgress = 0;
  /** 第三日三阶植被生长状态：0=初露荒地, 1=嫩青草, 2=结子麦蔬沃土, 3=包核果林与森林全开 */
  public ch1FloraStage: 0 | 1 | 2 | 3 = 0;
  public prevFloraStage: 0 | 1 | 2 | 3 = 0;
  public floraOrigin: { gx: number; gy: number } = { gx: 51, gy: 21 };
  public floraWaveRadius = 999;
  public ch1Day4SunLit = false;
  public ch1Day4StarsLit = false;
  public ch1Day5SeaLit = false;
  public ch1Day5BirdsLit = false;

  /** 第 2 章伊甸四河矿藏与百兽起名专属细节状态 */
  public havilahGemsRevealed = false;
  public revealedRiverIds: Set<number> = new Set(); // 0=比逊, 1=基训, 2=希底结, 3=伯拉
  public riverFlowProgress: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  public adamLonelyRealized = false;

  /** 第 33 章互动状态：七次俯伏、兄弟相见、护送和筑坛。 */
  public ch33BowCount = 0; // 0..7
  public ch33BowPhase: Ch33BowPhase = 'idle';
  public ch33BowTargetStep = 0;
  public ch33BowPhaseTimer = 0;
  public ch33BowFootprintTimer = 0;
  public ch33BowFootprintLeft = false;
  public ch33Act1IntroTimer = 0;
  public ch33Act1IntroZoomDone = false;
  public ch33SpeechBubbles: Ch33SpeechBubble[] = [];
  public ch33SandFootprints: Ch33SandFootprint[] = [];
  public ch33BowAnimActive = false;
  public ch33BowStepTimer = 0;
  public ch33EsauTension = 1.0; // 1.0=相见前的紧张 -> 0.0=跑来拥抱
  public ch33EmbraceBubbleTimer = 0;
  public succothEscort: SuccothEscort | null = null;
  public succothPlaytest = false;

  public get isSuccothPlaytest(): boolean {
    return this.succothPlaytest;
  }
  public get hasSuccothEscort(): boolean {
    return this.succothEscort !== null;
  }
  public ch33SilverPieces = 100; // 一百块银子（Qesitah · 创 33:19）
  public ch33LandPurchased = false;
  public ch33GuidedBuildSiteId: 'succoth' | 'shechem' | null = null;
  public ch33GuidedBuildProgress = 0;
  public ch33PendingBuildTask: SandtableTask | null = null;
  public ch33RankOrder: Ch33RankGroup[] = [];
  public ch33WarningText = '';
  public ch33WarningTimer = 0;
  public ch33ArrangeResetTimer = 0;
  public ch33EmbraceSeqPhase: 'none' | 'esau_run' | 'embracing' | 'family_bow' | 'done' = 'none';
  public ch33EmbraceSeqTimer = 0;
  public ch33EmbraceTotalTimer = 0;
  public ch33FamilyBowStage: 0 | 1 | 2 | 3 = 0;
  public ch33FamilyBowStageTimer = 0;
  public ch33GiftPhase: 'herd' | 'word_choice' | 'accepted' = 'herd';
  public ch33SuccothHouseBuilt = false;
  public ch33SuccothBoothsBuilt = false;
  public ch33FordWading = false;
  public ch33FordTimer = 0;
  public ch33FordStage: 'none' | 'wading' | 'marching_shechem' = 'none';
  public ch33SilverStep = 0; // 0..3 -> 0, 25, 50, 100 块银子
  public ch33EastTentPitched = false;
  public ch33AltarStoneStep = 0; // 0..3 垒石层数
  public ch33CovenantEchoTimer = 0;
  public cameraShakeTimer = 0;
  public cameraShakeIntensity = 0;
  public livestockSoundTimer = 3.2;

  /** 2.5D 战争迷雾已点亮区域（第 1–2 章随摩西与圣火探索渐进推开黑雾） */
  public revealedFogZones: FogRevealCircle[] = [];

  /** 转场圣光轻柔呼吸计时 (1 -> 0) */
  public stageFlashAlpha = 0;
  public beatReadyForNext = false;
  /** 当前幕的真人圣言朗读是否已从容读毕（未读毕前绝不弹出催促跳幕按钮） */
  public beatNarrationDone = false;

  /** 已永久修筑落成的圣约纪念地标（跨章节保留在中东大沙盘上） */
  public builtSites: Record<string, SiteMonumentKind> = {};
  public completedChapters: Set<number> = new Set();

  /** 常规章节（3–50 章）互动检查点状态 */
  public checkpointPending = false;
  public checkpointResolved = false;
  public activeBuildSiteId: string | null = null;
  public activeBuildProgress = 0;
  public activeMarchTargetSiteId: string | null = null;

  public selectedUnitIds: Set<string> = new Set();
  public hoveredSiteId: string | null = null;
  public hoveredTaskId: string | null = null;
  public hoveredSteleId: string | null = null;
  public scholarRankId: ScholarRankMeta['id'] = 'shepherd';

  public sound: SoundEngine;
  public uidSeq = 1;

  public onCheckpointCompleted: ((chapter: number) => void) | null = null;
  public onOpenChoiceModal: ((plan: GenesisChapterPlan) => void) | null = null;
  public onBannerToast: ((title: string, sub: string) => void) | null = null;
  public onFocusCameraToGrid: ((gx: number, gy: number, smooth?: boolean, zoom?: number, isContinuousFollow?: boolean) => void) | null = null;

  public ch33EscortStrainVoicePlayed = false;
  public onCh33VoiceEvent: ((clipId: Ch33VoiceClipId, opts?: Ch33VoicePlayOptions) => void) | null = null;
  public onCh33VoiceStop: ((immediate?: boolean) => void) | null = null;
  public onCh33ScriptureCard: ((cardId: Ch33ScriptureCardId) => void) | null = null;
  public isCh33VoiceClipActive: ((clipId: Ch33VoiceClipId) => boolean) | null = null;

  public onTaskDispatched: ((chapter: number, task: SandtableTask) => void) | null = null;

  /** 当摩西在沙盘上完成某个空间任务时回调，解锁对应经文并启动实时语音伴读 */
  public onTaskCompleted:
    | ((
        chapter: number,
        task: SandtableTask,
        allBeatTasksDone: boolean
      ) => void)
    | null = null;

  constructor(sound: SoundEngine) {
    this.sound = sound;
    const built = buildRealisticMiddleEastMap();
    this.terrains = built.terrains;
    this.nodes = built.nodes;
    this.loadSavedState();
  }

}

Object.assign(MacroWorld.prototype, macroWorldMethods);
