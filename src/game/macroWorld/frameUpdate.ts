import { MIDDLE_EAST_SITES } from "../../data/worldGeographyAndEras";
import type { MacroWorld } from "../macroWorld";

export const macroFrameUpdateMethods = {
  update(this: MacroWorld, dt: number): void {
    this.timeSec += dt;

    // 战争迷雾火把式柔和外扩
    for (const z of this.revealedFogZones) {
      if (z.curR < z.r) {
        z.curR = Math.min(z.r, z.curR + dt * 8.5);
      }
    }

    // 西奈山序幕：山巅降火光柱渐隐与荆棘圣火渐燃动画
    if (this.sinaiBeamProgress > 0) {
      this.sinaiBeamProgress = Math.max(0, this.sinaiBeamProgress - dt * 0.62);
    }
    if (this.sinaiFireProgress < this.sinaiFireTarget) {
      this.sinaiFireProgress = Math.min(this.sinaiFireTarget, this.sinaiFireProgress + dt * 0.68);
    }

    // 头一日太初之光、第二日穹苍、第三日旱地与三阶草木波纹、伊甸四河的从容演化
    if (this.creationStage === 'day1_light' && this.day1LightProgress < 1) {
      this.day1LightProgress = Math.min(1, this.day1LightProgress + dt * 0.72);
    }
    if (this.creationStage === 'day2_sky' && this.day2SkyProgress < 1) {
      this.day2SkyProgress = Math.min(1, this.day2SkyProgress + dt * 0.65);
    }
    if (this.landRevealProgress > 0 && this.landRevealProgress < 1) {
      this.landRevealProgress = Math.min(1, this.landRevealProgress + dt * 0.18);
    }
    if (this.floraWaveRadius < 90) {
      this.floraWaveRadius = Math.min(999, this.floraWaveRadius + dt * 11.5);
    }
    for (const rIdx of [0, 1, 2, 3]) {
      if (this.revealedRiverIds.has(rIdx) && (this.riverFlowProgress[rIdx] ?? 0) < 1) {
        this.riverFlowProgress[rIdx] = Math.min(1, (this.riverFlowProgress[rIdx] ?? 0) + dt * 0.27);
      }
    }

    if (this.stageFlashAlpha > 0) {
      this.stageFlashAlpha = Math.max(0, this.stageFlashAlpha - dt * 0.35);
    }

    const targetFlood = this.weather === 'flood' ? 0.72 : 0;
    this.floodLevel += (targetFlood - this.floodLevel) * Math.min(1, dt * 1.8);

    for (const u of this.units) {
      u.animTime += dt;
      if (this.succothEscort && u.succothTravel !== undefined) {
        this.succothEscort.advanceMember(u, dt);
        if (u === this.succothEscort.leader && u.path.length > 0) this.revealFogAt(u.x, u.y, 9.5);
        continue;
      }
      if ((u.startMoveDelay ?? 0) > 0) {
        u.startMoveDelay = Math.max(0, (u.startMoveDelay ?? 0) - dt);
        continue;
      }
      if (u.path.length > 0) {
        u.isGrazing = false;
        const next = u.path[0];
        const dx = next.x - u.x;
        const dy = next.y - u.y;
        const dist = Math.hypot(dx, dy);
        const step = u.speed * dt;
        if (dist > 0) u.facing = Math.atan2(dy, dx);
        if (dist <= step) {
          u.x = next.x;
          u.y = next.y;
          u.path.shift();
        } else {
          u.x += (dx / dist) * step;
          u.y += (dy / dist) * step;
        }

        if (this.isGuidedChapter() && (u.kind === 'moses' || u.kind === 'patriarch')) {
          this.revealFogAt(u.x, u.y, 9.5);
        }
      } else {
        if (u.task.type === 'move') {
          u.task = { type: 'idle' };
        }
        // 沙盘生态 AI：旷野羊群、伊甸鹿群/绵羊/雄狮与营地随从在不执行任务时，围绕栖息点自然缓步散步、驻足低头吃草！
        const isAmbientCreature = u.kind === 'sheep' || u.kind === 'ark_pair';
        const isAmbientCompanion =
          !this.isGuidedChapter() &&
          !this.activeBuildSiteId &&
          !this.activeMarchTargetSiteId &&
          (u.kind === 'villager' || u.kind === 'retainer') &&
          !u.isFemale;
        if ((isAmbientCreature || isAmbientCompanion) && u.task.type === 'idle' && !u.boarded) {
          u.wanderTimer = (u.wanderTimer ?? 1.2) - dt;
          if (u.wanderTimer <= 0) {
            const hx = u.homeX ?? u.x;
            const hy = u.homeY ?? u.y;
            if (isAmbientCreature && (!u.isGrazing || Math.random() < 0.72)) {
              // 牛羊毛驴平时绝大多数时间安静驻足低头吃草（2.6~5.2秒），偶尔才缓步挪一两步，彻底告别烦躁乱跑！
              if (!u.isGrazing || Math.random() < 0.55) {
                u.isGrazing = true;
                u.wanderTimer = 2.6 + Math.random() * 2.8;
              } else {
                u.isGrazing = false;
                const isWaitingNaming =
                  this.creationStage === 'ch2_name_animals' && u.name.startsWith('待起名');
                const radius = isWaitingNaming ? 0.85 : 1.35;
                const ang = Math.random() * Math.PI * 2;
                const r = (0.4 + Math.random() * 0.6) * radius;
                const tx = Math.max(2.5, Math.min(this.mapSize - 2.5, hx + Math.cos(ang) * r));
                const ty = Math.max(2.5, Math.min(this.mapSize - 2.5, hy + Math.sin(ang) * r));
                if (this.isWalkable(Math.floor(tx), Math.floor(ty))) {
                  u.speed = 0.85 + Math.random() * 0.45;
                  u.path = [{ x: tx, y: ty }];
                }
                u.wanderTimer = 1.8 + Math.random() * 2.2;
              }
            } else {
              u.isGrazing = false;
              const radius = isAmbientCreature ? 1.4 : 1.35;
              const ang = Math.random() * Math.PI * 2;
              const r = (0.5 + Math.random() * 0.5) * radius;
              const tx = Math.max(2.5, Math.min(this.mapSize - 2.5, hx + Math.cos(ang) * r));
              const ty = Math.max(2.5, Math.min(this.mapSize - 2.5, hy + Math.sin(ang) * r));
              if (this.isWalkable(Math.floor(tx), Math.floor(ty))) {
                u.speed = isAmbientCreature ? 0.95 + Math.random() * 0.45 : 1.65;
                u.path = [{ x: tx, y: ty }];
              }
              u.wanderTimer = 1.6 + Math.random() * 2.0;
            }
          }
        }
      }
    }

    // 旷野牧群自然环境声触发器：只要场上有绵羊、牛群、骆驼或毛驴，每隔 3.8~7.5 秒轻柔响起一声羊咩、牛哞、驼吟或铜牧铃！
    const livestockUnits = this.units.filter(
      (u) => !u.boarded && (u.kind === 'sheep' || u.kind === 'ark_pair')
    );
    if (livestockUnits.length > 0) {
      this.livestockSoundTimer -= dt;
      if (this.livestockSoundTimer <= 0) {
        const pick = livestockUnits[Math.floor(Math.random() * livestockUnits.length)];
        const sp = pick.animalSpecies;
        if (Math.random() < 0.22) {
          this.sound.playLivestockAmbient('bell');
        } else if (sp === 'cattle') {
          this.sound.playLivestockAmbient('cattle');
        } else if (sp === 'camel') {
          this.sound.playLivestockAmbient('camel');
        } else if (sp === 'donkey') {
          this.sound.playLivestockAmbient('donkey');
        } else if (pick.kind === 'sheep' || sp === 'sheep_pair') {
          this.sound.playLivestockAmbient('sheep');
        }
        this.livestockSoundTimer = 3.8 + Math.random() * 3.7;
      }
    }

    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - dt);
      if (this.cameraShakeTimer === 0) this.cameraShakeIntensity = 0;
    }

    // 第 33 章专属实时状态机与精细演出更新（彻底替代通用距离自动完成）
    if (this.currentChapter === 33) {
      this.updateCh33Showcase(dt);
    }

    if (this.usesScriptureJourney()) {
      const task = this.getNextIncompleteTask();
      const hero = this.units.find((u) => u.kind === 'patriarch' && u.faction === 'player');
      if (task && hero && this.activePendingTaskId === task.id && hero.path.length === 0) {
        const target = this.getWitnessGround(task);
        if (target && Math.hypot(hero.x - target.gx - 0.5, hero.y - target.gy - 0.5) <= 0.8) {
          this.completeSandtableTask(task);
        }
      }
    // 第 1–2 章保留原有抵达触发（第 33 章已完全交由显式玩家交互状态机驱动，彻底杜绝开局第 0 帧误判自动完成！）
    } else if (this.isGuidedChapter() && this.currentChapter !== 33) {
      const beat = this.getCurrentGuidedBeat();
      if (beat && !this.ch33BowAnimActive && !this.ch33GuidedBuildSiteId) {
        const walkers = this.units.filter((u) => {
          if (u.kind === 'moses') return true;
          if (this.currentChapter === 33 && u.faction === 'player' && (u.kind === 'patriarch' || u.kind === 'sheep' || u.kind === 'villager')) {
            return true;
          }
          if (
            u.isAdam &&
            (beat.id === 'ch2_b3_guard' || (beat.id === 'ch2_b4_eve' && !this.completedTaskIds.has('t_ch2_eve')))
          ) {
            return true;
          }
          return false;
        });

        if (this.activePendingTaskId && this.activePendingTaskId !== 't_ch33_build_succoth') {
          this.pendingTaskTimer += dt;
        }

        if (walkers.length > 0) {
          for (const t of beat.tasks) {
            if (t.id === 't_ch33_build_succoth') continue;
            if (this.completedTaskIds.has(t.id) || !this.isTaskVisibleInCurrentState(t)) continue;
            const jacob = this.units.find((u) => u.kind === 'patriarch');
            const triggerUnit =
              t.id === 't_ch33_offer_blessing'
                ? this.units.find((u) => u.kind === 'sheep') || jacob
                : t.id === 't_ch33_arrange_family'
                  ? this.units.find((u) => u.kind === 'villager') || jacob
                  : jacob || walkers[0];

            const nearHero = triggerUnit
              ? Math.hypot(triggerUnit.x - t.gx, triggerUnit.y - t.gy) <= 2.1
              : walkers.some((w) => Math.hypot(w.x - t.gx, w.y - t.gy) <= 1.5);
            const finishedWalkNearShore =
              this.activePendingTaskId === t.id &&
              this.pendingTaskTimer > 1.1 &&
              walkers.every((w) => w.path.length === 0) &&
              walkers.some((w) => Math.hypot(w.x - t.gx, w.y - t.gy) <= 4.5);
            const timedOutOnTarget =
              this.activePendingTaskId === t.id && this.pendingTaskTimer >= 8.5;

            if (nearHero || finishedWalkNearShore || timedOutOnTarget) {
              if (!nearHero && timedOutOnTarget && jacob) {
                jacob.x = t.gx - 0.4;
                jacob.y = t.gy + 0.5;
                jacob.path = [];
              }

              // 第 33 章特殊演出拦截：① 七次俯伏先播 7 次俯身动画再结算；② 疏割搭棚与示剑筑坛先播《帝国时代》落锤施工进度条再结算！
              if (t.id === 't_ch33_seven_bows_hug' && this.ch33BowCount < 7) {
                if (jacob) {
                  jacob.path = [];
                  jacob.task = { type: 'idle' };
                  jacob.facing = Math.PI * 0.38;
                }
                this.ch33BowAnimActive = true;
                this.ch33BowStepTimer = 0.22; // 立即触发第 1 次俯伏
                break;
              }

              if (t.id === 't_ch33_shechem_altar') {
                const siteKey = 'shechem';
                this.ch33GuidedBuildSiteId = siteKey;
                this.ch33GuidedBuildProgress = 8;
                this.ch33PendingBuildTask = t;
                this.activeCaravanRoute = null;
                this.units.forEach((u) => {
                  if (u.faction === 'player' && (u.kind === 'patriarch' || u.kind === 'villager')) {
                    u.path = [];
                    u.task = { type: 'build', buildingId: siteKey };
                  }
                });
                if (siteKey === 'shechem' && !this.ch33LandPurchased) {
                  this.ch33LandPurchased = true;
                  this.ch33SilverPieces = 0;
                  this.effects.push({
                    id: `fx_${this.uidSeq++}`,
                    x: t.gx,
                    y: t.gy,
                    z: 34,
                    vx: 0,
                    vy: 0,
                    vz: 16,
                    life: 2.3,
                    maxLife: 2.3,
                    color: '#e2e8f0',
                    size: 13.5,
                    text: '⚖ 称付 100 块银子（Qesitah）向哈抹子孙立契买地！',
                    kind: 'text',
                  });
                }
                break;
              }

              this.completeSandtableTask(t);
              break;
            }
          }
        } else if (this.activePendingTaskId && this.pendingTaskTimer >= 0.55) {
          const pending = beat.tasks.find((t) => t.id === this.activePendingTaskId);
          if (pending && pending.id !== 't_ch33_build_succoth' && !this.completedTaskIds.has(pending.id) && this.isTaskVisibleInCurrentState(pending)) {
            this.completeSandtableTask(pending);
          }
        }
      }
    }

    if (this.activeMarchTargetSiteId) {
      const targetSite = MIDDLE_EAST_SITES[this.activeMarchTargetSiteId];
      const hero = this.units[0];
      if (targetSite && hero) {
        const d = Math.hypot(hero.x - (targetSite.gx + 0.5), hero.y - (targetSite.gy + 1.4));
        if (d < 2.2 || hero.path.length === 0) {
          const title = `已率队抵达【${targetSite.name}】`;
          this.activeMarchTargetSiteId = null;
          this.completeCurrentCheckpoint(title);
        }
      }
    }

    if (this.activeBuildSiteId) {
      const prevTick = Math.floor(this.activeBuildProgress / 25);
      this.activeBuildProgress = Math.min(100, this.activeBuildProgress + dt * 44);
      const curTick = Math.floor(this.activeBuildProgress / 25);
      if (curTick > prevTick) {
        this.sound.playWorkHit('stone');
      }
      if (this.activeBuildProgress >= 100) {
        const plan = this.getPlan(this.currentChapter);
        const mName = plan.checkpoint.monumentName || '圣约纪念坛';
        this.units.forEach((u) => {
          u.task = { type: 'idle' };
        });
        this.completeCurrentCheckpoint(`落成圣约古迹：${mName}`);
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.effects.splice(i, 1);
        continue;
      }
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      fx.z += fx.vz * dt;
      if (fx.kind === 'particle') {
        fx.vz -= 38 * dt;
      }
    }
  },
};
