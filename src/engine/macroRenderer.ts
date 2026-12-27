import { ProceduralRenderer } from '../assets/proceduralRenderer';
import { preloadAllTerrainPlates } from '../assets/terrainPlates';
import { ContinuousGlobeRenderer } from './continuousGlobeRenderer';
import { macroCh33OverlaysMethods } from './macroRenderer/ch33Overlays';
import {
  macroConstantsAndStateMethods,
  type SteleHitbox,
  type TaskHitbox,
} from './macroRenderer/constantsAndState';
import { macroCreationAndEdenMethods } from './macroRenderer/creationAndEdenOverlays';
import { macroDepthSceneMethods } from './macroRenderer/depthScenePass';
import { macroLabelsEffectsAndMinimapMethods } from './macroRenderer/labelsEffectsAndMinimap';
import { macroTerrainAndWatersMethods } from './macroRenderer/terrainAndWaters';
import { macroTrailsAndBeaconsMethods } from './macroRenderer/trailsAndBeacons';
import { SuccothFlockRenderer } from './succothFlockRenderer';
import { TerrainSplatRenderer } from './terrainSplatRenderer';

export type { SteleHitbox, TaskHitbox };

const macroRendererMethods = {
  ...macroConstantsAndStateMethods,
  ...macroDepthSceneMethods,
  ...macroTerrainAndWatersMethods,
  ...macroCreationAndEdenMethods,
  ...macroCh33OverlaysMethods,
  ...macroTrailsAndBeaconsMethods,
  ...macroLabelsEffectsAndMinimapMethods,
};

type MacroRendererMethods = typeof macroRendererMethods;
export interface MacroRenderer extends MacroRendererMethods {}

export class MacroRenderer {
  public proc: ProceduralRenderer;
  public splat: TerrainSplatRenderer;
  public readonly succothFlocks = new SuccothFlockRenderer();
  public globe: ContinuousGlobeRenderer;
  public taskHitboxes: TaskHitbox[] = [];
  public steleHitbox: SteleHitbox | null = null;
  public nextBeatBannerHitbox: { x: number; y: number; w: number; h: number } | null = null;
  public placedLabelRects: Array<{ x: number; y: number; w: number; h: number }> = [];
  public isCh33Frame = false;
  /** 全景视图（?view=map）：第 33 章也按普通地图画（出比例尺、不走舞台安全区），其余不变 */
  public panoramaView = false;

  constructor() {
    this.proc = new ProceduralRenderer();
    this.splat = new TerrainSplatRenderer();
    this.globe = new ContinuousGlobeRenderer();
    preloadAllTerrainPlates();
  }
}

Object.assign(MacroRenderer.prototype, macroRendererMethods);
