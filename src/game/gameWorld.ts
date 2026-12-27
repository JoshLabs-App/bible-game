import { SoundEngine } from '../audio/soundEngine';
import {
  Building,
  BuildingKind,
  FloatingEffect,
  FogState,
  Landmark,
  QuestObjective,
  ResourceNode,
  Resources,
  ScenarioId,
  ScriptureChoiceModalData,
  TileTerrain,
  Unit,
  UnlockedScripture,
} from '../types';
import { buildScenarioWorld, SCENARIO_METAS } from './scenarios';
import { gameWorldCommandMethods } from './gameWorld/commandsAndEconomy';
import { gameWorldScenarioMethods } from './gameWorld/scenarioProgression';
import { gameWorldSimulationMethods } from './gameWorld/simulationAndTasks';

const gameWorldMethods = {
  ...gameWorldCommandMethods,
  ...gameWorldSimulationMethods,
  ...gameWorldScenarioMethods,
};

type GameWorldMethods = typeof gameWorldMethods;
export interface GameWorld extends GameWorldMethods {}

interface PersistentProgress {
  unlockedCompendiumIds: string[];
  completedScenarios: ScenarioId[];
}

const SAVE_KEY = 'genesis_covenant_save_v1';

export class GameWorld {
  public scenarioId: ScenarioId = 'abram_canaan';
  public mapSize = 42;
  public terrains: TileTerrain[][] = [];
  public fog: FogState[][] = [];
  public nodes: ResourceNode[] = [];
  public buildings: Building[] = [];
  public units: Unit[] = [];
  public landmarks: Landmark[] = [];
  public effects: FloatingEffect[] = [];

  public resources: Resources = { wood: 100, food: 100, stone: 50, faith: 20 };
  public selectedUnitIds: Set<string> = new Set();
  public selectedBuildingId: string | null = null;
  public placementKind: BuildingKind | null = null;

  public timeSec = 0;
  public speedMultiplier = 1;
  public paused = false;

  // 战役阶段与圣经经文流
  public stage = 1;
  public objectives: QuestObjective[] = [];
  public scriptures: UnlockedScripture[] = [];
  public activeChoiceModal: ScriptureChoiceModalData | null = null;
  public victory = false;
  public victorySummary = '';

  // 环境与圣约状态
  public heroSkillCooldown = 0;
  public heroBuffTimer = 0;
  public floodLevel = 0; // 0 ~ 1（挪亚洪水演出）
  public floodPhaseTimer = 0;
  public showRainbow = false;
  public isFamine = false;
  public famineReliefCount = 0;
  public bannerNotice: { title: string; subtitle: string; timer: number } | null = null;

  public savedProgress: PersistentProgress = {
    unlockedCompendiumIds: [],
    completedScenarios: [],
  };

  public sound: SoundEngine;
  public onUiChange?: () => void;

  constructor(sound: SoundEngine) {
    this.sound = sound;
    this.loadProgress();
  }

  public loadProgress(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistentProgress>;
        this.savedProgress = {
          unlockedCompendiumIds: Array.isArray(parsed.unlockedCompendiumIds)
            ? parsed.unlockedCompendiumIds
            : [],
          completedScenarios: Array.isArray(parsed.completedScenarios)
            ? parsed.completedScenarios
            : [],
        };
      }
    } catch {
      // 忽略私密浏览限制
    }
  }

  public saveProgress(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.savedProgress));
    } catch {
      // 忽略写入异常
    }
  }

  public markCompendiumUnlocked(compendiumId: string): void {
    if (!this.savedProgress.unlockedCompendiumIds.includes(compendiumId)) {
      this.savedProgress.unlockedCompendiumIds.push(compendiumId);
      this.saveProgress();
    }
  }

  public initScenario(id: ScenarioId): { gx: number; gy: number } {
    this.scenarioId = id;
    const data = buildScenarioWorld(id);
    this.mapSize = data.mapSize;
    this.terrains = data.terrains;
    this.nodes = data.nodes;
    this.buildings = data.buildings;
    this.units = data.units;
    this.landmarks = data.landmarks;
    this.resources = { ...data.initialResources };
    this.effects = [];
    this.selectedUnitIds.clear();
    this.selectedBuildingId = null;
    this.placementKind = null;

    this.fog = Array.from({ length: this.mapSize }, () =>
      Array.from({ length: this.mapSize }, () => 0 as FogState)
    );

    this.timeSec = 0;
    this.paused = false;
    this.stage = 1;
    this.scriptures = [];
    this.activeChoiceModal = null;
    this.victory = false;
    this.victorySummary = '';
    this.heroSkillCooldown = 0;
    this.heroBuffTimer = 0;
    this.floodLevel = 0;
    this.floodPhaseTimer = 0;
    this.showRainbow = false;
    this.isFamine = false;
    this.famineReliefCount = 0;

    // 默认选中族长
    const patriarch = this.units.find((u) => u.kind === 'patriarch');
    if (patriarch) {
      this.selectedUnitIds.add(patriarch.id);
    }

    const meta = SCENARIO_METAS.find((m) => m.id === id)!;
    this.unlockScripture(meta.keyVerseRef, meta.title, meta.keyVerseText, meta.actLabel);

    if (id === 'noah_ark') {
      this.markCompendiumUnlocked('gen-6');
      this.showBanner('创世记 第 6 章 · 歌斐木方舟之命', '调配家人砍伐歌斐柏木、采集粮草，在中央高地建造挪亚方舟');
    } else if (id === 'abram_canaan') {
      this.markCompendiumUnlocked('gen-12');
      this.showBanner('创世记 第 12 章 · 蒙召进入迦南', '探索迷雾寻访摩利橡树与伯特利，支搭黑帐棚并修筑两座原石祭坛');
    } else {
      this.markCompendiumUnlocked('gen-41');
      this.showBanner('创世记 第 41 章 · 埃及七个大丰年', '趁尼罗河沃土双倍丰产，凿井、开垦麦田并修筑王室粮仓囤积五谷');
    }

    this.refreshFog();
    this.updateScenarioLogic(0);
    this.onUiChange?.();
    return data.startCamGrid;
  }

}

Object.assign(GameWorld.prototype, gameWorldMethods);
