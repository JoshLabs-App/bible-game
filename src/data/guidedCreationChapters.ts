import { buildGenesisStoryScripts } from './genesisStoryScripts';
import { CHAPTER_1_GUIDED_SCRIPT } from './guided/chapter1Script';
import { CHAPTER_2_GUIDED_SCRIPT } from './guided/chapter2Script';
import { BEAT_TRANSITION_NARRATIVES, CHAPTER_33_GUIDED_SCRIPT } from './guided/chapter33AndTransitions';
import type {
  BeatTransitionNarrative,
  ChapterReviewQuizItem,
  CreationVisualStage,
  FourDimBibleStudy,
  GuidedBeat,
  GuidedChapterScript,
  SandtableTask,
  TaskIconKind,
} from './guided/types';

export { BEAT_TRANSITION_NARRATIVES };
export type {
  BeatTransitionNarrative,
  ChapterReviewQuizItem,
  CreationVisualStage,
  FourDimBibleStudy,
  GuidedBeat,
  GuidedChapterScript,
  SandtableTask,
  TaskIconKind,
};

export const GUIDED_CHAPTER_SCRIPTS: Record<number, GuidedChapterScript> = {
  1: CHAPTER_1_GUIDED_SCRIPT,
  2: CHAPTER_2_GUIDED_SCRIPT,
  33: CHAPTER_33_GUIDED_SCRIPT,
};

// Keep the authored creation and reconciliation scenes, and complete the remaining chapters.
Object.assign(GUIDED_CHAPTER_SCRIPTS, buildGenesisStoryScripts());
