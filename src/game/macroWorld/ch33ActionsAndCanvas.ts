import { buildHistoricalCaravanRoute } from '../../data/ancientRoadsKm';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { Unit } from '../../types';
import { SUCCOTH_CAMP, SuccothEscort, SuccothEscortAction } from '../succothEscort';
import { Ch33RankGroup } from './types';
import type { MacroWorld } from '../macroWorld';

export const macroCh33ActionsAndCanvasMethods = {
  triggerCh33GiftHerd(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 1) return;
    if (this.completedTaskIds.has('t_ch33_offer_blessing') || this.ch33GiftPhase !== 'herd') return;
    this.ch33GiftPhase = 'word_choice';
    this.ch33WarningText = '';
    this.sound.playCommand();
    this.sound.playLivestockAmbient('bell');

    const { meetPt } = this.getCh33Layout();
    const jacob = this.units.find((u) => u.kind === 'patriarch');
    if (jacob) {
      jacob.path = [{ x: meetPt.gx - 0.5, y: meetPt.gy - 0.25 }];
      jacob.speed = 6.2;
      jacob.task = { type: 'move', tx: meetPt.gx - 0.5, ty: meetPt.gy - 0.25 };
    }
    let gIdx = 0;
    this.units
      .filter((u) => u.squadGroupKey === 'esau_gift')
      .forEach((g) => {
        const ox = (gIdx % 4) * 1.1;
        const oy = Math.floor(gIdx / 4) * 0.9;
        const tx = meetPt.gx + 0.9 + ox;
        const ty = meetPt.gy + 1.0 + oy;
        g.path = [{ x: tx, y: ty }];
        g.speed = 5.4;
        g.startMoveDelay = gIdx * 0.08;
        g.task = { type: 'move', tx, ty };
        gIdx++;
      });
    this.spawnJuiceEffect('dust_puff', meetPt.gx + 1.5, meetPt.gy + 1.4, 4);
    // 创 33:8–9 原典问答：顺播 d_03（右·以扫）→ d_04（左·雅各）→ d_05（右·以扫），全程不锁选词按钮
    this.onCh33VoiceEvent?.('d_03', {
      followUpClipIds: ['d_04', 'd_05'],
      canPlayFollowUp: () =>
        this.currentChapter === 33 &&
        this.guidedBeatIndex === 1 &&
        !this.completedTaskIds.has('t_ch33_offer_blessing') &&
        this.ch33GiftPhase === 'word_choice',
    });
    this.onFocusCameraToGrid?.(meetPt.gx + 0.8, meetPt.gy + 0.6, true, 1.34, false);
  },

  chooseCh33GiftWord(this: MacroWorld, choice: 'minhah' | 'birkati'): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 1) return;
    if (this.completedTaskIds.has('t_ch33_offer_blessing')) return;
    if (choice === 'minhah') {
      this.sound.playWarningTone();
      this.ch33WarningText =
        '以扫推辞说：「兄弟啊，我的已经够了。」创 33:11 中雅各换了另一个饱含偿还之意的词（birkātî）……';
      this.ch33WarningTimer = 3.2;
      this.onCh33VoiceEvent?.('d_05');
      return;
    }
    this.ch33GiftPhase = 'accepted';
    this.ch33WarningText = '';
    this.ch33WarningTimer = 0;
    const { meetPt } = this.getCh33Layout();
    this.spawnJuiceEffect('golden_ripple', meetPt.gx + 0.6, meetPt.gy + 0.6, 2);
    this.onFocusCameraToGrid?.(meetPt.gx + 0.6, meetPt.gy + 0.5, true, 1.36, false);
    const task = this.getCurrentGuidedBeat()?.tasks.find((t) => t.id === 't_ch33_offer_blessing');
    if (task) this.completeSandtableTask(task);
    // 创 33:10–11 原典恳求：顺播 d_06（左·雅各）→ d_07（左·雅各）→ n_03（旁白收束）
    this.onCh33VoiceEvent?.('d_06', {
      followUpClipIds: ['d_07', 'n_03'],
      canPlayFollowUp: () =>
        this.currentChapter === 33 &&
        this.guidedBeatIndex === 1 &&
        this.completedTaskIds.has('t_ch33_offer_blessing') &&
        !this.succothEscort,
    });
  },

  startCh33SuccothEscort(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 1) return;
    if (this.succothEscort || this.completedTaskIds.has('t_ch33_build_succoth')) return;
    const seirPt = MIDDLE_EAST_SITES.seir;
    if (seirPt) {
      let eIdx = 0;
      this.units
        .filter((u) => u.squadGroupKey === 'esau_army' || u.squadGroupKey === 'esau_gift')
        .forEach((eu) => {
          eu.faction = 'ally';
          const esauRoute = buildHistoricalCaravanRoute(eu.x, eu.y, seirPt.gx, seirPt.gy);
          if (eu.kind === 'raider') eu.name = '以扫（回往西珥）';
          eu.speed = eu.kind === 'raider' || eu.kind === 'retainer' ? 24 : 18;
          eu.startMoveDelay = eIdx * 0.1;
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
    this.sound.playCommand();
    // 创 33:12–14 原典邀同行与辞谢：选路期间顺播 d_08（右·以扫）→ d_09（左·雅各）→ d_10（左·雅各），选路随时可点切音
    this.onCh33VoiceEvent?.('d_08', {
      followUpClipIds: ['d_09', 'd_10'],
      canPlayFollowUp: () =>
        this.currentChapter === 33 &&
        this.guidedBeatIndex === 1 &&
        this.succothEscort?.phase === 'choose',
    });
    const focus = this.succothEscort.getFocus();
    this.onFocusCameraToGrid?.(focus.x, focus.y, !this.isSuccothPlaytest, 0.72, false);
  },

  commandSuccothEscort(this: MacroWorld, action: SuccothEscortAction): void {
    const escort = this.succothEscort;
    if (!escort) return;
    const prevPhase = escort.phase;
    const prevSlow = escort.slowPace;
    const prevHalted = escort.strainHalted;
    const prevResp = escort.getMap().responding.size;
    const res = escort.command(action);

    if (res.warningTriggered) {
      this.sound.playWarningTone();
      this.triggerCameraShake(1.2, 0.14);
      if (prevPhase === 'esau_escort_choice' && action === 'accept_guards') {
        this.onCh33VoiceEvent?.('d_12');
      }
      return;
    }

    if (prevPhase === 'choose' && (action === 'short' || action === 'wide')) {
      if (
        (this.isCh33VoiceClipActive?.('d_08') ?? false) ||
        (this.isCh33VoiceClipActive?.('d_09') ?? false) ||
        (this.isCh33VoiceClipActive?.('d_10') ?? false)
      ) {
        this.onCh33VoiceStop?.(false);
      }
    }

    if (prevPhase === 'esau_escort_choice' && action === 'decline_guards') {
      // 创 33:15下 婉谢 → 创 33:16 以扫回西珥旁白
      this.onCh33VoiceEvent?.('d_12', {
        followUpClipIds: ['n_04'],
        canPlayFollowUp: () =>
          this.currentChapter === 33 &&
          this.guidedBeatIndex === 1 &&
          Boolean(this.succothEscort),
      });
    }

    if (action === 'build_house' || (action === 'build' && prevPhase === 'ready_house')) {
      if (escort.houseBuilt) {
        this.ch33SuccothHouseBuilt = true;
        this.sound.playWorkHit('build');
        this.triggerCameraShake(1.5, 0.15);
        this.spawnJuiceEffect('dust_puff', SUCCOTH_CAMP.x, SUCCOTH_CAMP.y, 4);
        this.spawnJuiceEffect('golden_ripple', SUCCOTH_CAMP.x, SUCCOTH_CAMP.y, 1);
        this.onFocusCameraToGrid?.(SUCCOTH_CAMP.x, SUCCOTH_CAMP.y, true, 1.46, false);
      }
      return;
    }

    if (action === 'build_booths' || (action === 'build' && prevPhase === 'ready_booths')) {
      if (escort.boothsBuilt) {
        this.ch33SuccothBoothsBuilt = true;
        this.sound.playWorkHit('wood');
        this.triggerCameraShake(1.6, 0.18);
        this.spawnJuiceEffect('dust_puff', SUCCOTH_CAMP.x + 1.2, SUCCOTH_CAMP.y + 0.8, 5);
        this.spawnJuiceEffect('golden_ripple', SUCCOTH_CAMP.x, SUCCOTH_CAMP.y, 2);
        this.onFocusCameraToGrid?.(SUCCOTH_CAMP.x, SUCCOTH_CAMP.y, true, 1.50, false);
        this.onCh33ScriptureCard?.('gen_33_17');
        const task = this.getCurrentGuidedBeat()?.tasks.find((t) => t.id === 't_ch33_build_succoth');
        if (task) this.completeSandtableTask(task);
      }
      return;
    }

    if (
      action === 'short' ||
      action === 'wide' ||
      action === 'onward' ||
      action === 'decline_guards' ||
      action === 'accept_guards'
    ) {
      const focus = escort.getFocus();
      this.onFocusCameraToGrid?.(focus.x, focus.y, true, 0.72, false);
    }

    if (
      escort.phase !== prevPhase ||
      escort.slowPace !== prevSlow ||
      escort.strainHalted !== prevHalted ||
      escort.getMap().responding.size > prevResp
    ) {
      this.sound.playCommand();
    }
  },

  triggerCh33JordanFord(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 2) return;
    if (this.completedTaskIds.has('t_ch33_ford_jordan') || this.ch33FordWading) return;
    const { fordPt } = this.getCh33Layout();
    this.ch33FordWading = true;
    this.ch33FordTimer = 0;
    this.ch33FordStage = 'wading';
    this.sound.playCommand();
    this.onCh33VoiceEvent?.('n_06', { allowInterruptDialogue: true });
    this.marchAllUnitsTo(fordPt.gx - 0.8, fordPt.gy + 0.6, false, true);
    this.spawnJuiceEffect('water_ripple', fordPt.gx, fordPt.gy, 3);
    this.onFocusCameraToGrid?.(fordPt.gx, fordPt.gy, true, 1.18, false);
  },

  triggerCh33SilverWeighStep(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 2) return;
    if (!this.completedTaskIds.has('t_ch33_ford_jordan') || this.ch33LandPurchased) return;
    const { shechemPt } = this.getCh33Layout();
    this.ch33SilverStep = Math.min(3, this.ch33SilverStep + 1);
    const paidAmounts = [0, 25, 50, 100];
    const paid = paidAmounts[this.ch33SilverStep];
    this.ch33SilverPieces = Math.max(0, 100 - paid);
    this.sound.playSilverChime();
    this.spawnJuiceEffect('golden_ripple', shechemPt.gx + 1.2, shechemPt.gy + 0.8, 1);

    if (this.ch33SilverStep === 1) {
      this.marchAllUnitsTo(shechemPt.gx + 1.1, shechemPt.gy + 1.4, false, true);
    }

    this.effects.push({
      id: `fx_${this.uidSeq++}`,
      x: shechemPt.gx + 1.2,
      y: shechemPt.gy + 0.8,
      z: 30,
      vx: 0,
      vy: 0,
      vz: 14,
      life: 1.35,
      maxLife: 1.35,
      color: '#f7edda',
      size: 13,
      text: `⚖ 称付银子 ${paid} / 100 块（qesitah）`,
      kind: 'text',
    });

    this.onFocusCameraToGrid?.(shechemPt.gx + 0.6, shechemPt.gy + 0.8, true, 1.45, false);

    if (this.ch33SilverStep >= 3) {
      this.ch33LandPurchased = true;
      this.ch33EastTentPitched = true;
      this.onCh33VoiceEvent?.('n_07', { allowInterruptDialogue: true });
      this.spawnJuiceEffect('dust_puff', shechemPt.gx + 2.0, shechemPt.gy + 0.4, 4);
      this.spawnJuiceEffect('golden_ripple', shechemPt.gx + 1.4, shechemPt.gy + 0.6, 2);
    }
  },

  triggerCh33AltarStoneStep(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 2) return;
    if (!this.ch33LandPurchased || this.ch33AltarStoneStep >= 3) return;
    const { shechemPt } = this.getCh33Layout();
    this.ch33AltarStoneStep = Math.min(3, this.ch33AltarStoneStep + 1);
    this.sound.playWorkHit('stone');
    this.triggerCameraShake(1.5, 0.16);
    this.spawnJuiceEffect('dust_puff', shechemPt.gx, shechemPt.gy, 4);
    this.spawnJuiceEffect('altar_ember', shechemPt.gx, shechemPt.gy, 4);
    this.onFocusCameraToGrid?.(shechemPt.gx, shechemPt.gy, true, 1.56 + this.ch33AltarStoneStep * 0.03, false);

    if (this.ch33AltarStoneStep >= 3) {
      this.builtSites['shechem'] = 'altar';
      this.spawnJuiceEffect('golden_ripple', shechemPt.gx, shechemPt.gy, 2);
      this.spawnJuiceEffect('altar_ember', shechemPt.gx, shechemPt.gy, 8);
    }
  },

  chooseCh33AltarName(this: MacroWorld, choice: 'el_elohe_israel' | 'peniel' | 'el_bethel'): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 2) return;
    if (this.ch33AltarStoneStep < 3 || this.completedTaskIds.has('t_ch33_shechem_altar')) return;

    if (choice === 'peniel') {
      this.sound.playWarningTone();
      this.ch33WarningText =
        '「毗努伊勒」是雅各在雅博渡口与神摔跤后所起之地名（创 32:30）。示剑所筑之坛，带有雅各的新名字「以色列」（创 33:20）。';
      this.ch33WarningTimer = 3.2;
      return;
    }
    if (choice === 'el_bethel') {
      this.sound.playWarningTone();
      this.ch33WarningText =
        '「伊勒伯特利」是雅各后来重返伯特利时所起之坛名（创 35:7）。此刻在示剑城东，坛名为「神、以色列的神」（创 33:20）。';
      this.ch33WarningTimer = 3.2;
      return;
    }

    this.ch33WarningText = '';
    this.ch33WarningTimer = 0;
    this.ch33CovenantEchoTimer = 8.0;
    this.completedChapters.add(33);
    const { shechemPt } = this.getCh33Layout();
    this.spawnJuiceEffect('golden_ripple', shechemPt.gx, shechemPt.gy, 3);
    this.spawnJuiceEffect('altar_ember', shechemPt.gx, shechemPt.gy, 10);
    this.onFocusCameraToGrid?.(shechemPt.gx, shechemPt.gy, true, 1.66, false);
    this.onCh33ScriptureCard?.('gen_33_20');
    this.onCh33VoiceEvent?.('n_08', { allowInterruptDialogue: true });
    const task = this.getCurrentGuidedBeat()?.tasks.find((t) => t.id === 't_ch33_shechem_altar');
    if (task) this.completeSandtableTask(task);
  },

  /** 供桌面端 mousemove 判断光标手势（pointer / grab），命中范围与 handleCh33CanvasClick 完全一致 */
  isCh33CanvasPointInteractive(this: MacroWorld, gx: number, gy: number): boolean {
    const state = this.getCh33ShowcaseState();
    if (!state) return false;
    const layout = this.getCh33Layout();

    if (state.phase === 'act1_arrange') {
      if (this.ch33ArrangeResetTimer > 0) return false;
      return this.units.some((u) => {
        const g = u.squadGroupKey;
        if (g !== 'rank1' && g !== 'rank2' && g !== 'rank3') return false;
        if (this.ch33RankOrder.includes(g)) return false;
        return Math.hypot(gx - u.x, gy - u.y) < 2.6;
      });
    }

    if (state.phase === 'act1_bow') {
      if (this.ch33BowPhase !== 'idle') return false;
      if (Math.hypot(gx - layout.esauCampPt.gx, gy - layout.esauCampPt.gy) < 4.6) return true;
      const nextWp = layout.bowWaypoints[Math.min(6, this.ch33BowCount)];
      return Boolean(nextWp && Math.hypot(gx - nextWp.gx, gy - nextWp.gy) < 3.4);
    }

    if (state.phase === 'act2_gift_herd') {
      return this.units.some(
        (u) => u.squadGroupKey === 'esau_gift' && Math.hypot(gx - u.x, gy - u.y) < 3.0
      );
    }

    if (state.phase === 'act2_escort_active' && this.succothEscort) {
      const escort = this.succothEscort;
      const map = escort.getMap();
      if (map.choices) {
        for (const route of ['short', 'wide'] as const) {
          if (map.choices[route].some((pt) => Math.hypot(gx - pt.x, gy - pt.y) < 1.85)) {
            return true;
          }
        }
      }
      for (const u of map.lagging) {
        if (Math.hypot(gx - u.x, gy - u.y) < 2.4) return true;
      }
      if (
        (escort.phase === 'ready_house' || escort.phase === 'ready_booths') &&
        Math.hypot(gx - escort.camp.x, gy - escort.camp.y) < 4.2
      ) {
        return true;
      }
      return false;
    }

    if (state.phase === 'act3_ford') {
      return !this.ch33FordWading && Math.hypot(gx - layout.fordPt.gx, gy - layout.fordPt.gy) < 4.5;
    }

    if (state.phase === 'act3_silver') {
      return Math.hypot(gx - layout.shechemPt.gx, gy - layout.shechemPt.gy) < 5.0;
    }

    if (state.phase === 'act3_altar_stones') {
      return Math.hypot(gx - layout.shechemPt.gx, gy - layout.shechemPt.gy) < 4.5;
    }

    return false;
  },

  /** 第 33 章沙盘直接点击交互：免除 Shift+框选，所见即所得 */
  handleCh33CanvasClick(this: MacroWorld, gx: number, gy: number): boolean {
    const state = this.getCh33ShowcaseState();
    if (!state) return false;
    const layout = this.getCh33Layout();

    if (state.phase === 'act1_arrange') {
      // 点击任一家眷队伍即可依序安排入阵
      let closestGroup: Ch33RankGroup | null = null;
      let bestD = 2.6;
      for (const u of this.units) {
        const g = u.squadGroupKey;
        if (g !== 'rank1' && g !== 'rank2' && g !== 'rank3') continue;
        if (this.ch33RankOrder.includes(g)) continue;
        const d = Math.hypot(gx - u.x, gy - u.y);
        if (d < bestD) {
          bestD = d;
          closestGroup = g;
        }
      }
      if (closestGroup) {
        this.assignCh33FamilyRank(closestGroup);
        return true;
      }
      return false;
    }

    if (state.phase === 'act1_bow') {
      if (this.ch33BowPhase !== 'idle') return false;
      // 误触以扫红区触发温和弹回提示
      if (Math.hypot(gx - layout.esauCampPt.gx, gy - layout.esauCampPt.gy) < 4.6) {
        this.triggerCh33RedZoneBounce();
        return true;
      }
      const nextWp = layout.bowWaypoints[Math.min(6, this.ch33BowCount)];
      if (nextWp && Math.hypot(gx - nextWp.gx, gy - nextWp.gy) < 3.4) {
        this.triggerCh33ManualBowStep();
        return true;
      }
      return false;
    }

    if (state.phase === 'act2_gift_herd') {
      const hitGift = this.units.some(
        (u) => u.squadGroupKey === 'esau_gift' && Math.hypot(gx - u.x, gy - u.y) < 3.0
      );
      if (hitGift) {
        this.triggerCh33GiftHerd();
        return true;
      }
      return false;
    }

    if (state.phase === 'act2_escort_active' && this.succothEscort) {
      const escort = this.succothEscort;
      const map = escort.getMap();
      if (map.choices) {
        for (const route of ['short', 'wide'] as const) {
          const hit = map.choices[route].some((pt) => Math.hypot(gx - pt.x, gy - pt.y) < 1.85);
          if (hit) {
            this.commandSuccothEscort(route);
            return true;
          }
        }
      }
      // 直接点击掉队的幼童约瑟、乳牛或母羊，立即就近派牧人照应！
      let hitLagging: Unit | null = null;
      let bestLagD = 2.4;
      for (const u of map.lagging) {
        const d = Math.hypot(gx - u.x, gy - u.y);
        if (d < bestLagD) {
          bestLagD = d;
          hitLagging = u;
        }
      }
      if (hitLagging && escort.rescueUnit(hitLagging)) {
        this.sound.playCommand();
        this.spawnJuiceEffect('golden_ripple', hitLagging.x, hitLagging.y, 1);
        return true;
      }
      if (
        (escort.phase === 'ready_house' || escort.phase === 'ready_booths') &&
        Math.hypot(gx - escort.camp.x, gy - escort.camp.y) < 4.2
      ) {
        this.commandSuccothEscort(escort.phase === 'ready_house' ? 'build_house' : 'build_booths');
        return true;
      }
      return false;
    }

    if (state.phase === 'act3_ford') {
      if (Math.hypot(gx - layout.fordPt.gx, gy - layout.fordPt.gy) < 4.5) {
        this.triggerCh33JordanFord();
        return true;
      }
      return false;
    }

    if (state.phase === 'act3_silver') {
      if (Math.hypot(gx - layout.shechemPt.gx, gy - layout.shechemPt.gy) < 5.0) {
        this.triggerCh33SilverWeighStep();
        return true;
      }
      return false;
    }

    if (state.phase === 'act3_altar_stones') {
      if (Math.hypot(gx - layout.shechemPt.gx, gy - layout.shechemPt.gy) < 4.5) {
        this.triggerCh33AltarStoneStep();
        return true;
      }
      return false;
    }

    return false;
  },

  /**
   * 玩家点击底部技能槽或点击沙盘目标圈时：从容派遣圣火与摩西（及亚当）稳步前往目标点见证圣言！
   */
};
