import {
  BOW_MARKERS,
  type Ch33ActId,
  type FamilyGroupId,
  type PaceMode,
  type RankSlotId,
  type TenderUnitId,
} from './ch33Types';
import { Ch33EngineCore, clamp, createInitialCh33State } from './ch33EngineCore';

export { createInitialCh33State };

export class Ch33GameEngine extends Ch33EngineCore {

  public jumpToAct(act: Ch33ActId): void {
    const s = this.state;
    this.events.onStopVoice?.();
    s.act = act;
    s.dialogue = null;
    s.toastText = '';
    s.toastTimer = 0;
    s.particles = [];
    s.isHoldingWalk = false;
    s.isHoldingBow = false;
    s.isHoldingFord = false;
    this.autoStrideToNextMark = false;
    this.dawnAutoLifting = false;

    if (act === 'dawn') {
      s.dawnPhase = 'crouch';
      s.liftProgress = 0;
      s.sunrise = 0.08;
      s.horizonDust = 0;
      this.dawnTimer = 0;
    } else if (act === 'ranks') {
      s.ranksPhase = 'arrange';
      s.rankSlots = { front: null, mid: null, back: null };
      s.selectedGroup = null;
      s.playerSnapshot = null;
      s.dangerApproach = 0.15;
      this.events.onPlayVoice?.('n_01');
    } else if (act === 'bows') {
      s.bowsPhase = 'approach';
      s.jacobX = 19;
      s.bowCount = 0;
      s.bowHoldProgress = 0;
      s.bowAnim = 0;
      s.esauX = 93;
      s.esauTension = 1;
      s.shatterProgress = 0;
      s.embraceProgress = 0;
      s.countedVerbs = [false, false, false, false];
      s.familyBowIndex = 0;
      s.familyBowTimer = 0;
      s.footprints = [];
      this.autoVerbTimer = 0;
    } else if (act === 'blessing') {
      s.blessingPhase = 'panim';
      s.panimMatched = false;
      s.gen27Peeked = false;
      s.minhahTried = false;
      s.berakahAccepted = false;
      s.blessingGlow = 0;
      this.events.onPlayVoice?.('d_03', ['d_04', 'd_05']);
    } else if (act === 'pace') {
      s.pacePhase = 'intro';
      s.paceMode = 'slow';
      s.caravanProgress = 0;
      s.esauRunnerProgress = 12;
      s.haltedByStrain = false;
      s.guardsTriedAccept = false;
      s.departProgress = 0;
      this.careSpawnTimer = 2.6;
      s.tenders = [
        { id: 'joseph', label: '幼童约瑟', stamina: 100, lag: 0.04, needsCare: false, carePulse: 0 },
        { id: 'ewes', label: '乳养母羊与羊羔', stamina: 100, lag: 0.09, needsCare: false, carePulse: 0 },
        { id: 'calves', label: '乳牛与牛犊', stamina: 100, lag: 0.13, needsCare: false, carePulse: 0 },
      ];
      this.events.onPlayVoice?.('d_08', ['d_09', 'd_10']);
    } else if (act === 'crossroads') {
      s.crossroadsPhase = 'compass';
      s.examinedSeir = false;
      s.examinedBethel = false;
      s.succothHouse = false;
      s.succothBooths = 0;
      s.fordProgress = 0;
      s.silverCount = 0;
      s.scaleTilt = -0.78;
      s.scaleVel = 0;
      s.altarStones = 0;
      s.altarFire = 0;
      s.altarNameWrong = '';
    } else if (act === 'epilogue') {
      s.epilogueReveal = 0;
      this.unlockDiscovery('d_ranks_fear');
      this.unlockDiscovery('d_embrace_four');
      this.unlockDiscovery('d_panim_order');
      this.unlockDiscovery('d_berakah_return');
      this.unlockDiscovery('d_seir_succoth');
      this.unlockDiscovery('d_altar_bethel');
    }
  }

  public restartAll(): void {
    this.state.discoveries.clear();
    this.jumpToAct('dawn');
  }

