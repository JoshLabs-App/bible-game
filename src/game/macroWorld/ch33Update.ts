import { SUCCOTH_CAMP } from "../succothEscort";
import { Ch33RankGroup } from "./types";
import type { MacroWorld } from "../macroWorld";

export const macroCh33UpdateMethods = {
  updateCh33Showcase(this: MacroWorld, dt: number): void {
    const escort = this.succothEscort;
    if (escort) {
      const prevEscortPhase = escort.phase;
      const escortEvt = escort.update(dt);
      if (escortEvt.newLag) this.sound.playLivestockAmbient('bell');
      if (escortEvt.strainTriggered) {
        this.sound.playWarningTone();
        this.triggerCameraShake(1.4, 0.16);
        if (!this.ch33EscortStrainVoicePlayed) {
          this.ch33EscortStrainVoicePlayed = true;
          this.onCh33VoiceEvent?.('n_05', { allowInterruptDialogue: true });
        }
      }
      // 无论宽路或捷径抵岔路口进入 33:15 抉择时，立即亮播 d_11（右·以扫留随从）
      if (prevEscortPhase !== 'esau_escort_choice' && escort.phase === 'esau_escort_choice') {
        this.onCh33VoiceEvent?.('d_11');
      }
      // 全队抵达疏割营地准备盖房搭棚时，自动推近至 1.44（1.42–1.52）
      if (prevEscortPhase !== 'ready_house' && escort.phase === 'ready_house') {
        this.onFocusCameraToGrid?.(SUCCOTH_CAMP.x, SUCCOTH_CAMP.y, true, 1.44, false);
      }
    }

    // 更新第 33 章画内对话气泡与沙地浅脚印生命周期
    for (let i = this.ch33SpeechBubbles.length - 1; i >= 0; i--) {
      const b = this.ch33SpeechBubbles[i];
      b.life -= dt;
      if (b.unitId) {
        const speakerUnit = this.units.find((u) => u.id === b.unitId);
        if (speakerUnit) {
          b.gx = speakerUnit.x;
          b.gy = speakerUnit.y;
        }
      }
      if (b.life <= 0) {
        this.ch33SpeechBubbles.splice(i, 1);
      }
    }
    for (let i = this.ch33SandFootprints.length - 1; i >= 0; i--) {
      this.ch33SandFootprints[i].life -= dt;
      if (this.ch33SandFootprints[i].life <= 0) {
        this.ch33SandFootprints.splice(i, 1);
      }
    }

    // 第一幕开场远景（0.64）停留 ~1.4s -> 自动平滑推近至家眷近景（1.56）
    if (
      this.guidedBeatIndex === 0 &&
      !this.ch33Act1IntroZoomDone &&
      !this.completedTaskIds.has('t_ch33_arrange_family')
    ) {
      this.ch33Act1IntroTimer -= dt;
      if (this.ch33Act1IntroTimer <= 0) {
        this.ch33Act1IntroZoomDone = true;
        const { jabbokPt } = this.getCh33Layout();
        this.onFocusCameraToGrid?.(jabbokPt.gx - 0.35, jabbokPt.gy + 1.15, true, 1.56, true);
        // 开场仅播 n_01（创 33:1 旁白解说），不编造排阵对白
        this.onCh33VoiceEvent?.('n_01');
      }
    }

    // 整队阶段：未入列家眷呈现轻微左右顾盼
    if (
      this.guidedBeatIndex === 0 &&
      !this.completedTaskIds.has('t_ch33_arrange_family') &&
      this.ch33ArrangeResetTimer <= 0
    ) {
      const { jabbokPt, esauCampPt } = this.getCh33Layout();
      const baseFacing = Math.atan2(esauCampPt.gy - jabbokPt.gy, esauCampPt.gx - jabbokPt.gx);
      this.units.forEach((u, idx) => {
        const g = u.squadGroupKey;
        if ((g === 'rank1' || g === 'rank2' || g === 'rank3') && !this.ch33RankOrder.includes(g) && u.path.length === 0) {
          u.facing = baseFacing + Math.sin(this.timeSec * 1.65 + idx * 1.37) * 0.48;
        }
      });
    }

    if (this.ch33EmbraceBubbleTimer > 0) {
      this.ch33EmbraceBubbleTimer = Math.max(0, this.ch33EmbraceBubbleTimer - dt);
    }
    if (this.ch33WarningTimer > 0) {
      this.ch33WarningTimer = Math.max(0, this.ch33WarningTimer - dt);
      if (this.ch33WarningTimer === 0) this.ch33WarningText = '';
    }
    if (this.ch33CovenantEchoTimer > 0) {
      this.ch33CovenantEchoTimer = Math.max(0, this.ch33CovenantEchoTimer - dt);
    }
    if (this.ch33ArrangeResetTimer > 0) {
      this.ch33ArrangeResetTimer = Math.max(0, this.ch33ArrangeResetTimer - dt);
      if (this.ch33ArrangeResetTimer === 0) {
        this.resetCh33FamilyRanks();
      }
    }

    // 第一幕：雅各慢步实走（walking）-> 到位停顿俯伏（bowing）-> 回正（idle / 触发 esau_run）
    if (this.guidedBeatIndex === 0 && this.ch33BowPhase !== 'idle') {
      this.ch33BowPhaseTimer += dt;
      const { bowWaypoints, meetPt } = this.getCh33Layout();
      const wp = bowWaypoints[Math.max(0, Math.min(6, this.ch33BowTargetStep - 1))];
      const jacob = this.units.find((u) => u.kind === 'patriarch');

      if (this.ch33BowPhase === 'walking') {
        if (jacob) {
          this.ch33BowFootprintTimer += dt;
          if (this.ch33BowFootprintTimer >= 0.145) {
            this.ch33BowFootprintTimer = 0;
            this.ch33BowFootprintLeft = !this.ch33BowFootprintLeft;
            this.ch33SandFootprints.push({
              gx: jacob.x,
              gy: jacob.y,
              angle: jacob.facing,
              isLeft: this.ch33BowFootprintLeft,
              life: 6.5,
              maxLife: 6.5,
            });
            if (this.ch33SandFootprints.length > 48) {
              this.ch33SandFootprints.shift();
            }
            this.spawnJuiceEffect('dust_puff', jacob.x, jacob.y, 1);
          }
        }
        const arrived =
          !jacob ||
          !wp ||
          jacob.path.length === 0 ||
          Math.hypot(jacob.x - wp.gx, jacob.y - wp.gy) <= 0.18 ||
          this.ch33BowPhaseTimer >= 1.2; // 1.2s 超时兜底平滑收敛
        if (arrived) {
          if (jacob && wp) {
            jacob.x = wp.gx;
            jacob.y = wp.gy;
            jacob.path = [];
            jacob.task = { type: 'idle' };
            jacob.facing = Math.atan2(meetPt.gy - wp.gy, meetPt.gx - wp.gx);
            jacob.bowTilt = 0.28;
            jacob.name = `雅各（第 ${this.ch33BowTargetStep} 次俯伏）`;
          }
          this.ch33BowCount = this.ch33BowTargetStep;
          this.ch33BowPhase = 'bowing';
          this.ch33BowPhaseTimer = 0;
          this.ch33EsauTension = this.computeCh33EsauTensionForStep(this.ch33BowCount);
          this.sound.playBowStep(this.ch33BowCount);
          if (this.ch33BowCount === 7) {
            this.onCh33ScriptureCard?.('gen_33_3');
          }
          if (wp) {
            this.spawnJuiceEffect('golden_ripple', wp.gx, wp.gy, 1);
            this.spawnJuiceEffect('dust_puff', wp.gx, wp.gy, 2);
            this.effects.push({
              id: `fx_${this.uidSeq++}`,
              x: wp.gx,
              y: wp.gy,
              z: 30,
              vx: 0,
              vy: 0,
              vz: 14,
              life: 1.05,
              maxLife: 1.05,
              color: this.ch33BowCount === 7 ? '#fde047' : '#f7edda',
              size: 13,
              text: this.ch33BowCount === 7 ? '第七次俯伏 · 以扫跑来迎接！' : `俯伏在地 ${this.ch33BowCount} / 7`,
              kind: 'text',
            });
          }
        }
      } else if (this.ch33BowPhase === 'bowing') {
        const isFinalBow = this.ch33BowCount >= 7;
        const animDur = 0.8; // 0.75–0.85s 到位停顿俯伏起身
        // 第 7 拜起身后保持原地凝望停顿至 3.1s，让 创 33:3 高光经文卡完整展示 3.0s
        const holdDur = isFinalBow ? 3.1 : animDur;
        const t = this.ch33BowPhaseTimer;
        if (jacob && !jacob.isEmbracing) {
          if (t < 0.22) {
            jacob.bowTilt = 0.25 + (t / 0.22) * 0.75;
          } else if (t < 0.56) {
            jacob.bowTilt = 1.0;
          } else if (t < animDur) {
            jacob.bowTilt = Math.max(0, 1 - (t - 0.56) / (animDur - 0.56));
          } else {
            jacob.bowTilt = 0;
          }
        }
        const bowDone = t >= holdDur;
        if (bowDone) {
          this.ch33BowPhase = 'idle';
          this.ch33BowPhaseTimer = 0;
          if (jacob && !jacob.isEmbracing) {
            jacob.bowTilt = 0;
          }
          if (isFinalBow) {
            // 第 7 步完成：微拉 1.38 看以扫从远处独自奔来（创 33:4，无自创台词）
            this.ch33EmbraceSeqPhase = 'esau_run';
            this.ch33EmbraceSeqTimer = 0;
            this.ch33EsauTension = 0;
            const esau = this.units.find((u) => u.kind === 'raider');
            if (esau && jacob) {
              esau.faction = 'ally';
              esau.name = '以扫（跑来迎接雅各）';
              const targetX = jacob.x + 0.58;
              const targetY = jacob.y + 0.32;
              const runDist = Math.hypot(esau.x - targetX, esau.y - targetY);
              esau.speed = Math.max(2.6, Math.min(6.4, runDist / 2.2));
              esau.path = [{ x: targetX, y: targetY }];
              esau.task = { type: 'move', tx: targetX, ty: targetY };
              this.onFocusCameraToGrid?.(
                jacob.x * 0.55 + esau.x * 0.45,
                jacob.y * 0.55 + esau.y * 0.45,
                true,
                1.38,
                false
              );
            }
            this.units.forEach((u) => {
              if (u.kind === 'retainer') u.faction = 'ally';
            });
          }
        }
      }
    }

    // 第一幕第 7 拜后：以扫奔跑相拥（1.38）-> 抱颈特写（1.80，创 33:4）-> 退镜 1.36 问家眷（创 33:5 d_01→d_02）与三列下拜
    if (this.ch33EmbraceSeqPhase !== 'none' && this.ch33EmbraceSeqPhase !== 'done') {
      this.ch33EmbraceSeqTimer += dt;
      if (this.ch33EmbraceSeqPhase === 'embracing' || this.ch33EmbraceSeqPhase === 'family_bow') {
        this.ch33EmbraceTotalTimer += dt;
      }
      const jacob = this.units.find((u) => u.kind === 'patriarch');
      const esau = this.units.find((u) => u.kind === 'raider');

      if (this.ch33EmbraceSeqPhase === 'esau_run') {
        if (esau && !esau.isHiddenInEmbrace && Math.random() < dt * 6.0) {
          this.spawnJuiceEffect('dust_puff', esau.x, esau.y, 1);
        }
        const closeEnough =
          !esau || !jacob || esau.path.length === 0 || Math.hypot(esau.x - jacob.x, esau.y - jacob.y) < 1.15;
        const readyForEmbrace =
          (closeEnough && this.ch33EmbraceSeqTimer >= 2.0) || this.ch33EmbraceSeqTimer >= 2.75;
        if (readyForEmbrace) {
          this.ch33EmbraceSeqPhase = 'embracing';
          this.ch33EmbraceSeqTimer = 0;
          this.ch33EmbraceTotalTimer = 0;
          this.ch33EmbraceBubbleTimer = 11.5;
          if (jacob) {
            jacob.bowTilt = 0;
            jacob.isEmbracing = true;
            jacob.name = '雅各与以扫相拥而哭';
          }
          if (esau) {
            if (jacob) {
              esau.x = jacob.x + 0.45;
              esau.y = jacob.y + 0.25;
            }
            esau.path = [];
            esau.isHiddenInEmbrace = true;
          }
          if (jacob) {
            this.spawnJuiceEffect('golden_ripple', jacob.x, jacob.y, 3);
            // 兄弟相拥期间，后方三列家眷先行缓步靠拢至观礼/下拜预备位，确保切回 1.36x 时全员入画
            this.marchCh33FamilyToBowTargets(5.4, true);
            // 推入 1.80 特写看相拥哭泣，配 创 33:4 经文卡庄重留白
            this.onFocusCameraToGrid?.(jacob.x, jacob.y, true, 1.80, false);
          }
          this.onCh33ScriptureCard?.('gen_33_4');
        }
      } else if (this.ch33EmbraceSeqPhase === 'embracing') {
        // 创 33:4 高光经文卡完整展示 3.0s 后，退镜至 1.36 并亮播 创 33:5 原典问答（d_01 右·以扫 → d_02 左·雅各）
        if (this.ch33EmbraceSeqTimer >= 3.15) {
          this.ch33EmbraceSeqPhase = 'family_bow';
          this.ch33EmbraceSeqTimer = 0;
          this.ch33FamilyBowStage = 0;
          this.ch33FamilyBowStageTimer = 0;
          const { meetPt } = this.getCh33Layout();
          const familyCenterX = (jacob ? jacob.x : meetPt.gx) - 2.3;
          const familyCenterY = (jacob ? jacob.y : meetPt.gy) + 0.45;
          this.onFocusCameraToGrid?.(familyCenterX, familyCenterY, true, 1.36, false);
          this.marchCh33FamilyToBowTargets(8.8, false);
          this.onCh33VoiceEvent?.('d_01', {
            followUpClipIds: ['d_02'],
            canPlayFollowUp: () =>
              this.currentChapter === 33 &&
              this.guidedBeatIndex === 0 &&
              (this.ch33EmbraceSeqPhase === 'family_bow' || this.ch33EmbraceSeqPhase === 'done'),
          });
        }
      } else if (this.ch33EmbraceSeqPhase === 'family_bow') {
        const { meetPt } = this.getCh33Layout();
        const targets = this.getCh33FamilyBowTargets();
        this.ch33FamilyBowStageTimer += dt;
        const setGroupBow = (group: Ch33RankGroup, tilt: number) => {
          this.units.forEach((u) => {
            if (u.squadGroupKey !== group) return;
            if (tilt > 0) {
              u.path = [];
              u.task = { type: 'idle' };
              u.facing = Math.atan2(meetPt.gy - u.y, meetPt.gx - u.x);
            }
            u.bowTilt = tilt;
          });
        };

        if (this.ch33FamilyBowStage === 0) {
          // 等待第一列稳稳走入 1.36x 镜头并停步落位（含 1.35s 安全兜底）
          if (this.isCh33RankSettledAtBowTarget('rank1', targets) || this.ch33FamilyBowStageTimer >= 1.35) {
            this.ch33FamilyBowStage = 1;
            this.ch33FamilyBowStageTimer = 0;
            this.sound.playBowStep(1);
          }
        } else if (this.ch33FamilyBowStage === 1) {
          const p = Math.min(1, this.ch33FamilyBowStageTimer / 0.95);
          setGroupBow('rank1', p < 1 ? Math.sin(p * Math.PI) * 0.9 : 0);
          if (p >= 1 && (this.isCh33RankSettledAtBowTarget('rank2', targets) || this.ch33FamilyBowStageTimer >= 1.55)) {
            setGroupBow('rank1', 0);
            this.ch33FamilyBowStage = 2;
            this.ch33FamilyBowStageTimer = 0;
            this.sound.playBowStep(2);
          }
        } else if (this.ch33FamilyBowStage === 2) {
          const p = Math.min(1, this.ch33FamilyBowStageTimer / 0.95);
          setGroupBow('rank2', p < 1 ? Math.sin(p * Math.PI) * 0.9 : 0);
          if (p >= 1 && (this.isCh33RankSettledAtBowTarget('rank3', targets) || this.ch33FamilyBowStageTimer >= 1.55)) {
            setGroupBow('rank2', 0);
            this.ch33FamilyBowStage = 3;
            this.ch33FamilyBowStageTimer = 0;
            this.sound.playBowStep(3);
          }
        } else if (this.ch33FamilyBowStage === 3) {
          const p = Math.min(1, this.ch33FamilyBowStageTimer / 1.0);
          setGroupBow('rank3', p < 1 ? Math.sin(p * Math.PI) * 0.9 : 0);
          if (p >= 1) {
            setGroupBow('rank3', 0);
            // 确保 33:5 原典问答（d_01 3.0s + d_02 3.82s）自然播毕（12.5s 上限兜底防卡死）后，再切入 n_02（33:6–7 旁白）
            const embraceVoiceActive =
              (this.isCh33VoiceClipActive?.('d_01') ?? false) ||
              (this.isCh33VoiceClipActive?.('d_02') ?? false);
            const readyForN02 =
              (this.ch33EmbraceTotalTimer >= 8.4 && !embraceVoiceActive) ||
              this.ch33EmbraceTotalTimer >= 12.5;
            if (readyForN02) {
              this.ch33EmbraceSeqPhase = 'done';
              this.onCh33VoiceEvent?.('n_02', { allowInterruptDialogue: true });
              const bowTask = this.getCurrentGuidedBeat()?.tasks.find((task) => task.id === 't_ch33_seven_bows_hug');
              if (bowTask) this.completeSandtableTask(bowTask);
            }
          }
        }
      }
    }

    // 第三幕：涉渡约旦河水波演出 -> 持续跟拍进驻示剑城东 -> 全员落位后再切买地近景（创 33:18）
    if (this.ch33FordWading) {
      this.ch33FordTimer += dt;
      const { fordPt, shechemPt } = this.getCh33Layout();
      const jacob = this.units.find((u) => u.kind === 'patriarch');
      const destX = shechemPt.gx + 1.1;
      const destY = shechemPt.gy + 1.4;

      if (this.ch33FordStage === 'wading' || this.ch33FordStage === 'none') {
        if (Math.random() < dt * 4.5 && jacob) {
          this.spawnJuiceEffect('water_ripple', jacob.x, jacob.y, 1);
        }
        const crossedFord =
          this.ch33FordTimer >= 1.15 &&
          (!jacob ||
            jacob.path.length === 0 ||
            Math.hypot(jacob.x - fordPt.gx, jacob.y - fordPt.gy) < 2.8 ||
            this.ch33FordTimer >= 1.85);
        if (crossedFord) {
          this.ch33FordStage = 'marching_shechem';
          this.ch33FordTimer = 0;
          this.marchAllUnitsTo(destX, destY, false, true);
          // 提速平稳护送全队推进至示剑城东，避免玩家长时间等待且不出现空草地切镜
          this.units.forEach((u) => {
            if (u.faction !== 'player') return;
            u.speed = u.kind === 'patriarch' ? 16.5 : u.kind === 'villager' ? 15.2 : 14.0;
            u.startMoveDelay = Math.min(u.startMoveDelay ?? 0, 0.25);
          });
          if (jacob) {
            this.onFocusCameraToGrid?.(jacob.x, jacob.y, true, 1.14, true);
          }
        }
      } else if (this.ch33FordStage === 'marching_shechem') {
        const arrivedShechem =
          !jacob ||
          jacob.path.length === 0 ||
          Math.hypot(jacob.x - destX, jacob.y - destY) < 2.6 ||
          this.ch33FordTimer >= 3.2;
        if (arrivedShechem) {
          // 若个别队尾因帧率偏慢尚未落位，平滑聚拢至示剑城东营区，确保 1.45x 买地近景全员在场
          let idx = 0;
          this.units.forEach((u) => {
            if (u.faction !== 'player') return;
            if (Math.hypot(u.x - destX, u.y - destY) > 6.5) {
              const ox = u.kind === 'patriarch' ? 0 : ((idx % 4) - 1.5) * 1.05;
              const oy = u.kind === 'patriarch' ? 0 : 0.7 + Math.floor(idx / 4) * 0.72;
              u.x = destX + ox;
              u.y = destY + oy;
              u.path = [];
              u.task = { type: 'idle' };
            }
            idx++;
          });
          this.activeCaravanRoute = null;
          this.ch33FordWading = false;
          this.ch33FordStage = 'none';
          const fordTask = this.getCurrentGuidedBeat()?.tasks.find((t) => t.id === 't_ch33_ford_jordan');
          if (fordTask) this.completeSandtableTask(fordTask);
          this.onFocusCameraToGrid?.(shechemPt.gx + 0.6, shechemPt.gy + 0.8, true, 1.45, false);
        }
      }
    }
  },
};
