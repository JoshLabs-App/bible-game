import { ABRAHAM_PLANS_12_25 } from './plan/abrahamPlans';
import { ISAAC_JACOB_PLANS_26_36 } from './plan/isaacJacobPlans';
import { JOSEPH_PLANS_37_50 } from './plan/josephPlans';
import { PRIMEVAL_PLANS_1_11 } from './plan/primevalPlans';
import type {
  ChapterInteractiveCheckpoint,
  ChapterVerseAnchor,
  GenesisChapterPlan,
} from './plan/types';

export type { ChapterInteractiveCheckpoint, ChapterVerseAnchor, GenesisChapterPlan };

export const GENESIS_50_PLANS: Record<number, GenesisChapterPlan> = {
  ...PRIMEVAL_PLANS_1_11,
  ...ABRAHAM_PLANS_12_25,
  ...ISAAC_JACOB_PLANS_26_36,
  ...JOSEPH_PLANS_37_50,
};