  public selectFamilyGroup(group: FamilyGroupId | null): void {
    const s = this.state;
    if (s.act !== 'ranks' || s.ranksPhase !== 'arrange') return;
    if (!group) {
      s.selectedGroup = null;
      return;
    }
    const existingSlot = (['front', 'mid', 'back'] as RankSlotId[]).find((k) => s.rankSlots[k] === group) ?? null;
    if (!existingSlot) {
      // 未入列：直接落入下一个空阵位（前列 → 中列 → 尽后头），单指三下完成！
      const nextEmpty = (['front', 'mid', 'back'] as RankSlotId[]).find((k) => !s.rankSlots[k]);
      if (nextEmpty) {
        this.assignGroupToSlot(group, nextEmpty);
        return;
      }
    }
    // 已入列：选中它，再点另一队或另一阵位即可互换！
    if (s.selectedGroup && s.selectedGroup !== group && existingSlot) {
      this.assignGroupToSlot(s.selectedGroup, existingSlot);
      return;
    }
    s.selectedGroup = s.selectedGroup === group ? null : group;
  }

  public assignGroupToSlot(group: FamilyGroupId, slot: RankSlotId): void {
    const s = this.state;
    if (s.act !== 'ranks' || s.ranksPhase !== 'arrange') return;
    const prevSlot = (['front', 'mid', 'back'] as RankSlotId[]).find((k) => s.rankSlots[k] === group) ?? null;
    const displaced = s.rankSlots[slot];
    if (prevSlot) {
      s.rankSlots[prevSlot] = displaced ?? null;
    }
    s.rankSlots[slot] = group;
    s.selectedGroup = null;
    this.events.onPlaySfx?.('step_good');
    this.events.onVibrate?.(10);
    const sx = slot === 'front' ? 0.56 : slot === 'mid' ? 0.36 : 0.18;
    this.spawnParticles('dust', sx, 0.57, 7);
  }

  public tapSlotInRanks(slot: RankSlotId): void {
    const s = this.state;
    if (s.act !== 'ranks' || s.ranksPhase !== 'arrange') return;
    if (s.selectedGroup) {
      this.assignGroupToSlot(s.selectedGroup, slot);
      return;
    }
    const existing = s.rankSlots[slot];
    if (existing) {
      s.rankSlots[slot] = null;
      s.selectedGroup = existing;
      return;
    }
    // 如果还没选队伍，自动把下一个未排的队放进来，单手点按极丝滑
    const placed = new Set(Object.values(s.rankSlots).filter(Boolean));
    const nextUnplaced = (['maids', 'leah', 'rachel'] as FamilyGroupId[]).find((g) => !placed.has(g));
    if (nextUnplaced) {
      this.assignGroupToSlot(nextUnplaced, slot);
    }
  }

  public confirmRanks(): void {
    const s = this.state;
    if (s.act !== 'ranks' || s.ranksPhase !== 'arrange') return;
    if (!s.rankSlots.front || !s.rankSlots.mid || !s.rankSlots.back) {
      this.pushToast('请把三队家眷都安排到前、中、后三个阵位', 'warn', 2.4);
      return;
    }
    s.playerSnapshot = { ...s.rankSlots };
    s.playerMatchedBible =
      s.rankSlots.front === 'maids' && s.rankSlots.mid === 'leah' && s.rankSlots.back === 'rachel';
    s.ranksPhase = 'compare';
    this.unlockDiscovery('d_ranks_fear');
    this.events.onPlaySfx?.('chime');
    this.events.onVibrate?.(16);
  }

  public applyBiblicalRanksAndContinue(): void {
    const s = this.state;
    if (s.act !== 'ranks') return;
    if (s.ranksPhase === 'compare' && !s.playerMatchedBible) {
      s.rankSlots = { front: 'maids', mid: 'leah', back: 'rachel' };
      s.ranksPhase = 'settled';
      this.events.onPlaySfx?.('step_good');
      this.spawnParticles('dust', 0.36, 0.56, 14);
      return;
    }
    this.jumpToAct('bows');
  }

  // ================= Act 2: 单指连贯「瘸步上前 → 俯伏在地」 =================
  public isAtNextBowMarker(): boolean {
    const s = this.state;
    if (s.act !== 'bows' || s.bowsPhase !== 'approach' || s.bowCount >= 7) return false;
    const marker = BOW_MARKERS[s.bowCount];
    return Math.abs(s.jacobX - marker) <= 2.2;
  }

