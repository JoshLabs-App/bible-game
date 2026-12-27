import { Ch33ScriptureCardId, Ch33VoiceClipId, Ch33VoicePlayer } from '../audio/ch33VoicePlayer';
import {
  NarrationPlayer,
  NarrationSourceMode,
  NarrationStatus,
} from '../audio/narrationPlayer';
import { SoundEngine } from '../audio/soundEngine';
import { GenesisChapterPlan } from '../data/genesis50ChaptersPlan';
import { GenesisVerseItem } from '../data/genesisScriptureData';
import {
  BeatTransitionNarrative,
  FourDimBibleStudy,
  GuidedBeat,
} from '../data/guidedCreationChapters';
import { SinaiVoiceClip } from '../data/sinaiPrologueAudio';
import { SteleQuestItem, SteleQuestStore } from '../data/steleQuests';
import { SelectionBox } from '../engine/gameRenderer';
import { CameraState } from '../engine/isometric';
import { MacroRenderer } from '../engine/macroRenderer';
import { Ch33ShowcaseState, MacroWorld } from '../game/macroWorld';
import { GlobalAtlasView } from '../ui/globalAtlasView';
import { ICONS } from '../ui/icons';
import { getAppViewportSize, isMobileViewport as checkMobileViewport } from './viewport';

export type StudyDimKey = keyof FourDimBibleStudy;

export const ONLY_CH33_MODE =
  import.meta.env.MODE === 'ch33only' || import.meta.env.VITE_ONLY_CH33 === '1';

export const MIN_CONTINUOUS_ZOOM = 0.002; // 太空 3D 圆地球全景
export const MAX_CONTINUOUS_ZOOM = 2.2; // 地面草叶砂砾近景

export const STUDY_DIM_LABELS: Record<StudyDimKey, string> = {
  geoAndRelation: '秩序与关系',
  scriptureDetail: '经文细节',
  hebrewAndRedemption: '经文意义',
  worldHistorySync: '年代与背景',
};

export const sound = new SoundEngine();
export const world = new MacroWorld(sound);
export const steleStore = new SteleQuestStore();
world.scholarRankId = steleStore.getCurrentRank().id;
export const renderer = new MacroRenderer();

export const appEl = document.getElementById('app')!;
export const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
export const ctx = canvas.getContext('2d')!;
export const miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
export const mctx = miniCanvas.getContext('2d')!;
export const btnSound = document.getElementById('btn-sound')!;
export const dawnLink = document.getElementById('btn-jabbok-dawn');

const initialVp = getAppViewportSize(appEl);

export const cam: CameraState = {
  x: 0,
  y: 600,
  zoom: 0.96,
  viewportW: initialVp.width,
  viewportH: initialVp.height,
};

export const selBox: SelectionBox = {
  active: false,
  startX: 0,
  startY: 0,
  curX: 0,
  curY: 0,
};

export interface RuntimeState {
  camTarget: { x: number; y: number; zoom?: number } | null;
  smoothZoomGoal: number | null;
  zoomCursorAnchor: { sx: number; sy: number } | null;
  ch33ManualCameraOverride: boolean;
  ch33DragAccumPx: number;
  autoAdvanceMode: boolean;
  bannerTimer: number | null;
  guidedTransitionTimer: number | null;
  isCurtainActive: boolean;
  activeStudyDim: StudyDimKey;
  activeModalSteleId: string | null;
  lastSuccothEscortUiKey: string | null;
  lastCh33ShowcaseUiKey: string | null;
  lastCh33ActionsUiKey: string | null;
  activeSteleHubFilter: 'unanswered' | 'current' | 'solved';
  ch33NarratorSubtitle: string | null;
  ch33VoiceDucked: boolean;
  ch33FullReadActive: boolean;
  isSinaiVoicePlaying: boolean;
  sinaiRisingFireFired: boolean;
  sinaiClip01Done: boolean;
  startSuccothPlaytest: boolean;
  isDraggingMap: boolean;
  touchMode: 'none' | 'pan_or_tap' | 'pinch' | 'canvas_joy';
  joystickVec: { x: number; y: number };
  keysDown: Set<string>;
  globalAtlas: GlobalAtlasView | null;
  ch33Voice: Ch33VoicePlayer | null;
  narration: NarrationPlayer | null;
  ch33TopBarEl: HTMLElement | null;
  ch33BottomIslandEl: HTMLElement | null;
  ch33ScriptureCardEl: HTMLElement | null;
  ch33DialogueStageEl: HTMLElement | null;
}

export const rt: RuntimeState = {
  camTarget: null,
  smoothZoomGoal: null,
  zoomCursorAnchor: null,
  ch33ManualCameraOverride: false,
  ch33DragAccumPx: 0,
  autoAdvanceMode: false,
  bannerTimer: null,
  guidedTransitionTimer: null,
  isCurtainActive: false,
  activeStudyDim: 'geoAndRelation',
  activeModalSteleId: null,
  lastSuccothEscortUiKey: null,
  lastCh33ShowcaseUiKey: null,
  lastCh33ActionsUiKey: null,
  activeSteleHubFilter: 'unanswered',
  ch33NarratorSubtitle: null,
  ch33VoiceDucked: false,
  ch33FullReadActive: false,
  isSinaiVoicePlaying: false,
  sinaiRisingFireFired: false,
  sinaiClip01Done: false,
  startSuccothPlaytest: false,
  isDraggingMap: false,
  touchMode: 'none',
  joystickVec: { x: 0, y: 0 },
  keysDown: new Set<string>(),
  globalAtlas: null,
  ch33Voice: null,
  narration: null,
  ch33TopBarEl: null,
  ch33BottomIslandEl: null,
  ch33ScriptureCardEl: null,
  ch33DialogueStageEl: null,
};

