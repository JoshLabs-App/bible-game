import { SINAI_3D_LANDMARKS } from '../../assets/terrainPlates';
import { GENESIS_50_PLANS, GenesisChapterPlan } from '../../data/genesis50ChaptersPlan';
import { GUIDED_CHAPTER_SCRIPTS, GuidedBeat, GuidedChapterScript, SandtableTask } from '../../data/guidedCreationChapters';
import { SavedGenesisProgress, STORAGE_KEY_PROGRESS } from './types';
import type { MacroWorld } from '../macroWorld';

export const macroPersistenceAndFogMethods = {
  loadSavedState(this: MacroWorld): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROGRESS);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SavedGenesisProgress>;
      if (Array.isArray(parsed.completedChapters)) {
        parsed.completedChapters.forEach((c) => {
          if (Number.isInteger(c) && c >= 1 && c <= 50) this.completedChapters.add(c);
        });
      }
      if (parsed.builtSites && typeof parsed.builtSites === 'object') {
        this.builtSites = { ...parsed.builtSites };
      }
      if (parsed.guidedUnlockedBeats && typeof parsed.guidedUnlockedBeats === 'object') {
        this.guidedUnlockedBeats = { ...this.guidedUnlockedBeats, ...parsed.guidedUnlockedBeats };
      }
      if (parsed.unlockedVerseMax && typeof parsed.unlockedVerseMax === 'object') {
        this.unlockedVerseMax = { ...this.unlockedVerseMax, ...parsed.unlockedVerseMax };
      }
      if (Array.isArray(parsed.completedTaskIds)) {
        parsed.completedTaskIds.forEach((id) => {
          if (typeof id === 'string') this.completedTaskIds.add(id);
        });
      }
      if (typeof parsed.chapter === 'number' && parsed.chapter >= 1 && parsed.chapter <= 50) {
        this.currentChapter = parsed.chapter;
      }
      if (typeof parsed.verse === 'number' && parsed.verse >= 1) {
        this.currentVerse = parsed.verse;
      }
      if (typeof parsed.guidedBeatIndex === 'number' && parsed.guidedBeatIndex >= 0) {
        this.guidedBeatIndex = parsed.guidedBeatIndex;
      }
    } catch {
      // ignore storage errors
    }
  },

  saveState(this: MacroWorld): void {
    if (this.succothPlaytest) return;
    try {
      const payload: SavedGenesisProgress = {
        chapter: this.currentChapter,
        verse: this.currentVerse,
        guidedBeatIndex: this.guidedBeatIndex,
        guidedUnlockedBeats: this.guidedUnlockedBeats,
        unlockedVerseMax: this.unlockedVerseMax,
        completedTaskIds: Array.from(this.completedTaskIds),
        completedChapters: Array.from(this.completedChapters).sort((a, b) => a - b),
        builtSites: this.builtSites,
      };
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(payload));
    } catch {
      // ignore
    }
  },

  resetGuidedChapterProgress(this: MacroWorld, chapter: number): void {
    const script = GUIDED_CHAPTER_SCRIPTS[chapter];
    if (!script) return;
    for (const b of script.beats) {
      for (const t of b.tasks) {
        this.completedTaskIds.delete(t.id);
      }
    }
    this.unlockedVerseMax[chapter] = 0;
    this.guidedUnlockedBeats[chapter] = 0;
    if (chapter === 33) {
      delete this.builtSites['succoth'];
    }
    this.saveState();
  },

  getPlan(this: MacroWorld, ch?: number): GenesisChapterPlan {
    const c = ch ?? this.currentChapter;
    return GENESIS_50_PLANS[c] || GENESIS_50_PLANS[1];
  },

  getGuidedScript(this: MacroWorld, ch?: number): GuidedChapterScript | null {
    const c = ch ?? this.currentChapter;
    return GUIDED_CHAPTER_SCRIPTS[c] || null;
  },

  isGuidedChapter(this: MacroWorld, ch?: number): boolean {
    const c = ch ?? this.currentChapter;
    return Boolean(GUIDED_CHAPTER_SCRIPTS[c]);
  },

  usesScriptureJourney(this: MacroWorld, chapter?: number): boolean {
    const c = chapter ?? this.currentChapter;
    return this.getGuidedScript(c)?.beats[0]?.visualStage === 'scripture_journey';
  },

  getCurrentGuidedBeat(this: MacroWorld): GuidedBeat | null {
    const script = this.getGuidedScript(this.currentChapter);
    if (!script) return null;
    const clampedIdx = Math.max(0, Math.min(script.beats.length - 1, this.guidedBeatIndex));
    return script.beats[clampedIdx] || null;
  },

  areAllCurrentBeatTasksDone(this: MacroWorld): boolean {
    const beat = this.getCurrentGuidedBeat();
    if (!beat) return false;
    return beat.tasks.every((t) => this.completedTaskIds.has(t.id));
  },

  isTaskVisibleInCurrentState(this: MacroWorld, task: SandtableTask): boolean {
    if (task.id === 't_ch33_build_succoth') {
      return this.completedTaskIds.has('t_ch33_offer_blessing');
    }
    if (task.id === 't_ch1_sinai_bush') {
      return this.sinaiFireTarget > 0 || this.completedTaskIds.has('t_ch1_sinai_bush');
    }
    return true;
  },

  getNextIncompleteTask(this: MacroWorld): SandtableTask | null {
    const beat = this.getCurrentGuidedBeat();
    if (!beat) return null;
    return (
      beat.tasks.find(
        (t) => !this.completedTaskIds.has(t.id) && this.isTaskVisibleInCurrentState(t)
      ) || null
    );
  },

  /**
   * 45°《帝国时代 IV》3D 预渲染沙盘已将石阶与山峰高度精确烘焙于投影坐标，单位直接贴合石阶表面行走
   */
  getUnitElevationPx(this: MacroWorld, _gx: number, _gy: number): number {
    return 0;
  },

  igniteSinaiSummitFire(this: MacroWorld): void {
    this.sinaiPhase = 'summit_lit';
    this.sinaiFireTarget = 1;
    this.sinaiBeamProgress = 0;
    this.stageFlashAlpha = 0.14;
    this.sound.playScriptureChime();
    const bush = SINAI_3D_LANDMARKS.summitBushCenter;
    this.revealFogAt(bush.gx, bush.gy, 18.0, true);
    this.spawnCelebrationSparks(bush.gx, bush.gy, '看哪，荆棘被火烧着，却没有烧毁！');
  },

  spawnRisingSinaiGuideFire(this: MacroWorld): void {
    // 按出埃及记 3:2–5 原典：荆棘中的火是神此刻向摩西显现并呼召他的神迹，并非四处飞行的永恒火盆
    if (this.creationStage !== 'sinai_prologue') return;
    this.sound.playScriptureChime();
  },

  /** 是否已读到创10–11章列国分散之后 */
  arePostFloodNationsVisible(this: MacroWorld): boolean {
    return this.currentChapter >= 10;
  },

  /** 当前阶段旱地是否已经露出（西奈序幕展示西奈山地；头一日至第二日全地皆为渊面诸水；第三日聚水后露出大陆） */
  isDryLandCreated(this: MacroWorld): boolean {
    if (!this.creationStage) return true;
    if (this.creationStage === 'sinai_prologue') return true;
    if (
      this.creationStage === 'void_waters' ||
      this.creationStage === 'day1_light' ||
      this.creationStage === 'day2_sky'
    ) {
      return false;
    }
    if (this.creationStage === 'day3_land_flora' && this.landRevealProgress <= 0.02) {
      return false;
    }
    return true;
  },

  /** 揭示 2.5D 战争迷雾圆形视野（默认如火把般柔和向外渐进推开迷雾） */
  revealFogAt(this: MacroWorld, gx: number, gy: number, r: number, instant = false): void {
    for (const z of this.revealedFogZones) {
      if (Math.hypot(z.gx - gx, z.gy - gy) < 2.2) {
        if (r > z.r) z.r = r;
        if (instant && r > z.curR) z.curR = r;
        return;
      }
    }
    this.revealedFogZones.push({
      gx,
      gy,
      curR: instant ? r : Math.min(r, 3.0),
      r,
    });
  },

  /** 查询某格 (gx, gy) 是否在当前已探索视野内（返回 0=浓黑迷雾 .. 1=完全清晰） */
  getTileVisibility(this: MacroWorld, gx: number, gy: number): number {
    if (!this.isGuidedChapter()) return 1;
    if (this.revealedFogZones.length === 0) return 1;
    let best = 0;
    for (const z of this.revealedFogZones) {
      const rad = Math.max(0.6, z.curR);
      const d = Math.hypot(gx - z.gx, gy - z.gy);
      if (d <= rad * 0.72) {
        return 1;
      }
      if (d < rad * 1.25) {
        const v = 1 - (d - rad * 0.72) / (rad * 0.53);
        if (v > best) best = v;
      }
    }
    return best;
  },

  /** 查询第三日波纹铺展下某格 (gx, gy) 此刻生效的植被阶段 */
  getEffectiveFloraStageAt(this: MacroWorld, gx: number, gy: number): 0 | 1 | 2 | 3 {
    if (this.floraWaveRadius >= 85) return this.ch1FloraStage;
    const dist = Math.hypot(gx - this.floraOrigin.gx, gy - this.floraOrigin.gy);
    return dist <= this.floraWaveRadius ? this.ch1FloraStage : this.prevFloraStage;
  },

};
