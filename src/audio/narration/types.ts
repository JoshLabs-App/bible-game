import type { GenesisVerseItem } from '../../data/genesisScriptureData';

export type NarrationStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'checkpoint_wait'
  | 'beat_ready';

/**
 * askbible: 01AskBible 真人朗读原声（默认！采用高精度句末提前静音包络收尾，保留真人浑厚情感且消除下句串音）
 * tts: 本机离线实时语音（备用，可一键切换）
 */
export type NarrationSourceMode = 'askbible' | 'tts';

export interface NarrationCallbacks {
  onVerseChange: (chapter: number, verse: number, item: GenesisVerseItem) => void;
  onStatusChange: (status: NarrationStatus, source: NarrationSourceMode) => void;
  onTimeProgress: (currentSec: number, durationSec: number) => void;
  /** 常规章节（3–50章）检查点：返回 true 表示停下等待玩家互动 */
  shouldPauseAtCheckpoint: (chapter: number, verse: number) => boolean;
  /** 全屏绘本逐句模式（1–2章）：本句朗读完是否需要停下等待玩家完成画面微距交互 */
  shouldPauseAfterVerse?: (chapter: number, verse: number) => boolean;
  /** 全屏绘本逐句模式：当本句朗读完进入等待玩家操作状态时回调 */
  onWaitingVerseAction?: (chapter: number, verse: number) => void;
  /** 当引导步（Beat）区间朗读完毕时回调 */
  onBeatRangeComplete?: (chapter: number, startVerse: number, endVerse: number) => void;
  onChapterComplete: (chapter: number) => void;
}