  public setHoldingWalk(holding: boolean): void {
    if (this.state.act !== 'bows' || this.state.bowsPhase !== 'approach') {
      this.state.isHoldingWalk = false;
      return;
    }
    this.state.isHoldingWalk = holding;
  }

  public setHoldingBow(holding: boolean): void {
    if (this.state.act !== 'bows' || this.state.bowsPhase !== 'approach') {
      this.state.isHoldingBow = false;
      return;
    }
    this.state.isHoldingBow = holding;
  }

  /** 单指丝滑统一交互：未到光圈则一气瘸步迈向下一处印记；已到光圈则立刻俯伏在地，零卡壳零报错音 */
  public triggerQuickStepOrBow(): void {
    const s = this.state;
    if (s.act !== 'bows' || s.bowsPhase !== 'approach' || this.bowReleaseCooldown > 0) return;
    const marker = BOW_MARKERS[s.bowCount];
    if (marker === undefined) return;
    if (s.jacobX < marker - 1.4) {
      this.autoStrideToNextMark = true;
    } else {
      this.autoStrideToNextMark = false;
      s.jacobX = marker;
      this.completeSingleBow();
    }
  }

  private completeSingleBow(): void {
    const s = this.state;
    if (s.bowCount >= 7) return;
    s.bowCount += 1;
    s.bowHoldProgress = 0;
    s.isHoldingBow = false;
    s.bowAnim = 1;
    this.bowReleaseCooldown = 0.24;
    const tensionCurve = [1, 0.96, 0.9, 0.82, 0.62, 0.4, 0.18, 0];
    s.esauTension = tensionCurve[s.bowCount];
    s.esauX = Math.max(85, 93 - s.bowCount * 0.95);
    this.events.onPlaySfx?.('bow');
    this.events.onVibrate?.([12, 24, 14]);
    this.spawnParticles('gold', 0.12 + (s.jacobX / 100) * 0.72, 0.61, 9);

    if (s.bowCount >= 7) {
      this.autoStrideToNextMark = false;
      s.bowsPhase = 'esau_run';
      s.isHoldingWalk = false;
      this.events.onPlaySfx?.('shatter');
      this.triggerShake(4.5, 0.3);
      this.spawnParticles('shatter', 0.34, 0.54, 24);
      this.spawnParticles('gold', 0.65, 0.56, 18);
    }
  }

  public tapEsauVerb(index: number): void {
    const s = this.state;
    if (s.act !== 'bows' || s.bowsPhase !== 'embrace') return;
    if (index < 0 || index > 3 || s.countedVerbs[index]) return;
    s.countedVerbs[index] = true;
    this.events.onPlaySfx?.('chime');
    this.events.onVibrate?.(12);
    this.spawnParticles('gold', 0.5, 0.44, 8);
    if (s.countedVerbs.every(Boolean)) {
      this.beginFamilyBowSequence();
    }
  }

  public beginFamilyBowSequence(): void {
    const s = this.state;
    if (s.act !== 'bows' || s.bowsPhase !== 'embrace') return;
    s.countedVerbs = [true, true, true, true];
    s.bowsPhase = 'family_bow';
    s.familyBowIndex = 0;
    s.familyBowTimer = 0;
    this.unlockDiscovery('d_embrace_four');
    this.events.onPlayVoice?.('d_01', ['d_02']);
  }

  // ================= Act 3: 把祝福还回去 =================
  public applyPanimLens(): void {
    const s = this.state;
    if (s.act !== 'blessing' || s.blessingPhase !== 'panim') return;
    s.panimMatched = true;
    s.blessingPhase = 'seal';
    s.blessingGlow = 1;
    this.unlockDiscovery('d_panim_order');
    this.events.onPlaySfx?.('chime');
    this.events.onVibrate?.([14, 24, 18]);
    this.spawnParticles('gold', 0.66, 0.43, 22);
    this.events.onPlayVoice?.('d_06');
  }

  public toggleGen27Peek(): void {
    if (this.state.act !== 'blessing') return;
    this.state.gen27Peeked = !this.state.gen27Peeked;
    if (this.state.gen27Peeked) {
      this.events.onPlaySfx?.('chime');
    }
  }

