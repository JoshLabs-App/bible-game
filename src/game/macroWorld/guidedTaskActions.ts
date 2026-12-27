import { plateUvToGrid, SINAI_3D_LANDMARKS, worldToPlateUv } from '../../assets/terrainPlates';
import { SandtableTask } from '../../data/guidedCreationChapters';
import { buildHistoricalCaravanRoute } from '../../data/ancientRoadsKm';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { findGridPath, gridToWorld } from '../../engine/isometric';
import { SUCCOTH_CAMP, SuccothEscort } from '../succothEscort';
import { SINAI_SWITCHBACK_WAYPOINTS } from './types';
import type { MacroWorld } from '../macroWorld';

export const macroGuidedTaskActionsMethods = {
  dispatchMosesToTask(this: MacroWorld, taskId: string): void {
    const beat = this.getCurrentGuidedBeat();
    if (!beat) return;
    const task = beat.tasks.find((t) => t.id === taskId);
    if (!task || !this.isTaskVisibleInCurrentState(task)) return;

    // 若该任务已完成，仍然允许移动过去重温对应经文
    if (this.completedTaskIds.has(task.id)) {
      this.moveGuidedHeroesTo(task.gx, task.gy);
      if (this.onTaskCompleted) {
        this.onTaskCompleted(this.currentChapter, task, this.areAllCurrentBeatTasksDone());
      }
      return;
    }

    if (task.id === 't_ch33_build_succoth' && this.succothEscort) return;

    this.activePendingTaskId = task.id;
    this.pendingTaskTimer = 0;
    this.sound.playCommand();

    if (this.onTaskDispatched) {
      this.onTaskDispatched(this.currentChapter, task);
    }

    if (this.creationStage === 'sinai_prologue') {
      const moses = this.units.find((u) => u.kind === 'moses');
      if (moses) {
        if (task.id === 't_ch1_sinai_foot') {
          moses.path = [{ x: task.gx, y: task.gy }];
          moses.speed = 3.2;
          moses.task = { type: 'move', tx: task.gx, ty: task.gy };
          // 羊群悠然随摩西靠近何烈山麓绿洲草坡驻足
          const flockTargets = SINAI_3D_LANDMARKS.sheepFootTargets;
          this.units
            .filter((u) => u.kind === 'sheep')
            .forEach((s, i) => {
              const pt = flockTargets[i % flockTargets.length];
              s.homeX = pt.gx;
              s.homeY = pt.gy;
              s.wanderTimer = 3.0;
              s.path = [{ x: pt.gx, y: pt.gy }];
              s.speed = 2.4;
              s.task = { type: 'move', tx: pt.gx, ty: pt.gy };
            });
          this.spawnRingEffect(task.gx, task.gy, '#fde047');
          if (this.onFocusCameraToGrid) {
            const focus = SINAI_3D_LANDMARKS.cameraFocusStart;
            this.onFocusCameraToGrid(focus.gx, focus.gy, true);
          }
          return;
        }
        if (task.id === 't_ch1_sinai_bush') {
          const curSum = moses.x + moses.y;
          const climbPath = SINAI_SWITCHBACK_WAYPOINTS.filter(
            (wp, idx) => idx === SINAI_SWITCHBACK_WAYPOINTS.length - 1 || wp.x + wp.y < curSum + 0.5
          ).map((wp) => ({ x: wp.x, y: wp.y }));
          moses.path = climbPath.length > 0 ? climbPath : [{ x: task.gx, y: task.gy }];
          moses.speed = 3.1;
          moses.task = { type: 'move', tx: task.gx, ty: task.gy };
          moses.name = '摩西（上前察看未烧毁的荆棘）';
          this.spawnRingEffect(task.gx, task.gy, '#fb923c');
          if (this.onFocusCameraToGrid) {
            const focus = SINAI_3D_LANDMARKS.cameraFocusSummit;
            this.onFocusCameraToGrid(focus.gx, focus.gy, true);
          }
          return;
        }
      }
    }

    if (this.currentChapter === 33) {
      if (task.id === 't_ch33_arrange_family') {
        // 创 33:1–2：使女和她们的孩子在前，利亚和孩子随后，拉结与约瑟在最后（统一沿南岸干地槽位列队）。
        const { jabbokPt, formationSlots } = this.getCh33Layout();
        this.marchCh33GroupToSlot('rank1', 0);
        this.marchCh33GroupToSlot('rank2', 1);
        this.marchCh33GroupToSlot('rank3', 2);
        const jacob = this.units.find((u) => u.kind === 'patriarch');
        if (jacob) {
          const jx = jabbokPt.gx + 3.4;
          const jy = jabbokPt.gy + 0.2;
          jacob.path = [{ x: jx, y: jy }];
          jacob.speed = 6.4;
          jacob.task = { type: 'move', tx: jx, ty: jy };
        }
        this.spawnRingEffect(formationSlots[0].gx, formationSlots[0].gy, '#fde047');
        if (this.onFocusCameraToGrid) this.onFocusCameraToGrid(jabbokPt.gx - 0.1, jabbokPt.gy + 1.0, true);
        return;
      }

      if (task.id === 't_ch33_seven_bows_hug') {
        // 雅各走到家眷前头，随后七次俯伏（创 33:3）。
        const jacob = this.units.find((u) => u.kind === 'patriarch');
        if (jacob) {
          jacob.name = '雅各（走在家眷前头）';
          jacob.path = [{ x: task.gx - 0.45, y: task.gy - 0.35 }];
          jacob.speed = 5.6;
          jacob.task = { type: 'move', tx: task.gx - 0.45, ty: task.gy - 0.35 };
        }
        this.spawnRingEffect(task.gx, task.gy, '#fbbf24');
        if (this.onFocusCameraToGrid) this.onFocusCameraToGrid(task.gx, task.gy, true);
        return;
      }

      if (task.id === 't_ch33_offer_blessing') {
        // 雅各请以扫收下礼物（创 33:8–11）。
        const jacob = this.units.find((u) => u.kind === 'patriarch');
        if (jacob) {
          jacob.path = [{ x: task.gx - 0.4, y: task.gy - 0.3 }];
          jacob.speed = 6.0;
          jacob.task = { type: 'move', tx: task.gx - 0.4, ty: task.gy - 0.3 };
        }
        let gIdx = 0;
        this.units
          .filter((u) => u.squadGroupKey === 'esau_gift')
          .forEach((g) => {
            const ox = (gIdx % 4) * 1.15;
            const oy = Math.floor(gIdx / 4) * 0.95;
            const tx = task.gx + 1.0 + ox;
            const ty = task.gy + 1.1 + oy;
            g.path = [{ x: tx, y: ty }];
            g.speed = 5.2;
            g.startMoveDelay = gIdx * 0.1;
            g.task = { type: 'move', tx, ty };
            gIdx++;
          });
        this.spawnRingEffect(task.gx, task.gy, '#fde047');
        if (this.onFocusCameraToGrid) this.onFocusCameraToGrid(task.gx, task.gy, true);
        return;
      }

      if (task.id === 't_ch33_build_succoth') {
        // 创 33:16–17：以扫回西珥，雅各的家眷和牧群另赴疏割。
        const seirPt = MIDDLE_EAST_SITES.seir;
        if (seirPt) {
          let eIdx = 0;
          this.units
            .filter((u) => u.squadGroupKey === 'esau_army' || u.squadGroupKey === 'esau_gift')
            .forEach((eu) => {
              eu.faction = 'ally'; // 设为 ally 使 marchAllUnitsTo 不会把哥哥带走的礼物拉去疏割！
              const esauRoute = buildHistoricalCaravanRoute(eu.x, eu.y, seirPt.gx, seirPt.gy);
              if (eu.kind === 'raider') eu.name = '以扫（回西珥）';
              eu.speed = eu.kind === 'raider' || eu.kind === 'retainer' ? 24 : 18;
              eu.startMoveDelay = eIdx * 0.12;
              eu.path = esauRoute.waypoints.map((w) => ({
                x: w.x + ((eIdx % 3) - 1) * 0.7,
                y: w.y + Math.floor(eIdx / 3) * 0.45,
              }));
              eu.task = { type: 'move', tx: seirPt.gx, ty: seirPt.gy };
              eIdx++;
            });
        }
        const jacob = this.units.find((u) => u.kind === 'patriarch');
        if (!jacob) return;
        this.succothEscort = new SuccothEscort(jacob, this.units, SUCCOTH_CAMP);
        this.ch33EscortStrainVoicePlayed = false;
        this.activeCaravanRoute = null;
        this.onCh33VoiceEvent?.('d_08', {
          followUpClipIds: ['d_09', 'd_10'],
          canPlayFollowUp: () =>
            this.currentChapter === 33 &&
            this.guidedBeatIndex === 1 &&
            this.succothEscort?.phase === 'choose',
        });
        const focus = this.succothEscort.getFocus();
        this.onFocusCameraToGrid?.(focus.x, focus.y, !this.isSuccothPlaytest, 0.72, false);
        return;
      }

      if (task.id === 't_ch33_ford_jordan') {
        this.marchAllUnitsTo(task.gx, task.gy + 0.6, false, true);
        if (this.onFocusCameraToGrid) this.onFocusCameraToGrid(task.gx, task.gy, true, 0.82);
        return;
      }

      if (task.id === 't_ch33_shechem_altar') {
        this.marchAllUnitsTo(task.gx + 0.5, task.gy + 1.3, false, true);
        if (this.onFocusCameraToGrid) this.onFocusCameraToGrid(task.gx, task.gy, true, 0.88);
        return;
      }
    }

    const isRiverPanoramicBeat = beat.id === 'ch2_b2_rivers';
    if (!isRiverPanoramicBeat) {
      this.moveGuidedHeroesTo(task.gx, task.gy, true);
    } else {
      this.spawnRingEffect(task.gx, task.gy, '#38bdf8');
    }
    if (this.onFocusCameraToGrid) {
      this.onFocusCameraToGrid(task.gx, task.gy, true);
    }
  },

  /** 玩家在 2.5D 沙盘任意位置点击或右键走位（何烈山操控摩西、伊甸园守园/起名幕操控亚当、宇宙异象幕聚焦视角） */
  moveGuidedHeroesTo(this: MacroWorld, gx: number, gy: number, boost = false): void {
    if (this.succothEscort) {
      const escort = this.succothEscort;
      const choices = escort.getMap().choices;
      if (choices) {
        for (const route of ['short', 'wide'] as const) {
          const point = choices[route][0];
          if (Math.hypot(gx - point.x, gy - point.y) < 1.4) {
            this.commandSuccothEscort(route);
            return;
          }
        }
      } else if ((escort.phase === 'ready_house' || escort.phase === 'ready_booths') && Math.hypot(gx - escort.camp.x, gy - escort.camp.y) < 3.8) {
        this.commandSuccothEscort(escort.phase === 'ready_house' ? 'build_house' : 'build_booths');
      }
      return;
    }
    const clampedX = Math.max(2, Math.min(this.mapSize - 2, gx));
    const clampedY = Math.max(2, Math.min(this.mapSize - 2, gy));

    if (this.usesScriptureJourney()) {
      const hero = this.units.find((u) => u.kind === 'patriarch' && u.faction === 'player');
      if (!hero) return;
      const task = this.getNextIncompleteTask();
      const onTask = task && Math.hypot(task.gx - clampedX, task.gy - clampedY) <= 1.4;
      if (onTask && this.activePendingTaskId !== task.id) {
        this.dispatchMosesToTask(task.id);
        return;
      }
      if (!onTask) {
        this.activePendingTaskId = null;
      }
      const target = onTask ? this.getWitnessGround(task) : null;
      const path = findGridPath(
        hero.x, hero.y, target ? target.gx + 0.5 : clampedX, target ? target.gy + 0.5 : clampedY,
        this.mapSize, (x, y) => this.isWalkable(x, y)
      );
      const destination = path.at(-1);
      hero.path = path;
      if (destination) {
        hero.speed = boost ? 5.2 : 4.2;
        hero.task = { type: 'move', tx: destination.x, ty: destination.y };
        this.spawnRingEffect(destination.x, destination.y, '#fde047');
      }
      return;
    }

    // 检测点击点附近是否有尚未完成的任务信标，若有则自动锁定为待触发目标！
    const beat = this.getCurrentGuidedBeat();
    if (beat) {
      for (const t of beat.tasks) {
        if (
          !this.completedTaskIds.has(t.id) &&
          this.isTaskVisibleInCurrentState(t) &&
          Math.hypot(t.gx - clampedX, t.gy - clampedY) <= 3.6
        ) {
          if (this.creationStage === 'sinai_prologue' || t.id === 't_ch33_build_succoth') {
            this.dispatchMosesToTask(t.id);
            return;
          }
          this.activePendingTaskId = t.id;
          this.pendingTaskTimer = 0;
          break;
        }
      }
    }

    // 西奈序幕荆棘火焰未显现前，限制直接点击上高处岩台，保持先牧羊至山谷的叙事次序
    if (this.creationStage === 'sinai_prologue' && this.sinaiFireTarget <= 0) {
      const clickWorld = gridToWorld(clampedX, clampedY);
      if (worldToPlateUv('sinai', clickWorld.wx, clickWorld.wy).v < 0.56) {
        this.dispatchMosesToTask('t_ch1_sinai_foot');
        return;
      }
    }

    // 第 33 章支持《帝国时代》鼠标框选任意我方家眷/绵羊/雅各右键单独微操！
    if (this.currentChapter === 33) {
      const selectedSquad = this.units.filter(
        (u) => u.faction === 'player' && this.selectedUnitIds.has(u.id)
      );
      const squad =
        selectedSquad.length > 0
          ? selectedSquad
          : this.units.filter((u) => u.faction === 'player' && u.kind === 'patriarch');

      if (squad.length === 0) return;

      squad.forEach((u, idx) => {
        const ox = squad.length > 1 ? ((idx % 3) - 1) * 0.95 : 0;
        const oy = squad.length > 1 ? Math.floor(idx / 3) * 0.95 : 0;
        const tx = clampedX + ox;
        const ty = clampedY + oy;
        u.path = [{ x: tx, y: ty }];
        u.homeX = tx;
        u.homeY = ty;
        u.startMoveDelay = idx * 0.12;
        const baseSpd = u.kind === 'sheep' ? 4.6 : u.kind === 'patriarch' ? 7.4 : 7.0;
        u.speed = baseSpd * (boost ? 1.18 : 1.0);
        u.task = { type: 'move', tx, ty };
      });

      this.spawnRingEffect(clampedX, clampedY, '#4ade80');
      return;
    }

    // 何烈山操控摩西；凡有亚当/夏娃在场的幕（第六日造人后、第 2 章全境）均允许自由点击走位探索；其余宇宙未受造异象幕仅移步镜头
    const controllable = this.units.filter((u) => {
      if (u.kind === 'moses') return true;
      if (u.isAdam || u.isFemale) return true;
      return false;
    });

    if (controllable.length === 0) return;

    controllable.forEach((u, idx) => {
      let tx = clampedX;
      let ty = clampedY;
      if (controllable.length === 2) {
        tx = clampedX + (u.isFemale ? 0.68 : -0.68);
        ty = clampedY + (u.isFemale ? -0.68 : 0.68);
      } else if (idx > 0) {
        tx = clampedX + ((idx % 3) - 1) * 0.7;
        ty = clampedY + Math.floor(idx / 3) * 0.7;
      }
      u.path = [{ x: tx, y: ty }];
      u.startMoveDelay = idx === 0 ? 0 : 0.18 + idx * 0.14;
      u.speed = (boost ? 4.5 : 4.0) * (idx === 0 ? 1.0 : 0.91);
      u.task = { type: 'move', tx, ty };
    });

    this.spawnRingEffect(clampedX, clampedY, '#fde047');
  },

  /** 当摩西稳步走到任务点旁时，渐进展开沙盘天地/地貌/生命演化，并将经文同步刻入羊皮卷 */
  completeSandtableTask(this: MacroWorld, task: SandtableTask): void {
    if (this.completedTaskIds.has(task.id)) return;
    if (task.id === 't_ch33_build_succoth' && this.succothEscort && this.succothEscort.phase !== 'done') return;
    this.completedTaskIds.add(task.id);
    this.activePendingTaskId = null;
    this.pendingTaskTimer = 0;

    // 让抵达圣迹点的摩西与亚当庄重驻足侍立，不再鲁莽穿模冲过头
    for (const u of this.units) {
      if (u.kind === 'moses' || u.kind === 'patriarch' || u.kind === 'villager') {
        u.path = [];
        u.task = { type: 'idle' };
      }
    }

    const ch = this.currentChapter;
    const [sV, eV] = task.unlockVerses;
    if (eV > (this.unlockedVerseMax[ch] ?? 0)) {
      this.unlockedVerseMax[ch] = eV;
    }
    if (sV > 0) {
      this.currentVerse = sV;
      // 新经文即将由真人朗读，读完前不提前催促进入下一幕
      this.beatNarrationDone = false;
    }

    this.stageFlashAlpha = 0.16;
    this.sound.playScriptureChime();
    const focus = task.id === 't_ch33_build_succoth' ? SUCCOTH_CAMP : { x: task.gx, y: task.gy };
    this.revealFogAt(focus.x, focus.y, 14.5);
    this.spawnCelebrationSparks(focus.x, focus.y, task.rewardToast);

    // 针对每一个具体任务渐进展开 2.5D 沙盘世界（与真人朗读时长相呼应，绝不 1 帧生硬瞬变）！
    switch (task.id) {
      case 't_ch1_light':
        this.creationStage = 'day1_light';
        this.day1LightProgress = 0.03;
        break;
      case 't_ch1_sky':
        this.creationStage = 'day2_sky';
        this.day2SkyProgress = 0.03;
        break;
      case 't_ch1_land':
        this.creationStage = 'day3_land_flora';
        this.landRevealProgress = 0.03;
        this.ch1FloraStage = 0;
        this.prevFloraStage = 0;
        this.floraWaveRadius = 999;
        this.revealFogAt(48, 22, 20);
        break;
      case 't_ch1_grass':
        this.prevFloraStage = this.ch1FloraStage;
        this.ch1FloraStage = 1;
        this.floraOrigin = { gx: task.gx, gy: task.gy };
        this.floraWaveRadius = 1.2;
        break;
      case 't_ch1_grain':
        this.prevFloraStage = this.ch1FloraStage;
        this.ch1FloraStage = 2;
        this.floraOrigin = { gx: task.gx, gy: task.gy };
        this.floraWaveRadius = 1.2;
        break;
      case 't_ch1_fruit':
        this.prevFloraStage = this.ch1FloraStage;
        this.ch1FloraStage = 3;
        this.floraOrigin = { gx: task.gx, gy: task.gy };
        this.floraWaveRadius = 1.2;
        this.revealFogAt(54, 18, 28);
        break;
      case 't_ch1_sun':
        this.ch1Day4SunLit = true;
        break;
      case 't_ch1_stars':
        this.ch1Day4StarsLit = true;
        break;
      case 't_ch1_whale':
        this.ch1Day5SeaLit = true;
        break;
      case 't_ch1_birds':
        this.ch1Day5BirdsLit = true;
        break;
      case 't_ch1_beasts':
        this.spawnDay6Beasts();
        break;
      case 't_ch1_humans': {
        const cHuman = plateUvToGrid('creation', 0.52, 0.35);
        this.spawnDay6Humans(cHuman.gx, cHuman.gy);
        break;
      }
      case 't_ch2_dust': {
        const dustPt = plateUvToGrid('eden', 0.50, 0.62);
        const adam = this.makeGuidedWalkableUnit(
          'patriarch',
          '亚当 · 男（有灵的活人）',
          dustPt.gx,
          dustPt.gy,
          3.6
        );
        adam.isAdam = true;
        this.units.push(adam);
        break;
      }
      case 't_ch2_trees': {
        this.creationStage = 'ch2_eden_rivers';
        const adam = this.units.find((u) => u.isAdam || u.kind === 'patriarch');
        if (adam) {
          const gardenStand = plateUvToGrid('eden', 0.50, 0.56);
          adam.name = '亚当（修理看守伊甸园）';
          adam.path = [{ x: gardenStand.gx, y: gardenStand.gy }];
          adam.task = { type: 'move', tx: gardenStand.gx, ty: gardenStand.gy };
        }
        break;
      }
      case 't_ch2_pishon':
        this.havilahGemsRevealed = true;
        this.revealedRiverIds.add(0);
        this.riverFlowProgress[0] = 0.04;
        this.revealFogAt(task.gx, task.gy, 15);
        break;
      case 't_ch2_gihon':
        this.revealedRiverIds.add(1);
        this.riverFlowProgress[1] = 0.04;
        this.revealFogAt(task.gx, task.gy, 14);
        break;
      case 't_ch2_tworivers':
        this.revealedRiverIds.add(2);
        this.revealedRiverIds.add(3);
        this.riverFlowProgress[2] = 0.04;
        this.riverFlowProgress[3] = 0.04;
        this.revealFogAt(task.gx, task.gy, 16);
        break;
      case 't_ch2_name1': {
        // 一公一母两只绵羊盖上名字印记后，各自沿着不同草坡小径悠然散步吃草！
        const walkAway = plateUvToGrid('eden', 0.30, 0.46);
        this.units
          .filter((u) => u.animalSpecies === 'sheep_pair')
          .forEach((s, i) => {
            const ox = i === 0 ? -0.65 : 0.85;
            const oy = i === 0 ? 0.55 : -0.65;
            s.name = '已起名：绵羊（一公一母）';
            s.speed = i === 0 ? 3.2 : 2.75;
            s.homeX = walkAway.gx + ox;
            s.homeY = walkAway.gy + oy;
            s.wanderTimer = 2.2 + i * 1.4;
            s.path = [{ x: walkAway.gx + ox, y: walkAway.gy + oy }];
          });
        break;
      }
      case 't_ch2_name2': {
        // 一公一母两只走兽各自缓步走向林地栖息，凸显亚当孤单一人！
        const walkAway = plateUvToGrid('eden', 0.70, 0.46);
        this.units
          .filter((u) => u.animalSpecies === 'lion')
          .forEach((l, i) => {
            const ox = i === 0 ? -0.7 : 0.9;
            const oy = i === 0 ? 0.6 : -0.55;
            l.name = '已起名：走兽雄狮（一公一母）';
            l.speed = i === 0 ? 3.3 : 2.85;
            l.homeX = walkAway.gx + ox;
            l.homeY = walkAway.gy + oy;
            l.wanderTimer = 2.4 + i * 1.5;
            l.path = [{ x: walkAway.gx + ox, y: walkAway.gy + oy }];
          });
        this.adamLonelyRealized = !this.completedTaskIds.has('t_ch2_eve');
        break;
      }
      case 't_ch2_eve': {
        this.adamLonelyRealized = false;
        this.creationStage = 'ch2_build_eve';
        const unionPt = plateUvToGrid('eden', 0.50, 0.60);
        let adam = this.units.find((u) => u.isAdam || u.kind === 'patriarch');
        if (!adam) {
          adam = this.makeGuidedWalkableUnit('patriarch', '亚当 · 男', unionPt.gx - 0.75, unionPt.gy + 0.75, 4.0);
          this.units.push(adam);
        }
        adam.isAdam = true;
        adam.name = '亚当 · 男';
        adam.x = unionPt.gx - 0.75;
        adam.y = unionPt.gy + 0.75;
        adam.facing = 0;
        adam.path = [];
        adam.task = { type: 'idle' };

        // 移除可能重复的旧夏娃单位，确保始终精确是「亚当（男）+ 夏娃（女）」成双并立！
        this.units = this.units.filter((u) => !u.isFemale);
        const eve = this.makeGuidedWalkableUnit(
          'villager',
          '夏娃 · 女',
          unionPt.gx + 0.75,
          unionPt.gy - 0.75,
          4.0
        );
        eve.isFemale = true;
        eve.facing = Math.PI * 0.5;
        this.units.push(eve);
        break;
      }
      case 't_ch33_arrange_family': {
        const { formationSlots } = this.getCh33Layout();
        const idxMap: Record<'rank1' | 'rank2' | 'rank3', number> = { rank1: 0, rank2: 0, rank3: 0 };
        this.units.forEach((u) => {
          const g = u.squadGroupKey;
          if (g !== 'rank1' && g !== 'rank2' && g !== 'rank3') return;
          const slotIdx = g === 'rank1' ? 0 : g === 'rank2' ? 1 : 2;
          const slot = formationSlots[slotIdx];
          const cols = g === 'rank3' ? 2 : 3;
          const idx = idxMap[g]++;
          const tx = slot.gx + ((idx % cols) - (cols - 1) / 2) * 1.05;
          const ty = slot.gy + Math.floor(idx / cols) * 0.62;
          const curGoalX = u.task?.type === 'move' ? u.task.tx : u.x;
          const curGoalY = u.task?.type === 'move' ? u.task.ty : u.y;
          if (Math.hypot(curGoalX - tx, curGoalY - ty) > 0.2) {
            u.path = [{ x: tx, y: ty }];
            u.speed = 9.2;
            u.startMoveDelay = idx * 0.04;
            u.task = { type: 'move', tx, ty };
          }
        });
        break;
      }
      case 't_ch33_seven_bows_hug': {
        const jacob = this.units.find((u) => u.kind === 'patriarch');
        const esau = this.units.find((u) => u.kind === 'raider');
        this.ch33BowCount = 7;
        this.ch33BowAnimActive = false;
        this.ch33EsauTension = 0;
        this.ch33EmbraceBubbleTimer = 8.5;
        if (jacob) {
          jacob.name = '雅各与以扫相拥而哭';
          jacob.bowTilt = 0;
          jacob.isEmbracing = true;
          jacob.facing = Math.PI * 0.35;
        }
        if (esau) {
          esau.name = '以扫（与弟弟相拥而哭）';
          esau.faction = 'ally';
          esau.path = [];
          esau.isHiddenInEmbrace = true;
        }
        this.units.forEach((u) => {
          if (u.kind === 'retainer') {
            u.faction = 'ally';
            u.isMateCompanion = true;
          }
        });
        this.units
          .filter((u) => u.squadGroupKey === 'rank1' || u.squadGroupKey === 'rank2')
          .forEach((v) => {
            v.isMateCompanion = true;
          });
        break;
      }
      case 't_ch33_offer_blessing': {
        const { meetPt } = this.getCh33Layout();
        this.ch33EmbraceBubbleTimer = 7.0;
        let gIdx = 0;
        this.units
          .filter((u) => u.squadGroupKey === 'esau_gift')
          .forEach((g) => {
            if (gIdx === 0) {
              g.name = '以扫已收下礼物';
              g.isMateCompanion = false;
            }
            const ox = (gIdx % 4) * 1.1;
            const oy = Math.floor(gIdx / 4) * 0.9;
            const tx = meetPt.gx + 0.9 + ox;
            const ty = meetPt.gy + 1.0 + oy;
            g.path = [{ x: tx, y: ty }];
            g.speed = 5.4;
            g.startMoveDelay = gIdx * 0.06;
            g.task = { type: 'move', tx, ty };
            gIdx++;
          });
        break;
      }
      case 't_ch33_build_succoth': {
        this.ch33SuccothHouseBuilt = true;
        this.ch33SuccothBoothsBuilt = true;
        this.ch33GuidedBuildSiteId = null;
        this.ch33GuidedBuildProgress = 0;
        this.ch33PendingBuildTask = null;
        this.builtSites['succoth'] = 'camp_tent';
        this.activeSiteId = 'succoth';
        this.activeCaravanRoute = null;
        break;
      }
      case 't_ch33_ford_jordan': {
        this.activeCaravanRoute = null;
        break;
      }
      case 't_ch33_shechem_altar': {
        this.ch33GuidedBuildSiteId = null;
        this.ch33GuidedBuildProgress = 0;
        this.ch33PendingBuildTask = null;
        this.ch33LandPurchased = true;
        this.ch33SilverPieces = 0;
        this.builtSites['shechem'] = 'altar';
        this.activeSiteId = 'shechem';
        this.activeCaravanRoute = null;
        break;
      }
    }

    const nextTask = this.getNextIncompleteTask();
    if (nextTask) {
      this.revealFogAt(nextTask.gx, nextTask.gy, 8.5);
    }

    const allDone = this.areAllCurrentBeatTasksDone();
    if (allDone) {
      this.beatReadyForNext = true;
    }

    this.saveState();

    if (this.onTaskCompleted) {
      this.onTaskCompleted(ch, task, allDone);
    }
  },

};
