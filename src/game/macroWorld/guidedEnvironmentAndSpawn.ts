import { plateUvToGrid, SINAI_3D_LANDMARKS } from '../../assets/terrainPlates';
import { GENESIS_50_PLANS } from '../../data/genesis50ChaptersPlan';
import { GUIDED_CHAPTER_SCRIPTS, GuidedBeat } from '../../data/guidedCreationChapters';
import { GENESIS_STORY_CONTENT } from '../../data/genesisStoryContent';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { Unit } from '../../types';
import { FogRevealCircle } from './types';
import type { MacroWorld } from '../macroWorld';

export const macroGuidedEnvAndSpawnMethods = {
  syncHistoricalMonumentsUpTo(this: MacroWorld, chapter: number): void {
    // 严格按圣经历史时间线建立确定性地标，确保从任意章节跳转时建筑物形态 100% 恒定，绝不乱变或闪跳！
    this.builtSites = {};
    if (chapter < 8) return;
    for (let c = 6; c < chapter; c++) {
      const p = GENESIS_50_PLANS[c];
      if (p?.checkpoint.type === 'build' && p.checkpoint.monumentKind) {
        this.builtSites[p.checkpoint.siteId] = p.checkpoint.monumentKind;
      }
      if (c >= 12) this.builtSites['shechem'] = 'altar';
      if (c >= 13) this.builtSites['hebron'] = 'altar';
      if (c >= 16) this.builtSites['sinai'] = 'well';
      if (c >= 21) this.builtSites['beersheba'] = 'well';
      if (c >= 28) this.builtSites['bethel'] = 'stone_pillar';
      if (c >= 31) this.builtSites['gilead'] = 'stone_pillar';
      if (c >= 32) {
        this.builtSites['jabbok'] = 'stone_pillar';
        this.builtSites['seir'] = 'camp_tent';
      }
      if (c >= 33) {
        this.builtSites['succoth'] = 'camp_tent';
      }
    }
  },

  /**
   * 进入指定章节的一幕
   */
  enterGuidedBeat(
    this: MacroWorld,
    chapter: number,
    beatIndex: number,
    focusCam = true,
    withBurst = false
  ): GuidedBeat | null {
    const script = GUIDED_CHAPTER_SCRIPTS[chapter];
    if (!script) return null;

    this.succothEscort = null;
    this.syncHistoricalMonumentsUpTo(chapter);

    const idx = Math.max(0, Math.min(script.beats.length - 1, Math.floor(beatIndex)));
    const beat = script.beats[idx];

    // 将此幕之前各幕的任务标记为已解锁，保证从目录或上方步骤条任意跳转时沙盘生态一致
    for (let bIdx = 0; bIdx < idx; bIdx++) {
      const prevBeat = script.beats[bIdx];
      for (const t of prevBeat.tasks) {
        this.completedTaskIds.add(t.id);
        if (t.unlockVerses[1] > (this.unlockedVerseMax[chapter] ?? 0)) {
          this.unlockedVerseMax[chapter] = t.unlockVerses[1];
        }
      }
    }

    this.currentChapter = chapter;
    this.guidedBeatIndex = idx;
    if (chapter === 33) {
      this.ch33WarningText = '';
      this.ch33WarningTimer = 0;
    }
    this.activePendingTaskId = null;
    this.pendingTaskTimer = 0;
    const alreadyDone = this.areAllCurrentBeatTasksDone();
    this.beatReadyForNext = alreadyDone;
    this.beatNarrationDone = alreadyDone;

    if (beat.startVerse > 0) {
      this.currentVerse = Math.max(1, beat.startVerse);
    } else {
      this.currentVerse = 1;
    }

    const prevMax = this.guidedUnlockedBeats[chapter] ?? 0;
    if (idx > prevMax) {
      this.guidedUnlockedBeats[chapter] = idx;
    }

    this.weather = 'clear';
    this.floodLevel = 0;
    this.adamLonelyRealized = false;

    this.syncGuidedEnvironmentFromTasks(chapter, idx, withBurst);
    if (this.usesScriptureJourney(chapter)) {
      const task = beat.tasks[0];
      const site = MIDDLE_EAST_SITES[this.activeSiteId];
      this.spawnChapterRetinue(this.getPlan(chapter), site, this.findWitnessApproach(task));
    } else {
      this.spawnSinaiExpeditionUnits(chapter, beat);
    }

    if (withBurst) {
      this.stageFlashAlpha = 0.16;
      this.sound.playScriptureChime();
      this.spawnCelebrationSparks(beat.focusGrid.gx, beat.focusGrid.gy, beat.shortTab);
    }

    if (focusCam && this.onFocusCameraToGrid) {
      this.onFocusCameraToGrid(beat.focusGrid.gx, beat.focusGrid.gy, withBurst, beat.cameraZoom);
    }

    this.saveState();
    return beat;
  },

  /** 根据当前已完成任务同步天地海陆、植被阶段、天象、鱼鸟与伊甸四河细节 */
  syncGuidedEnvironmentFromTasks(this: MacroWorld, chapter: number, beatIdx: number, animateTransition: boolean): void {
    const script = GUIDED_CHAPTER_SCRIPTS[chapter];
    if (!script) return;
    const beat = script.beats[beatIdx];
    const fog = (gx: number, gy: number, r: number): FogRevealCircle => ({ gx, gy, curR: r, r });

    if (this.usesScriptureJourney(chapter)) {
      const plan = this.getPlan(chapter);
      const site = MIDDLE_EAST_SITES[GENESIS_STORY_CONTENT[chapter].beats[beatIdx].site]
        ?? MIDDLE_EAST_SITES[plan.startSiteId];
      this.creationStage = beat.visualStage;
      this.activeSiteId = site.id;
      this.activeCaravanRoute = null;
      this.day1LightProgress = 1;
      this.day2SkyProgress = 1;
      this.landRevealProgress = 1;
      this.ch1FloraStage = 3;
      this.prevFloraStage = 3;
      this.floraWaveRadius = 999;
      this.revealedFogZones = [fog(site.gx, site.gy, 14)];
      this.syncScriptureJourneyVerse(plan, beat.startVerse);
      this.floodLevel = this.weather === 'flood' ? 0.72 : 0;
      return;
    }

    if (chapter === 1) {
      if (beatIdx === 0) {
        this.creationStage = 'sinai_prologue';
        this.activeSiteId = 'horeb';
        this.day1LightProgress = 0;
        this.day2SkyProgress = 0;
        this.landRevealProgress = 1;
        this.ch1FloraStage = 0;
        this.prevFloraStage = 0;
        this.floraWaveRadius = 999;
        const bushDone = this.completedTaskIds.has('t_ch1_sinai_bush');
        const footDone = this.completedTaskIds.has('t_ch1_sinai_foot');
        this.sinaiPhase = bushDone ? 'prologue_done' : footDone ? 'summit_lit' : 'unlit_foot';
        this.sinaiFireTarget = bushDone || footDone ? 1 : 0;
        this.sinaiFireProgress = bushDone || footDone ? 1 : 0;
        this.sinaiBeamProgress = 0;
        this.sinaiHolyGround = bushDone;
        this.sinaiSpeaker = '';
        this.sinaiSubtitle = '';
        this.revealedFogZones = [fog(41.2, 64.5, 13.5)];
        return;
      }

      this.activeSiteId = 'eden';

      if (beatIdx === 1) {
        const hasLight = this.completedTaskIds.has('t_ch1_light');
        this.creationStage = hasLight ? 'day1_light' : 'void_waters';
        this.day1LightProgress = hasLight ? 1 : 0;
        this.day2SkyProgress = 0;
        this.landRevealProgress = 0;
        this.revealedFogZones = [
          fog(51, 20, 9.5),
          ...(this.completedTaskIds.has('t_ch1_spirit') ? [fog(55, 16, 12)] : []),
        ];
        return;
      }

      if (beatIdx === 2) {
        const skyDone = this.completedTaskIds.has('t_ch1_sky');
        this.creationStage = skyDone ? 'day2_sky' : 'day1_light';
        this.day1LightProgress = 1;
        this.day2SkyProgress = skyDone ? 1 : 0;
        this.landRevealProgress = 0;
        this.revealedFogZones = [fog(54, 17.5, 14)];
        return;
      }

      if (beatIdx === 3) {
        const landDone = this.completedTaskIds.has('t_ch1_land');
        this.creationStage = landDone ? 'day3_land_flora' : 'day2_sky';
        this.day1LightProgress = 1;
        this.day2SkyProgress = 1;
        if (!landDone) {
          this.landRevealProgress = 0;
          this.ch1FloraStage = 0;
          this.prevFloraStage = 0;
          this.floraWaveRadius = 999;
        } else {
          this.landRevealProgress = animateTransition && this.landRevealProgress < 0.2 ? 0.06 : 1;
          if (this.completedTaskIds.has('t_ch1_fruit')) this.ch1FloraStage = 3;
          else if (this.completedTaskIds.has('t_ch1_grain')) this.ch1FloraStage = 2;
          else if (this.completedTaskIds.has('t_ch1_grass')) this.ch1FloraStage = 1;
          else this.ch1FloraStage = 0;
          this.prevFloraStage = this.ch1FloraStage;
          this.floraWaveRadius = 999;
        }
        this.revealedFogZones = [
          fog(52, 19, 14),
          ...(landDone ? [fog(49, 21, 18)] : []),
          ...(this.ch1FloraStage >= 3 ? [fog(54, 18, 28)] : []),
        ];
        return;
      }

      // 第四至六日：大陆与三阶草木已全备
      this.creationStage = beat.visualStage;
      this.day1LightProgress = 1;
      this.day2SkyProgress = 1;
      this.landRevealProgress = 1;
      this.ch1FloraStage = 3;
      this.prevFloraStage = 3;
      this.floraWaveRadius = 999;
      this.ch1Day4SunLit = beatIdx > 4 || this.completedTaskIds.has('t_ch1_sun');
      this.ch1Day4StarsLit = beatIdx > 4 || this.completedTaskIds.has('t_ch1_stars');
      this.ch1Day5SeaLit = beatIdx > 5 || this.completedTaskIds.has('t_ch1_whale');
      this.ch1Day5BirdsLit = beatIdx > 5 || this.completedTaskIds.has('t_ch1_birds');
      this.revealedFogZones = [
        fog(54, 18, 24),
        fog(61, 26, 15),
      ];
      return;
    }

    // 第 33 章：兄弟相见，护送全队到疏割，到示剑买地筑坛。
    if (chapter === 33) {
      this.syncHistoricalMonumentsUpTo(33);
      this.creationStage = 'ch33_reconcile';
      this.day1LightProgress = 1;
      this.day2SkyProgress = 1;
      this.landRevealProgress = 1;
      this.ch1FloraStage = 3;
      this.prevFloraStage = 3;
      this.floraWaveRadius = 999;

      const hugged = beatIdx >= 1 || this.completedTaskIds.has('t_ch33_seven_bows_hug');
      const arranged = beatIdx >= 1 || this.completedTaskIds.has('t_ch33_arrange_family');
      const offered = beatIdx >= 2 || this.completedTaskIds.has('t_ch33_offer_blessing');
      const builtSuccoth = beatIdx >= 2 || this.completedTaskIds.has('t_ch33_build_succoth');
      this.ch33BowCount = hugged ? 7 : 0;
      this.ch33BowPhase = 'idle';
      this.ch33BowTargetStep = hugged ? 7 : 0;
      this.ch33BowPhaseTimer = 0;
      this.ch33BowFootprintTimer = 0;
      this.ch33BowFootprintLeft = false;
      this.ch33Act1IntroTimer = beatIdx === 0 && !arranged ? 1.4 : 0;
      this.ch33EscortStrainVoicePlayed = false;
      this.ch33Act1IntroZoomDone = !(beatIdx === 0 && !arranged);
      this.ch33SpeechBubbles = [];
      this.ch33SandFootprints = [];
      this.ch33BowAnimActive = false;
      this.ch33BowStepTimer = 0;
      this.ch33EsauTension = hugged ? 0 : 1.0;
      this.ch33EmbraceBubbleTimer = 0;
      this.ch33RankOrder = arranged ? ['rank1', 'rank2', 'rank3'] : [];
      this.ch33WarningText = '';
      this.ch33WarningTimer = 0;
      this.ch33ArrangeResetTimer = 0;
      this.ch33EmbraceSeqPhase = hugged ? 'done' : 'none';
      this.ch33EmbraceSeqTimer = 0;
      this.ch33EmbraceTotalTimer = 0;
      this.ch33FamilyBowStage = 0;
      this.ch33FamilyBowStageTimer = 0;
      this.ch33GiftPhase = offered ? 'accepted' : 'herd';
      this.ch33SuccothHouseBuilt = builtSuccoth;
      this.ch33SuccothBoothsBuilt = builtSuccoth;
      this.ch33FordWading = false;
      this.ch33FordTimer = 0;
      this.ch33FordStage = 'none';
      this.ch33CovenantEchoTimer = 0;
      this.ch33GuidedBuildSiteId = null;
      this.ch33GuidedBuildProgress = 0;
      this.ch33PendingBuildTask = null;

      // 疏割棚寨仅在第二幕完成建造（或进入第三幕）后显示，避免提前剧透已建完状态；示剑亚伯拉罕首坛在第三幕由雅各买地扩筑为「伊利伊罗伊以色列」圣坛
      if (beatIdx >= 2 || this.completedTaskIds.has('t_ch33_build_succoth')) {
        this.builtSites['succoth'] = 'camp_tent';
      } else {
        delete this.builtSites['succoth'];
      }

      const doneShechemAltar = this.completedTaskIds.has('t_ch33_shechem_altar');
      this.ch33LandPurchased = doneShechemAltar;
      this.ch33SilverPieces = doneShechemAltar ? 0 : 100;
      this.ch33SilverStep = doneShechemAltar ? 3 : 0;
      this.ch33EastTentPitched = doneShechemAltar;
      this.ch33AltarStoneStep = doneShechemAltar ? 3 : 0;
      if (doneShechemAltar) {
        this.builtSites['shechem'] = 'altar';
      } else if (beatIdx === 2) {
        // 第三幕尚未买地筑起「伊利伊罗伊以色列」坛前，先展示摩利橡树原貌，落锤完工后立起圣坛！
        delete this.builtSites['shechem'];
      }

      this.activeSiteId =
        beatIdx === 0 ? 'jabbok' : beatIdx === 1 ? 'succoth' : 'shechem';
      this.revealedFogZones = []; // 近东宏观沙盘全境清晰可见
      return;
    }

    // 第 2 章：伊甸园与四河勘探
    this.activeSiteId = 'eden';
    this.day1LightProgress = 1;
    this.day2SkyProgress = 1;
    this.landRevealProgress = 1;
    this.ch1FloraStage = 3;
    this.prevFloraStage = 3;
    this.floraWaveRadius = 999;
    this.ch1Day4SunLit = true;
    this.ch1Day4StarsLit = true;
    this.ch1Day5SeaLit = true;
    this.ch1Day5BirdsLit = true;

    this.havilahGemsRevealed = beatIdx > 2 || this.completedTaskIds.has('t_ch2_pishon');
    this.revealedRiverIds.clear();
    this.riverFlowProgress = { 0: 0, 1: 0, 2: 0, 3: 0 };
    if (beatIdx > 2 || this.completedTaskIds.has('t_ch2_pishon')) {
      this.revealedRiverIds.add(0);
      this.riverFlowProgress[0] = 1;
    }
    if (beatIdx > 2 || this.completedTaskIds.has('t_ch2_gihon')) {
      this.revealedRiverIds.add(1);
      this.riverFlowProgress[1] = 1;
    }
    if (beatIdx > 2 || this.completedTaskIds.has('t_ch2_tworivers')) {
      this.revealedRiverIds.add(2);
      this.revealedRiverIds.add(3);
      this.riverFlowProgress[2] = 1;
      this.riverFlowProgress[3] = 1;
    }

    if (beatIdx === 0) {
      this.creationStage = 'ch2_sabbath';
      this.revealedFogZones = [fog(55.5, 16.5, 13)];
    } else if (beatIdx === 1) {
      this.creationStage = this.completedTaskIds.has('t_ch2_trees') ? 'ch2_eden_rivers' : 'ch2_form_adam';
      this.revealedFogZones = [fog(56, 16.5, 12)];
    } else if (beatIdx === 2) {
      this.creationStage = 'ch2_eden_rivers';
      this.revealedFogZones = [
        fog(56, 16.5, 11.5),
        ...(this.completedTaskIds.has('t_ch2_pishon') ? [fog(64.5, 23.5, 11)] : []),
        ...(this.completedTaskIds.has('t_ch2_gihon') ? [fog(63, 11.2, 10)] : []),
        ...(this.completedTaskIds.has('t_ch2_tworivers') ? [fog(47.5, 19.5, 12)] : []),
      ];
    } else if (beatIdx === 3) {
      this.creationStage = 'ch2_covenant_cmd';
      this.revealedFogZones = [fog(56, 17, 22)];
    } else {
      this.creationStage = this.completedTaskIds.has('t_ch2_eve') ? 'ch2_build_eve' : 'ch2_name_animals';
      this.adamLonelyRealized =
        this.completedTaskIds.has('t_ch2_name2') && !this.completedTaskIds.has('t_ch2_eve');
      this.revealedFogZones = [fog(56, 17, 24)];
    }
  },

  spawnSinaiExpeditionUnits(this: MacroWorld, chapter: number, beat: GuidedBeat): void {
    this.units = [];
    this.selectedUnitIds.clear();

    if (chapter === 1 && beat.visualStage === 'sinai_prologue') {
      const bushDone = this.completedTaskIds.has('t_ch1_sinai_bush');
      const footDone = this.completedTaskIds.has('t_ch1_sinai_foot');
      const startPt = bushDone
        ? SINAI_3D_LANDMARKS.summitMosesStand
        : footDone
          ? SINAI_3D_LANDMARKS.footTask
          : SINAI_3D_LANDMARKS.oasisMosesStart;
      const moses = this.makeRawUnit(
        'moses',
        bushDone ? '摩西（脱鞋侍立何烈圣地）' : '摩西（旷野干谷牧羊）',
        startPt.gx,
        startPt.gy,
        3.6
      );
      const sPts = footDone ? SINAI_3D_LANDMARKS.sheepFootTargets : SINAI_3D_LANDMARKS.sheepStarts;
      const sheep1 = this.makeRawUnit('sheep', '叶忒罗的羊群', sPts[0].gx, sPts[0].gy, 2.3);
      const sheep2 = this.makeRawUnit('sheep', '旷野牧群', sPts[1].gx, sPts[1].gy, 2.3);
      const sheep3 = this.makeRawUnit('sheep', '小绵羊', sPts[2].gx, sPts[2].gy, 2.3);
      this.units.push(moses, sheep1, sheep2, sheep3);
      this.selectedUnitIds.add(moses.id);
      this.revealFogAt(41.0, 64.5, 22.0, true);
      return;
    }

    // 头一日至第六日创世异象：严禁把摩西或飞行火盆放进渊面黑暗或未有人类的大地上！
    this.revealFogAt(beat.focusGrid.gx, beat.focusGrid.gy, 22.0, true);
    for (const t of beat.tasks) {
      this.revealFogAt(t.gx, t.gy, 14.0, true);
    }

    const edenCenter = plateUvToGrid('eden', 0.50, 0.58);
    const cx = edenCenter.gx;
    const cy = edenCenter.gy;

    // 第 1 章第六日：草原走兽与受造之初的亚当夏娃（未堕落前端庄树叶遮映，无长袍王冠）
    if (chapter === 1 && beat.id === 'ch1_b6_day6') {
      if (this.completedTaskIds.has('t_ch1_beasts')) {
        this.spawnDay6Beasts();
      }
      if (this.completedTaskIds.has('t_ch1_humans')) {
        const cHuman = plateUvToGrid('creation', 0.52, 0.35);
        this.spawnDay6Humans(cHuman.gx, cHuman.gy);
      }
      return;
    }

    // 第 2 章伊甸园：唯独呈现伊甸园中受造的亚当、夏娃与各自独立自由走动吃草的活物（绝不把两只动物死板焊死在同一坐标上！）
    if (chapter === 2) {
      if (beat.id === 'ch2_b0_sabbath') {
        const adam = this.makeGuidedWalkableUnit('patriarch', '亚当 · 男', cx - 0.72, cy + 0.72, 4.0);
        adam.isAdam = true;
        adam.facing = 0;
        const eve = this.makeGuidedWalkableUnit('villager', '夏娃 · 女', cx + 0.72, cy - 0.72, 4.0);
        eve.isFemale = true;
        eve.facing = Math.PI * 0.5;
        const deerPt = plateUvToGrid('eden', 0.41, 0.49);
        this.spawnIndependentAnimalPair('deer', '伊甸林间小鹿', deerPt.gx, deerPt.gy, 2.7, 0);
        const sheepPt = plateUvToGrid('eden', 0.64, 0.54);
        this.spawnIndependentAnimalPair('sheep_pair', '伊甸草坡绵羊', sheepPt.gx, sheepPt.gy, 2.5, Math.PI * 0.5);
        this.units.unshift(adam, eve);
        return;
      }

      const adamAwake = beat.startVerse >= 10 || this.completedTaskIds.has('t_ch2_dust');
      if (adamAwake) {
        const eveCreated = beat.id === 'ch2_b4_eve' && this.completedTaskIds.has('t_ch2_eve');
        if (eveCreated) {
          const unionPt = plateUvToGrid('eden', 0.50, 0.60);
          const adam = this.makeGuidedWalkableUnit('patriarch', '亚当 · 男', unionPt.gx - 0.75, unionPt.gy + 0.75, 4.0);
          adam.isAdam = true;
          adam.facing = 0;
          const eve = this.makeGuidedWalkableUnit('villager', '夏娃 · 女', unionPt.gx + 0.75, unionPt.gy - 0.75, 4.0);
          eve.isFemale = true;
          eve.facing = Math.PI * 0.5;
          this.units.push(adam, eve);
        } else {
          const adamStand =
            beat.id === 'ch2_b4_eve'
              ? plateUvToGrid('eden', 0.50, 0.58)
              : plateUvToGrid('eden', 0.50, 0.58);
          const adamLabel =
            beat.id === 'ch2_b4_eve' ? '亚当（为百兽起名）' : '亚当（修理看守伊甸园）';
          const adam = this.makeGuidedWalkableUnit('patriarch', adamLabel, adamStand.gx, adamStand.gy, 4.0);
          adam.isAdam = true;
          this.units.push(adam);
          if (beat.id === 'ch2_b3_guard' || beat.id === 'ch2_b4_eve') {
            this.selectedUnitIds.add(adam.id);
          }
        }
      }

      const sp = plateUvToGrid('eden', 0.35, 0.52);
      if (beat.id === 'ch2_b4_eve') {
        const named1 = this.completedTaskIds.has('t_ch2_name1');
        const spPt = named1 ? plateUvToGrid('eden', 0.30, 0.46) : sp;
        this.spawnIndependentAnimalPair(
          'sheep_pair',
          named1 ? '已起名：绵羊（一公一母）' : '待起名：绵羊（一公一母）',
          spPt.gx,
          spPt.gy,
          3.1,
          0
        );

        const named2 = this.completedTaskIds.has('t_ch2_name2');
        const lpPt = named2 ? plateUvToGrid('eden', 0.70, 0.46) : plateUvToGrid('eden', 0.65, 0.52);
        this.spawnIndependentAnimalPair(
          'lion',
          named2 ? '已起名：走兽雄狮（一公一母）' : '待起名：走兽（一公一母）',
          lpPt.gx,
          lpPt.gy,
          3.2,
          Math.PI * 0.5
        );

        const deerPt = plateUvToGrid('eden', 0.44, 0.34);
        this.spawnIndependentAnimalPair(
          'deer',
          '伊甸林间小鹿',
          deerPt.gx,
          deerPt.gy,
          3.0,
          -Math.PI * 0.25
        );
      } else if (beat.id === 'ch2_b3_guard') {
        const deerPt = plateUvToGrid('eden', 0.41, 0.49);
        this.spawnIndependentAnimalPair('deer', '伊甸林间小鹿', deerPt.gx, deerPt.gy, 2.8, 0);
        const sheepPt = plateUvToGrid('eden', 0.64, 0.54);
        this.spawnIndependentAnimalPair('sheep_pair', '伊甸草坡绵羊', sheepPt.gx, sheepPt.gy, 2.6, Math.PI * 0.5);
      }
      return;
    }

    if (chapter === 33) {
      this.spawnCh33ShowcaseUnits(chapter, beat);
    }
  },

  /**
   * 生成一公一母两只各自拥有独立坐标、独立漫步计时器、独立朝向与速度的动物个体！
   * 平时在草地上各自自由散步、各自低头吃草，绝不僵硬绑定在一起同步平移。
   */
  spawnIndependentAnimalPair(
    this: MacroWorld,
    species: NonNullable<Unit['animalSpecies']>,
    label: string,
    cx: number,
    cy: number,
    speed: number,
    leadFacing = 0
  ): void {
    const first = this.makeRawUnit('ark_pair', label, cx - 0.52, cy + 0.38, speed);
    first.animalSpecies = species;
    first.facing = leadFacing;
    first.homeX = cx - 0.55;
    first.homeY = cy + 0.4;
    first.wanderTimer = 0.6 + Math.random() * 1.4;

    const mate = this.makeRawUnit('ark_pair', label, cx + 0.68, cy - 0.48, speed * 0.94);
    mate.animalSpecies = species;
    mate.isMateCompanion = true;
    mate.facing = leadFacing + Math.PI * 0.65;
    mate.homeX = cx + 0.72;
    mate.homeY = cy - 0.52;
    mate.wanderTimer = 1.9 + Math.random() * 1.8;
    mate.isGrazing = true;

    this.units.push(first, mate);
  },

  spawnDay6Beasts(this: MacroWorld): void {
    const p1 = plateUvToGrid('creation', 0.38, 0.42);
    const p2 = plateUvToGrid('creation', 0.44, 0.38);
    const p3 = plateUvToGrid('creation', 0.42, 0.47);
    this.spawnIndependentAnimalPair('lion', '野地走兽', p1.gx, p1.gy, 3.5, 0);
    this.spawnIndependentAnimalPair('deer', '高原小鹿', p2.gx, p2.gy, 3.5, -Math.PI * 0.35);
    const sheep1 = this.makeGuidedWalkableUnit('sheep', '草原牲畜', p3.gx - 0.45, p3.gy + 0.35, 3.3);
    const sheep2 = this.makeGuidedWalkableUnit('sheep', '草原羊群', p3.gx + 0.65, p3.gy - 0.45, 3.1);
    sheep2.isMateCompanion = true;
    sheep2.facing = Math.PI * 0.5;
    this.units.push(sheep1, sheep2);
  },

  spawnDay6Humans(this: MacroWorld, cx: number, cy: number): void {
    // 创 1:27 造男造女：左右水平并肩而立（拉开 90px 屏幕间距，绝不重叠成单人，也不尾随摩西）
    const adam = this.makeGuidedWalkableUnit('patriarch', '亚当 · 男', cx - 0.74, cy + 0.74, 3.8);
    adam.isAdam = true;
    adam.facing = 0;
    const eve = this.makeGuidedWalkableUnit('villager', '夏娃 · 女', cx + 0.74, cy - 0.74, 3.8);
    eve.isFemale = true;
    eve.facing = Math.PI * 0.5;
    this.units.push(adam, eve);
  },

};