  public chooseBlessingSeal(seal: 'minhah' | 'berakah'): void {
    const s = this.state;
    if (s.act !== 'blessing' || s.blessingPhase !== 'seal') return;
    if (seal === 'minhah') {
      s.minhahTried = true;
      this.events.onPlaySfx?.('warn');
      this.events.onVibrate?.(18);
      this.events.onPlayVoice?.('d_05');
      this.pushToast('以扫摆手推辞：「兄弟啊，我的已经够了。」翻看「二十年前（创 27:36）」试试？', 'warn', 4.0);
      return;
    }
    s.berakahAccepted = true;
    s.blessingPhase = 'accepted';
    s.blessingGlow = 1;
    this.unlockDiscovery('d_berakah_return');
    this.events.onPlaySfx?.('embrace');
    this.events.onVibrate?.([16, 30, 26]);
    this.spawnParticles('gold', 0.5, 0.52, 32);
    this.events.onPlayVoice?.('d_07', ['n_03']);
  }

  // ================= Act 4: 照着孩童与乳畜的脚力 =================
  public startHerding(): void {
    const s = this.state;
    if (s.act !== 'pace' || s.pacePhase !== 'intro') return;
    s.pacePhase = 'herding';
    s.paceMode = 'slow';
    this.events.onPlaySfx?.('bell');
    this.events.onPlaySfx?.('sheep');
  }

  public setPaceMode(mode: PaceMode): void {
    const s = this.state;
    if (s.act !== 'pace' || s.pacePhase !== 'herding') return;
    s.paceMode = mode;
    if (s.haltedByStrain && mode !== 'rush') {
      s.haltedByStrain = false;
      s.tenders.forEach((t) => {
        t.stamina = Math.max(t.stamina, 42);
      });
    }
    this.events.onPlaySfx?.(mode === 'rush' ? 'step_good' : 'bell');
    this.events.onVibrate?.(10);
  }

  public sootheTender(id?: TenderUnitId): void {
    const s = this.state;
    if (s.act !== 'pace' || s.pacePhase !== 'herding') return;
    const target = id
      ? s.tenders.find((t) => t.id === id)
      : s.tenders.find((t) => t.needsCare) ??
        [...s.tenders].sort((a, b) => a.stamina - b.stamina)[0];
    if (!target) return;
    target.stamina = clamp(target.stamina + 34, 0, 100);
    target.lag = Math.max(0.04, target.lag - 0.32);
    target.needsCare = false;
    s.herderCareAnim = 1;
    if (s.haltedByStrain && s.tenders.every((t) => t.stamina >= 32)) {
      s.haltedByStrain = false;
    }
    this.events.onPlaySfx?.('bell');
    this.events.onVibrate?.(14);
    this.spawnParticles('gold', 0.34, 0.58, 12);
    this.pushToast(`照应了${target.label}，队伍舒缓跟上`, 'gold', 2.0);
  }

  public chooseEsauGuards(choice: 'accept' | 'decline'): void {
    const s = this.state;
    if (s.act !== 'pace' || s.pacePhase !== 'guards_choice') return;
    if (choice === 'accept') {
      s.guardsTriedAccept = true;
      this.events.onPlaySfx?.('warn');
      this.triggerShake(3.5, 0.2);
      this.pushToast('西珥族丁惯于山地疾行，催得小羊惊散；雅各其实婉谢了哥哥（创 33:15）。', 'warn', 3.6);
      return;
    }
    s.pacePhase = 'esau_depart';
    s.departProgress = 0;
    this.events.onPlaySfx?.('chime');
    this.events.onPlayVoice?.('d_12', ['n_04']);
  }