export function isMobileViewport(): boolean {
  return checkMobileViewport(appEl);
}

export function markCh33ManualCameraOverride(): void {
  if (world.currentChapter !== 33) return;
  rt.ch33ManualCameraOverride = true;
  world.cancelCh33Act1IntroZoom();
}

export function resetCh33ManualCameraOverride(): void {
  rt.ch33ManualCameraOverride = false;
  rt.ch33DragAccumPx = 0;
}

export function refreshSoundIcons(): void {
  const iconHtml = sound.isEnabled() ? ICONS.soundOn : ICONS.soundOff;
  btnSound.innerHTML = iconHtml;
  const ch33SoundBtn = document.getElementById('ch33-btn-sound');
  if (ch33SoundBtn) ch33SoundBtn.innerHTML = iconHtml;
}

export interface AppActions {
  positionCh33DialogueStage: () => void;
  clearCh33DialogueStage: (fast?: boolean) => void;
  scheduleCh33DialogueFade: (delayMs?: number) => void;
  showCh33DialogueClip: (clipId: Ch33VoiceClipId) => void;
  positionCh33ScriptureCard: () => void;
  hideCh33ScriptureCard: (fast?: boolean) => void;
  showCh33ScriptureCard: (cardId: Ch33ScriptureCardId) => void;
  syncEraBgmTheme: () => void;
  hideVeoEpiphany: (immediate?: boolean) => void;
  playVeoEpiphany: (clipUrl: string, tag: string, caption: string, force?: boolean) => void;
  isIntroCinemaOpen: () => boolean;
  closeIntroCinema: () => void;
  openIntroCinema: (withSoundPreferred: boolean) => void;
  skipDirectlyToChapter33: () => void;
  stopSinaiVoice: () => void;
  playSinaiVoiceClip: (
    clipId: SinaiVoiceClip['id'],
    onComplete?: () => void,
    onMidTime?: (curSec: number) => void
  ) => void;
  clearGuidedTransitionTimer: () => void;
  cancelNarrativeCurtain: () => void;
  playNarrativeCurtain: (
    meta: BeatTransitionNarrative | undefined,
    onMidpointSwap: () => void,
    holdMs?: number,
    onAfterClose?: () => void
  ) => void;
  dismissNarrativeCurtainSmoothly: () => void;
  formatSec: (sec: number) => string;
  showBanner: (title: string, sub: string, durationMs?: number) => void;
  getGridCameraTarget: (gx: number, gy: number, z: number, mobile: boolean) => { x: number; y: number };
  focusCameraOnGrid: (gx: number, gy: number, smooth?: boolean, targetZoom?: number) => void;
  syncAllVoiceDucking: () => void;
  triggerSinaiSummitFireIfReady: () => void;
  refreshAudioPlayerButtons: (status: NarrationStatus, source: NarrationSourceMode) => void;
  enterGuidedBeatAndSync: (chapter: number, beatIndex: number, withBurst?: boolean) => void;
  advanceGuidedBeatOrReview: () => void;
  dispatchNextIncompleteGuidedTask: () => boolean;
  scrollBeatBannerIntoView: (beatId: string) => void;
  renderVerseListForChapter: (chapter: number) => void;
  highlightActiveVerseInScroll: (ch: number, v: number, item?: GenesisVerseItem) => void;
  getCumulativeVerseCountBefore: (chapter: number) => number;
  renderGuidedStepRibbon: (ch: number, beat: GuidedBeat) => void;
  refreshLiveVisionBanner: (ch: number, beat: GuidedBeat) => void;
  renderChronologyTimelineRibbon: (ch: number) => void;
  refreshUnifiedHud: () => void;
  renderSuccothEscortPanel: (hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>) => string;
  renderSuccothMobileActions: (hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>) => string;
  bindSuccothEscortActions: (container: HTMLElement) => void;
  setCh33ScriptureDrawerOpen: (open: boolean) => void;
  renderCh33ShowcaseActionsHtml: (state: Ch33ShowcaseState) => string;
  handleCh33ShowcaseAction: (act: string) => void;
  refreshCh33ShowcaseUi: (force?: boolean) => void;
  refreshSuccothEscortLiveStatus: () => void;
  skipCurrentSinaiClipIfAny: () => void;
  refreshMobileThumbBar: () => void;
  openMobileScrollSheet: () => void;
  closeMobileScrollSheet: () => void;
  getCurrentSceneStele: () => SteleQuestItem | undefined;
  refreshSteleTopBadge: () => void;
  refreshRevelationCardContent: () => void;
  openSteleCardModal: (steleId?: string) => void;
  closeRevelationCardModal: (resumeIfWaiting?: boolean) => void;
  teleportToStele: (stele: SteleQuestItem) => void;
  refreshSteleHubModal: () => void;
  openSteleHubModal: (filter?: 'unanswered' | 'current' | 'solved') => void;
  closeSteleHubModal: () => void;
  switchChapter: (chapter: number, verse?: number, autoPlay?: boolean, insideCurtain?: boolean) => void;
  openChoiceModal: (plan: GenesisChapterPlan) => void;
  openChapterReview: (chapter: number, opts?: { fromCompletion?: boolean }) => void;
  openChaptersDirectory: () => void;
  flyToZoomPreset: (targetZ: number, centerHero?: boolean) => void;
  openGlobalMapForCurrentEra: () => void;
  handleResize: () => void;
}

export const actions = {} as AppActions;