  // ================= Act 5: 罗盘 · 疏割 · 渡河 · 称银 · 筑坛 =================
  public examineCompassTarget(target: 'seir' | 'bethel' | 'succoth'): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'compass') return;
    if (target === 'seir') {
      s.examinedSeir = true;
      this.events.onPlaySfx?.('warn');
      this.events.onVibrate?.(12);
      this.pushToast('创 33:14 他嘴上说「直走到西珥我主那里」——但以扫走了，他并没有往南去西珥。', 'warn', 4.2);
      return;
    }
    if (target === 'bethel') {
      s.examinedBethel = true;
      this.events.onPlaySfx?.('chime');
      this.events.onVibrate?.(12);
      this.pushToast('创 28:20–22 他二十年前许愿要回伯特利——但这一步，他还没有走完。', 'gold', 4.2);
      return;
    }
    this.unlockDiscovery('d_seir_succoth');
    s.crossroadsPhase = 'succoth';
    this.events.onPlaySfx?.('step_good');
    this.events.onVibrate?.(16);
    this.spawnParticles('gold', 0.45, 0.46, 14);
  }

  public buildSuccothItem(kind: 'house' | 'booth'): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'succoth') return;
    if (kind === 'house' && !s.succothHouse) {
      s.succothHouse = true;
      this.events.onPlaySfx?.('build_house');
      this.events.onVibrate?.(20);
      this.triggerShake(3.2, 0.16);
      this.spawnParticles('dust', 0.34, 0.56, 16);
      this.pushToast('游牧族长平时只住帐棚；在这里，他为自己「盖造房屋」（创 33:17）', 'gold', 3.4);
      return;
    }
    if (kind === 'booth' && s.succothBooths < 2) {
      s.succothBooths += 1;
      this.events.onPlaySfx?.('build_booth');
      this.events.onVibrate?.(14);
      this.spawnParticles('dust', s.succothBooths === 1 ? 0.64 : 0.76, 0.59, 12);
      if (s.succothBooths === 2) {
        this.events.onPlaySfx?.('sheep');
        this.pushToast('因此那地方名叫疏割〔就是棚的意思〕（创 33:17）', 'gold', 3.4);
      }
    }
  }

  public proceedToJordanFord(): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'succoth') return;
    if (!s.succothHouse || s.succothBooths < 2) return;
    s.crossroadsPhase = 'ford';
    s.fordProgress = 0;
    this.events.onPlayVoice?.('n_06');
  }

  public setHoldingFord(holding: boolean): void {
    if (this.state.act !== 'crossroads' || this.state.crossroadsPhase !== 'ford') {
      this.state.isHoldingFord = false;
      return;
    }
    this.state.isHoldingFord = holding;
  }

  public advanceFordStep(): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'ford') return;
    s.fordProgress = clamp(s.fordProgress + 0.28, 0, 1);
    this.events.onPlaySfx?.('water');
    this.spawnParticles('water', 0.22 + s.fordProgress * 0.56, 0.58, 12);
    if (s.fordProgress >= 1) {
      s.crossroadsPhase = 'scale';
      this.events.onPlaySfx?.('chime');
    }
  }

  public dropSilverWeight(): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'scale') return;
    if (s.silverCount >= 100) return;
    s.silverCount = Math.min(100, s.silverCount + 25);
    s.scaleVel += 2.6;
    this.events.onPlaySfx?.('silver');
    this.events.onVibrate?.(14);
    this.spawnParticles('gold', 0.66, 0.5, 10);
    if (s.silverCount >= 100) {
      this.events.onPlayVoice?.('n_07');
      this.pushToast('一百块银子（qesitah）落地，买下示剑城东支帐棚的地（创 33:19）', 'gold', 3.4);
    }
  }

  public proceedToAltar(): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'scale' || s.silverCount < 100) return;
    s.crossroadsPhase = 'altar';
  }

  public placeAltarStone(): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'altar') return;
    if (s.altarStones >= 3) return;
    s.altarStones += 1;
    this.events.onPlaySfx?.('stone');
    this.events.onVibrate?.(22);
    this.triggerShake(3.6, 0.16);
    this.spawnParticles('dust', 0.5, 0.58 - s.altarStones * 0.04, 14);
    if (s.altarStones >= 3) {
      s.crossroadsPhase = 'altar_name';
      this.spawnParticles('ember', 0.5, 0.46, 14);
    }
  }

  public chooseAltarName(choice: 'peniel' | 'el_elohe_israel' | 'el_bethel'): void {
    const s = this.state;
    if (s.act !== 'crossroads' || s.crossroadsPhase !== 'altar_name') return;
    if (choice === 'peniel') {
      s.altarNameWrong = '「毗努伊勒」是雅各在雅博渡口起的地名（创 32:30）。示剑这座坛带着他的新名字「以色列」。';
      this.events.onPlaySfx?.('warn');
      return;
    }
    if (choice === 'el_bethel') {
      s.altarNameWrong = '「伊勒伯特利」是后来创 35:7 重返伯特利才起的坛名——此刻他仍停在示剑城东。';
      this.events.onPlaySfx?.('warn');
      return;
    }
    s.altarNameWrong = '';
    s.altarFire = 1;
    this.unlockDiscovery('d_altar_bethel');
    this.events.onPlaySfx?.('fire');
    this.events.onVibrate?.([18, 28, 24]);
    this.spawnParticles('ember', 0.5, 0.44, 28);
    this.events.onPlayVoice?.('n_08');
    s.act = 'epilogue';
    s.epilogueReveal = 0;
  }

  public setReflectionIndex(idx: number): void {
    this.state.reflectionIndex = ((idx % 3) + 3) % 3;
  }

  // ================= 60FPS 主模拟循环 =================
  public update(dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    const s = this.state;
    s.time += dt;

    if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);
    if (s.toastTimer > 0) {
      s.toastTimer = Math.max(0, s.toastTimer - dt);
      if (s.toastTimer === 0) s.toastText = '';
    }
    if (this.stepSoundCooldown > 0) this.stepSoundCooldown -= dt;
    if (this.sheepSoundCooldown > 0) this.sheepSoundCooldown -= dt;
    if (this.bowReleaseCooldown > 0) this.bowReleaseCooldown -= dt;

    // 粒子物理更新
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        s.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'shatter') p.vy += 0.14 * dt;
      if (p.kind === 'water') p.vy += 0.22 * dt;
    }

    // 分幕更新
    if (s.act === 'dawn') {
      if (s.dawnPhase === 'crouch' && this.dawnAutoLifting) {
        this.setDawnLiftProgress(s.liftProgress + dt * 2.2);
      } else if (s.dawnPhase === 'risen') {
        this.dawnTimer += dt;
        s.sunrise = Math.min(1, s.sunrise + dt * 0.72);
        if (this.dawnTimer >= 0.95) {
          s.dawnPhase = 'horizon_dust';
          this.events.onPlaySfx?.('warn');
        }
      } else if (s.dawnPhase === 'horizon_dust') {
        s.sunrise = Math.min(1, s.sunrise + dt * 0.3);
        s.horizonDust = Math.min(1, s.horizonDust + dt * 0.95);
      }
    } else if (s.act === 'ranks') {
      if (s.ranksPhase === 'arrange') {
        s.dangerApproach = Math.min(0.82, s.dangerApproach + dt * 0.025);
      }
    } else if (s.act === 'bows') {
      this.updateBowsAct(dt);
    } else if (s.act === 'blessing') {
      s.blessingGlow = Math.max(0, s.blessingGlow - dt * 0.7);
    } else if (s.act === 'pace') {
      this.updatePaceAct(dt);
    } else if (s.act === 'crossroads') {
      this.updateCrossroadsAct(dt);
    } else if (s.act === 'epilogue') {
      s.epilogueReveal = Math.min(1, s.epilogueReveal + dt * 0.55);
      if (Math.random() < dt * 7) {
        this.spawnParticles('ember', 0.5 + (Math.random() - 0.5) * 0.04, 0.45, 1);
      }
    }
  }

  private updateBowsAct(dt: number): void {
    const s = this.state;
    if (s.guardWarningTimer > 0) s.guardWarningTimer = Math.max(0, s.guardWarningTimer - dt);
    if (s.bowAnim > 0 && !s.isHoldingBow) s.bowAnim = Math.max(0, s.bowAnim - dt * 2.1);

    for (let i = s.footprints.length - 1; i >= 0; i--) {
      s.footprints[i].alpha = Math.max(0.18, s.footprints[i].alpha - dt * 0.06);
    }

    if (s.bowsPhase === 'approach') {
      const nextMarker = BOW_MARKERS[s.bowCount] ?? 86;
      const walkingNow = s.isHoldingWalk || this.autoStrideToNextMark;
      const atMark = s.jacobX >= nextMarker - 0.15;
      const bowingByHold = (s.isHoldingBow || s.isHoldingWalk) && atMark && this.bowReleaseCooldown <= 0;

      if (bowingByHold) {
        s.jacobX = nextMarker;
        this.autoStrideToNextMark = false;
        s.bowHoldProgress = Math.min(1, s.bowHoldProgress + dt * 2.8);
        s.bowAnim = s.bowHoldProgress;
        if (s.bowHoldProgress >= 1) {
          this.completeSingleBow();
        }
      } else {
        s.bowHoldProgress = Math.max(0, s.bowHoldProgress - dt * 3.5);
        if (walkingNow && !atMark && s.bowAnim < 0.25) {
          // 真实瘸腿步态：交替正常步与滞重跛步，抵达印记时平顺停步，绝不弹刺耳警告！
          s.limpPhase += dt * 5.2;
          const isLimpBeat = Math.sin(s.limpPhase) < -0.15;
          const speed = isLimpBeat ? 11.5 : 22.0;
          const nextX = s.jacobX + speed * dt;
          if (nextX >= nextMarker) {
            s.jacobX = nextMarker;
            this.autoStrideToNextMark = false;
          } else {
            s.jacobX = nextX;
            s.jacobWalkCycle += dt * (isLimpBeat ? 6.2 : 11.2);
            if (this.stepSoundCooldown <= 0) {
              this.stepSoundCooldown = isLimpBeat ? 0.36 : 0.26;
              s.footprints.push({ x: s.jacobX, y: 0.62, alpha: 1, isLimp: isLimpBeat });
              if (s.footprints.length > 22) s.footprints.shift();
              this.events.onPlaySfx?.(isLimpBeat ? 'step_limp' : 'step_good');
              this.spawnParticles('dust', 0.12 + (s.jacobX / 100) * 0.72, 0.63, 2);
            }
          }
        }
      }
    } else if (s.bowsPhase === 'esau_run') {
      s.shatterProgress = Math.min(1, s.shatterProgress + dt * 1.65);
      s.esauX = Math.max(s.jacobX + 3.2, s.esauX - dt * 38);
      if (Math.random() < dt * 12) {
        this.spawnParticles('dust', 0.12 + (s.esauX / 100) * 0.74, 0.63, 1);
      }
      if (s.esauX <= s.jacobX + 3.4) {
        s.bowsPhase = 'embrace';
        s.embraceProgress = 0;
        this.autoVerbTimer = 0;
        this.events.onPlaySfx?.('embrace');
        this.events.onVibrate?.([16, 36, 24]);
        this.spawnParticles('gold', 0.5, 0.48, 22);
      }
    } else if (s.bowsPhase === 'embrace') {
      s.embraceProgress = Math.min(1, s.embraceProgress + dt * 1.15);
      this.autoVerbTimer += dt;
      const autoIdx = Math.floor((this.autoVerbTimer - 1.0) / 1.15);
      if (autoIdx >= 0 && autoIdx < 4 && !s.countedVerbs[autoIdx]) {
        s.countedVerbs[autoIdx] = true;
      }
    } else if (s.bowsPhase === 'family_bow') {
      s.familyBowTimer += dt;
      if (s.familyBowTimer >= 0.92) {
        s.familyBowTimer = 0;
        s.familyBowIndex += 1;
        this.events.onPlaySfx?.('bow');
        if (s.familyBowIndex >= 3) {
          s.bowsPhase = 'done';
          this.events.onPlayVoice?.('n_02');
        }
      }
    }
  }

  private updatePaceAct(dt: number): void {
    const s = this.state;
    if (s.herderCareAnim > 0) s.herderCareAnim = Math.max(0, s.herderCareAnim - dt * 1.6);

    if (s.pacePhase === 'herding') {
      s.esauRunnerProgress = Math.min(115, s.esauRunnerProgress + dt * 6.8);
      const onSlope = s.caravanProgress >= 28 && s.caravanProgress <= 48;
      const onBrook = s.caravanProgress >= 64 && s.caravanProgress <= 80;
      const terrainLoad = onSlope ? 1.55 : onBrook ? 1.35 : 1.0;

      if (!s.haltedByStrain) {
        const moveRate = s.paceMode === 'rest' ? 0 : s.paceMode === 'slow' ? 6.4 : 11.4;
        s.caravanProgress = Math.min(100, s.caravanProgress + moveRate * dt);
        if (moveRate > 0 && Math.random() < dt * 4) {
          this.spawnParticles('dust', 0.42, 0.65, 1);
        }
      }

      // 周期触发一处掉队照应机会，增强手机真实操作趣味
      if (s.paceMode !== 'rest' && !s.haltedByStrain) {
        this.careSpawnTimer -= dt * terrainLoad;
        if (this.careSpawnTimer <= 0) {
          this.careSpawnTimer = 4.2;
          const candidate = s.tenders.find((t) => !t.needsCare);
          if (candidate) {
            candidate.needsCare = true;
            candidate.carePulse = 0;
            if (this.sheepSoundCooldown <= 0) {
              this.sheepSoundCooldown = 3.5;
              this.events.onPlaySfx?.('sheep');
            }
          }
        }
      }

      let anyCollapsed = false;
      for (const t of s.tenders) {
        t.carePulse += dt * 4.2;
        if (s.paceMode === 'rest') {
          t.stamina = clamp(t.stamina + dt * 24, 0, 100);
          t.lag = Math.max(0.05, t.lag - dt * 0.25);
        } else if (s.paceMode === 'rush') {
          const drain = (t.id === 'joseph' ? 16.5 : 18.5) * terrainLoad + (t.needsCare ? 7 : 0);
          t.stamina = clamp(t.stamina - drain * dt, 0, 100);
          t.lag = Math.min(1, t.lag + dt * 0.24 * terrainLoad);
        } else {
          // 缓行：平地轻松回血；陡坡/掉队时轻微消耗，鼓励轻点照应
          const delta = t.needsCare ? -9.5 * terrainLoad : onSlope ? -3.2 : 8.5;
          t.stamina = clamp(t.stamina + delta * dt, 0, 100);
          t.lag = clamp(t.lag + (t.needsCare ? 0.08 : -0.09) * dt, 0.05, 0.9);
        }
        if (t.stamina <= 4) anyCollapsed = true;
      }

      if (anyCollapsed && !s.haltedByStrain) {
        s.haltedByStrain = true;
        s.paceMode = 'rest';
        this.events.onPlaySfx?.('warn');
        this.triggerShake(4, 0.24);
        this.events.onPlayVoice?.('n_05');
        this.pushToast('「若是催赶一天，群畜都必死了」（创 33:13）——停步或轻点掉队者照应恢复！', 'warn', 4.5);
      }

      if (s.caravanProgress >= 100) {
        s.pacePhase = 'guards_choice';
        s.tenders.forEach((t) => {
          t.needsCare = false;
        });
        this.events.onPlaySfx?.('chime');
        this.events.onPlayVoice?.('d_11');
      }
    } else if (s.pacePhase === 'esau_depart') {
      s.departProgress = Math.min(1, s.departProgress + dt * 0.42);
    }
  }

  private updateCrossroadsAct(dt: number): void {
    const s = this.state;
    if (s.crossroadsPhase === 'ford' && s.isHoldingFord) {
      s.fordProgress = Math.min(1, s.fordProgress + dt * 0.68);
      if (Math.random() < dt * 8) {
        this.spawnParticles('water', 0.2 + s.fordProgress * 0.6, 0.59, 1);
      }
      if (this.stepSoundCooldown <= 0) {
        this.stepSoundCooldown = 0.45;
        this.events.onPlaySfx?.('water');
      }
      if (s.fordProgress >= 1) {
        s.isHoldingFord = false;
        s.crossroadsPhase = 'scale';
        this.events.onPlaySfx?.('chime');
      }
    } else if (s.crossroadsPhase === 'scale') {
      // 真实物理弹簧天平：0银 = -0.78，100银 = 0.0（水平平衡）
      const targetTilt = -0.78 * (1 - s.silverCount / 100);
      const springK = 22;
      const damp = 4.6;
      const acc = (targetTilt - s.scaleTilt) * springK - s.scaleVel * damp;
      s.scaleVel += acc * dt;
      s.scaleTilt = clamp(s.scaleTilt + s.scaleVel * dt, -0.92, 0.25);
    } else if (s.crossroadsPhase === 'altar_name') {
      if (Math.random() < dt * 5) {
        this.spawnParticles('ember', 0.5 + (Math.random() - 0.5) * 0.04, 0.47, 1);
      }
    }
  }
}
