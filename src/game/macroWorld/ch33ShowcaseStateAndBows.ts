import { plateUvToGrid } from '../../assets/terrainPlates';
import { Ch33VoiceClipId } from '../../audio/ch33VoicePlayer';
import { MIDDLE_EAST_SITES, MiddleEastSite } from '../../data/worldGeographyAndEras';
import type { SuccothEscort } from '../succothEscort';
import { Unit } from '../../types';
import { Ch33RankGroup, Ch33ShowcasePhase, Ch33ShowcaseState, Ch33SpeechBubble } from './types';
import type { MacroWorld } from '../macroWorld';

export const macroCh33ShowcaseStateMethods = {
  openSuccothPlaytest(this: MacroWorld): void {
    this.succothPlaytest = true;
    this.resetGuidedChapterProgress(33);
    this.completedChapters.delete(33);
    this.completedTaskIds.add('t_ch33_offer_blessing');
    this.unlockedVerseMax[33] = 11;
    this.enterGuidedBeat(33, 1, false);
    // The standalone escort opens after Esau and his gifts have departed for Seir.
    this.units = this.units.filter((u) => u.squadGroupKey !== 'esau_army' && u.squadGroupKey !== 'esau_gift');
    this.currentVerse = 11;
    this.dispatchMosesToTask('t_ch33_build_succoth');
  },

  getSuccothEscortHud(this: MacroWorld): ReturnType<SuccothEscort['getHud']> | null {
    return this.succothEscort?.getHud() ?? null;
  },

  getSuccothEscortMap(this: MacroWorld): ReturnType<SuccothEscort['getMap']> | null {
    return this.succothEscort?.getMap() ?? null;
  },

  getMovingSuccothEscortFocus(this: MacroWorld): ReturnType<SuccothEscort['getFocus']> | null {
    const escort = this.succothEscort;
    return escort && (escort.phase === 'walking' || escort.phase === 'waiting')
      ? escort.getFocus()
      : null;
  },

  setSuccothPausedByUi(this: MacroWorld, paused: boolean): void {
    if (this.succothEscort) {
      this.succothEscort.pausedByUi = paused;
    }
  },

  triggerCameraShake(this: MacroWorld, intensity = 1.5, duration = 0.16): void {
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, intensity);
    this.cameraShakeTimer = Math.max(this.cameraShakeTimer, duration);
  },

  spawnJuiceEffect(
    this: MacroWorld,
    kind: 'golden_ripple' | 'dust_puff' | 'water_ripple' | 'altar_ember',
    gx: number,
    gy: number,
    count = 1,
    color?: string
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.6;
      const spread = count > 1 ? 0.22 + Math.random() * 0.45 : 0;
      const maxLife =
        kind === 'golden_ripple' ? 0.95 : kind === 'water_ripple' ? 1.15 : kind === 'altar_ember' ? 1.45 : 0.72;
      this.effects.push({
        id: `fx_${this.uidSeq++}`,
        x: gx + Math.cos(angle) * spread,
        y: gy + Math.sin(angle) * spread,
        z: kind === 'altar_ember' ? 16 + Math.random() * 12 : 4,
        vx: kind === 'dust_puff' ? Math.cos(angle) * 0.45 : (Math.random() - 0.5) * 0.25,
        vy: kind === 'dust_puff' ? Math.sin(angle) * 0.45 : (Math.random() - 0.5) * 0.25,
        vz: kind === 'altar_ember' ? 18 + Math.random() * 14 : kind === 'dust_puff' ? 6 : 0,
        life: maxLife,
        maxLife,
        color:
          color ||
          (kind === 'golden_ripple'
            ? '#e4bc77'
            : kind === 'water_ripple'
              ? '#bae6fd'
              : kind === 'altar_ember'
                ? '#fb923c'
                : '#e7dcc6'),
        size: kind === 'golden_ripple' || kind === 'water_ripple' ? 26 : kind === 'altar_ember' ? 3.2 : 8.5,
        kind,
      });
    }
  },

  getCh33Layout(this: MacroWorld): {
    jabbokPt: { gx: number; gy: number };
    meetPt: { gx: number; gy: number };
    esauCampPt: { gx: number; gy: number };
    fordPt: { gx: number; gy: number };
    shechemPt: MiddleEastSite;
    formationSlots: Array<{ index: number; label: string; gx: number; gy: number }>;
    bowWaypoints: Array<{ step: number; gx: number; gy: number }>;
  } {
    // 全部沿雅博河南岸宽阔干地线布阵（dJabbok >= 0.0028，彻底远离北侧河道水面）
    const jabbokPt = plateUvToGrid('near_east', 0.3372, 0.4995);
    const meetPt = plateUvToGrid('near_east', 0.3448, 0.5022);
    const esauCampPt = plateUvToGrid('near_east', 0.3494, 0.5052);
    const fordPt = plateUvToGrid('near_east', 0.319, 0.495);
    const shechemPt = MIDDLE_EAST_SITES.shechem;
    const formationSlots = [
      { index: 0, label: '前列', gx: jabbokPt.gx + 1.4, gy: jabbokPt.gy + 0.8 },
      { index: 1, label: '中列', gx: jabbokPt.gx - 0.3, gy: jabbokPt.gy + 1.25 },
      { index: 2, label: '后列', gx: jabbokPt.gx - 2.0, gy: jabbokPt.gy + 1.7 },
    ];
    const startX = jabbokPt.gx + 3.4;
    const startY = jabbokPt.gy + 0.2;
    const endX = meetPt.gx - 0.8;
    const endY = meetPt.gy - 0.1;
    const bowWaypoints = Array.from({ length: 7 }, (_, i) => {
      const t = (i + 1) / 7;
      return {
        step: i + 1,
        gx: startX + (endX - startX) * t,
        gy: startY + (endY - startY) * t,
      };
    });
    return { jabbokPt, meetPt, esauCampPt, fordPt, shechemPt, formationSlots, bowWaypoints };
  },

  /** 第 33 章原典对话改由 DOM 左右剧场栏 (#ch33-dialogue-stage) 驱动，此钩子保留用于扩展同步 */
  handleCh33VoiceClipStarted(this: MacroWorld, _clipId: Ch33VoiceClipId): void {
    // no-op: canvas speech bubbles retired in favor of #ch33-dialogue-stage
  },

  pushCh33SpeechBubble(this: MacroWorld, opts: {
    speaker: string;
    text: string;
    unit?: Unit;
    gx?: number;
    gy?: number;
    duration?: number;
    priority?: number;
  }): void {
    const duration = Math.max(2.6, Math.min(6.0, opts.duration ?? 2.9));
    const gx = opts.unit ? opts.unit.x : (opts.gx ?? 0);
    const gy = opts.unit ? opts.unit.y : (opts.gy ?? 0);
    const bubble: Ch33SpeechBubble = {
      id: `ch33_bub_${this.uidSeq++}`,
      speaker: opts.speaker,
      text: opts.text,
      unitId: opts.unit?.id,
      gx,
      gy,
      life: duration,
      maxLife: duration,
      priority: opts.priority ?? 10,
    };
    const sameIdx = this.ch33SpeechBubbles.findIndex((b) => b.speaker === opts.speaker);
    if (sameIdx >= 0) {
      this.ch33SpeechBubbles[sameIdx] = bubble;
      return;
    }
    while (this.ch33SpeechBubbles.length >= 2) {
      // 优先顶替剩余时间最短的旧气泡
      let dropIdx = 0;
      for (let i = 1; i < this.ch33SpeechBubbles.length; i++) {
        if (this.ch33SpeechBubbles[i].life < this.ch33SpeechBubbles[dropIdx].life) {
          dropIdx = i;
        }
      }
      this.ch33SpeechBubbles.splice(dropIdx, 1);
    }
    this.ch33SpeechBubbles.push(bubble);
  },

  /** 取消一幕开场 1.4s 远景自动推近（如玩家在开场阶段主动缩放/拖拽时调用） */
  cancelCh33Act1IntroZoom(this: MacroWorld): void {
    this.ch33Act1IntroZoomDone = true;
    this.ch33Act1IntroTimer = 0;
  },

  /** 供主循环在未触发手动防抢镜时平滑跟拍雅各慢走俯伏、以扫奔跑或涉渡约旦河 */
  getCh33ActiveFollowTarget(this: MacroWorld): { x: number; y: number; zoom?: number } | null {
    if (this.currentChapter !== 33) return null;
    const jacob = this.units.find((u) => u.kind === 'patriarch');
    if (!jacob) return null;
    if (this.guidedBeatIndex === 0) {
      if (this.ch33BowPhase === 'walking') {
        const { meetPt } = this.getCh33Layout();
        return {
          x: jacob.x * 0.7 + meetPt.gx * 0.3,
          y: jacob.y * 0.7 + meetPt.gy * 0.3,
        };
      }
      if (this.ch33EmbraceSeqPhase === 'esau_run') {
        const esau = this.units.find((u) => u.kind === 'raider');
        if (esau && !esau.isHiddenInEmbrace) {
          return {
            x: jacob.x * 0.55 + esau.x * 0.45,
            y: jacob.y * 0.55 + esau.y * 0.45,
          };
        }
      }
    } else if (this.guidedBeatIndex === 2 && this.ch33FordWading) {
      return { x: jacob.x, y: jacob.y, zoom: this.ch33FordStage === 'marching_shechem' ? 1.14 : 1.18 };
    }
    return null;
  },

  getCh33ShowcaseState(this: MacroWorld): Ch33ShowcaseState | null {
    if (this.currentChapter !== 33) return null;
    const actIndex = Math.max(0, Math.min(2, this.guidedBeatIndex)) as 0 | 1 | 2;
    const actTitles: Record<0 | 1 | 2, string> = {
      0: '第一幕 · 雅博渡口和解',
      1: '第二幕 · 献礼与疏割搭棚',
      2: '第三幕 · 渡河示剑筑坛',
    };

    const escortHud = this.succothEscort?.getHud() ?? null;
    const arranged = this.completedTaskIds.has('t_ch33_arrange_family');
    const hugged = this.completedTaskIds.has('t_ch33_seven_bows_hug');
    const offered = this.completedTaskIds.has('t_ch33_offer_blessing');
    const builtSuccoth = this.completedTaskIds.has('t_ch33_build_succoth');
    const forded = this.completedTaskIds.has('t_ch33_ford_jordan');
    const builtAltar = this.completedTaskIds.has('t_ch33_shechem_altar');

    let phase: Ch33ShowcasePhase = 'act1_arrange';
    let verseRef = '创 33:1–2';
    let subtitle = '「雅各举目观看，见以扫来了，后头跟着四百人。」请依次为前列、中列、后列排定家眷次序。';

    if (actIndex === 0) {
      if (!arranged) {
        phase = 'act1_arrange';
        verseRef = '创 33:1–2';
        if (this.ch33ArrangeResetTimer > 0) {
          subtitle = '队列顺序有误，即将重置重排（创 33:2）。';
        } else {
          const slotNames = ['前列', '中列', '尽后头'];
          const nextSlot = slotNames[Math.min(2, this.ch33RankOrder.length)];
          subtitle =
            this.ch33RankOrder.length === 0
              ? '「雅各举目观看，见以扫来了，后头跟着四百人。」请依创 33:2 选定排在【前列】的家眷。'
              : `已排定 ${this.ch33RankOrder.length} / 3 队，请选定排在【${nextSlot}】的家眷。`;
        }
      } else if (!hugged && this.ch33EmbraceSeqPhase === 'none') {
        phase = 'act1_bow';
        verseRef = '创 33:3';
        subtitle =
          this.ch33BowPhase === 'bowing' && this.ch33BowCount >= 7
            ? '雅各第七次俯伏在地，静候哥哥以扫迎面奔来。'
            : this.ch33BowPhase !== 'idle'
              ? `雅各忍着大腿微跛，正步向第 ${this.ch33BowTargetStep} 处脚印俯伏在地（${this.ch33BowTargetStep} / 7）……`
              : this.ch33BowCount === 0
                ? '「他自己在他们前头过去，一连七次俯伏在地，才就近他哥哥。」点击下方或沙盘脚印步步俯伏。'
                : `雅各忍着大腿微跛，向前迈步俯伏（${this.ch33BowCount} / 7）——${this.ch33BowCount >= 4 ? '以扫阵前的肃杀之气渐散，缓缓卸下戒备。' : '远处以扫仍紧盯雅各的一举一动。'}`;
      } else if (!hugged) {
        phase = 'act1_embrace';
        verseRef = '创 33:4–7';
        subtitle = '兄弟相拥而泣，二十年恩怨化作眼泪。';
      } else {
        phase = 'act1_done';
        verseRef = '创 33:4–7';
        subtitle = '两个使女、利亚与拉结约瑟都依次前来下拜，二十年积怨在黎明中冰释。';
      }
    } else if (actIndex === 1) {
      if (!offered) {
        if (this.ch33GiftPhase === 'herd') {
          phase = 'act2_gift_herd';
          verseRef = '创 33:8–9';
          subtitle = '「以扫说：我所遇见的这些群畜是甚么意思呢？」先将五群牲畜礼物驱赶到哥哥面前。';
        } else {
          phase = 'act2_gift_word';
          verseRef = '创 33:9–11';
          subtitle = '以扫推辞说：「兄弟啊，我的已经够了，你的仍归你吧！」雅各当以何言恳求哥哥收下？';
        }
      } else if (!builtSuccoth) {
        if (!this.succothEscort) {
          phase = 'act2_escort_intro';
          verseRef = '创 33:12–14';
          subtitle = '以扫收下「我的祝福」后愿与同行；雅各顾念孩童娇嫩、牛羊正在乳养，请哥哥先回西珥。';
        } else {
          phase = 'act2_escort_active';
          verseRef =
            escortHud?.verse === 17
              ? '创 33:17'
              : escortHud?.verse === 15
                ? '创 33:15'
                : escortHud?.verse === 13
                  ? '创 33:13'
                  : '创 33:13–14';
          subtitle = escortHud?.prompt ?? '带全队徐行前往疏割。';
        }
      } else {
        phase = 'act2_done';
        verseRef = '创 33:17';
        subtitle = '全队平安抵达疏割，盖房搭棚安顿家眷牲畜。';
      }
    } else {
      if (!forded) {
        phase = 'act3_ford';
        verseRef = '创 33:18';
        subtitle = this.ch33FordWading
          ? '全队正徐徐涉渡约旦河，水波映着迦南暮色，向示剑城平安前行……'
          : '「雅各从巴旦亚兰回来的时候，平平安安地到了迦南地的示剑城。」护送全队涉渡约旦河。';
      } else if (!this.ch33LandPurchased) {
        phase = 'act3_silver';
        verseRef = '创 33:19';
        const paid = [0, 25, 50, 100][Math.min(3, this.ch33SilverStep)];
        subtitle = `「就用一百块银子向示剑的父亲、哈抹的子孙买了支帐棚的那块地。」称付古银（已付 ${paid} / 100 块）。`;
      } else if (this.ch33AltarStoneStep < 3) {
        phase = 'act3_altar_stones';
        verseRef = '创 33:20';
        subtitle = `城东帐棚既已支搭，请在购得的土地上垒起未凿原石祭坛（已垒 ${this.ch33AltarStoneStep} / 3 层）。`;
      } else if (!builtAltar) {
        phase = 'act3_altar_name';
        verseRef = '创 33:20';
        subtitle = '原石圣坛已立，余烬微明。雅各在示剑为这座坛起什么名字？';
      } else {
        phase = 'act3_done';
        verseRef = '创 33:20';
        subtitle = '圣坛火起，雅各在示剑立坛敬拜神。';
      }
    }

    const paidValues = [0, 25, 50, 100];
    const silverPaid = paidValues[Math.min(3, this.ch33SilverStep)];

    return {
      actIndex,
      actTitle: actTitles[actIndex],
      phase,
      verseRef,
      subtitle,
      warningText: this.ch33WarningText || escortHud?.warningText || '',
      rankOrder: [...this.ch33RankOrder],
      bowCount: this.ch33BowCount,
      bowPhase: this.ch33BowPhase,
      bowTargetStep: this.ch33BowTargetStep,
      esauTension: this.ch33EsauTension,
      embraceSeqPhase: this.ch33EmbraceSeqPhase,
      giftPhase: this.ch33GiftPhase,
      escortHud,
      succothHouseBuilt: this.ch33SuccothHouseBuilt,
      succothBoothsBuilt: this.ch33SuccothBoothsBuilt,
      fordWading: this.ch33FordWading,
      silverStep: this.ch33SilverStep,
      silverPaid,
      silverRemaining: Math.max(0, 100 - silverPaid),
      eastTentPitched: this.ch33EastTentPitched,
      altarStoneStep: this.ch33AltarStoneStep,
      covenantEchoActive: this.ch33CovenantEchoTimer > 0,
      chapterCompleted: builtAltar,
    };
  },

  marchCh33GroupToSlot(this: MacroWorld, group: Ch33RankGroup, slotIdx: number): void {
    const { formationSlots } = this.getCh33Layout();
    const slot = formationSlots[Math.max(0, Math.min(2, slotIdx))];
    let idx = 0;
    this.units.forEach((u) => {
      if (u.squadGroupKey !== group) return;
      const cols = group === 'rank3' ? 2 : 3;
      const tx = slot.gx + ((idx % cols) - (cols - 1) / 2) * 1.05;
      const ty = slot.gy + Math.floor(idx / cols) * 0.62;
      u.path = [{ x: tx, y: ty }];
      u.speed = 9.2;
      u.startMoveDelay = idx * 0.04;
      u.task = { type: 'move', tx, ty };
      idx++;
    });
    this.spawnJuiceEffect('dust_puff', slot.gx, slot.gy, 4);
    this.spawnJuiceEffect('golden_ripple', slot.gx, slot.gy, 1);
  },

  assignCh33FamilyRank(this: MacroWorld, group: Ch33RankGroup): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 0) return;
    if (this.completedTaskIds.has('t_ch33_arrange_family')) return;
    if (this.ch33ArrangeResetTimer > 0) return;
    if (this.ch33RankOrder.includes(group)) return;

    this.ch33Act1IntroZoomDone = true;
    this.ch33Act1IntroTimer = 0;

    const slotIdx = this.ch33RankOrder.length;
    this.ch33RankOrder.push(group);
    this.ch33WarningText = '';
    this.ch33WarningTimer = 0;
    this.sound.playSelect(false);
    this.marchCh33GroupToSlot(group, slotIdx);

    const { jabbokPt, meetPt, formationSlots } = this.getCh33Layout();
    const slot = formationSlots[Math.max(0, Math.min(2, slotIdx))];

    if (this.ch33RankOrder.length < 3) {
      // 点选某队时微调近景焦点至该列位置（1.50–1.62）；排阵留白不编自创对白
      this.onFocusCameraToGrid?.(slot.gx, slot.gy, true, 1.56, false);
      return;
    }

    const isCorrect =
      this.ch33RankOrder[0] === 'rank1' &&
      this.ch33RankOrder[1] === 'rank2' &&
      this.ch33RankOrder[2] === 'rank3';
    if (!isCorrect) {
      this.sound.playWarningTone();
      this.triggerCameraShake(1.4, 0.16);
      this.ch33WarningText =
        '「叫两个使女和她们的孩子在前头，利亚和她的孩子在后头，拉结和约瑟在尽后头。」请重新按经文次序排定（创 33:2）';
      this.ch33WarningTimer = 2.8;
      this.ch33ArrangeResetTimer = 1.65;
      this.onFocusCameraToGrid?.(jabbokPt.gx - 0.35, jabbokPt.gy + 1.15, true, 1.54, false);
      return;
    }

    // 队列完全符合创 33:2：雅各越众走到家眷前头（创 33:3），先拉至 ~0.86 交代前方漫长路程！
    const jacobStartX = jabbokPt.gx + 3.4;
    const jacobStartY = jabbokPt.gy + 0.2;
    const jacob = this.units.find((u) => u.kind === 'patriarch');
    if (jacob) {
      jacob.name = '雅各（越众在前）';
      jacob.path = [{ x: jacobStartX, y: jacobStartY }];
      jacob.speed = 5.8;
      jacob.facing = Math.atan2(meetPt.gy - jacobStartY, meetPt.gx - jacobStartX);
      jacob.task = { type: 'move', tx: jacobStartX, ty: jacobStartY };
    }
    this.onFocusCameraToGrid?.(
      jacobStartX * 0.45 + meetPt.gx * 0.55,
      jacobStartY * 0.45 + meetPt.gy * 0.55,
      true,
      0.86,
      false
    );
    this.onCh33ScriptureCard?.('gen_33_2');
    const task = this.getCurrentGuidedBeat()?.tasks.find((t) => t.id === 't_ch33_arrange_family');
    if (task) this.completeSandtableTask(task);
  },

  resetCh33FamilyRanks(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.completedTaskIds.has('t_ch33_arrange_family')) return;
    this.ch33RankOrder = [];
    this.ch33ArrangeResetTimer = 0;
    const { jabbokPt } = this.getCh33Layout();
    const staging: Record<Ch33RankGroup, { gx: number; gy: number }> = {
      rank1: { gx: jabbokPt.gx + 0.9, gy: jabbokPt.gy + 1.6 },
      rank2: { gx: jabbokPt.gx - 0.55, gy: jabbokPt.gy + 2.1 },
      rank3: { gx: jabbokPt.gx - 2.0, gy: jabbokPt.gy + 2.55 },
    };
    const counts: Record<Ch33RankGroup, number> = { rank1: 0, rank2: 0, rank3: 0 };
    this.units.forEach((u) => {
      const g = u.squadGroupKey;
      if (g === 'rank1' || g === 'rank2' || g === 'rank3') {
        const idx = counts[g]++;
        const base = staging[g];
        const tx = base.gx + (idx % 3) * 0.9 - 0.8;
        const ty = base.gy + Math.floor(idx / 3) * 0.55;
        u.path = [{ x: tx, y: ty }];
        u.speed = 8.0;
        u.task = { type: 'move', tx, ty };
      }
    });
  },

  triggerCh33RedZoneBounce(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 0) return;
    if (this.ch33BowCount >= 7 || this.completedTaskIds.has('t_ch33_seven_bows_hug')) return;
    this.sound.playWarningTone();
    this.triggerCameraShake(1.6, 0.16);
    this.ch33WarningText =
      '「他自己在他们前头过去，一连七次俯伏在地，才就近他哥哥。」请沿脚印步步俯伏前行（创 33:3）';
    this.ch33WarningTimer = 2.6;
    const jacob = this.units.find((u) => u.kind === 'patriarch');
    if (jacob) {
      jacob.path = [{ x: jacob.x - 0.45, y: jacob.y - 0.4 }];
      jacob.speed = 6.0;
      jacob.task = { type: 'move', tx: jacob.x - 0.45, ty: jacob.y - 0.4 };
    }
  },

  /** 沿雅博渡口 -> 会合点南岸干地走廊，令三列家眷始终保持安全梯队距离随雅各缓步跟进 */
  advanceCh33FamilyBehindJacob(this: MacroWorld, leadX: number, leadY: number, speed: number): void {
    const { jabbokPt, meetPt } = this.getCh33Layout();
    const dx = meetPt.gx - jabbokPt.gx;
    const dy = meetPt.gy - jabbokPt.gy;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    // 垂直向南干地法向（+gx, +gy 方向，确保队伍永远在干地南侧）
    const leadAlong = (leadX - jabbokPt.gx) * ux + (leadY - jabbokPt.gy) * uy;
    const lagByGroup: Record<Ch33RankGroup, number> = {
      rank1: 3.4,
      rank2: 5.3,
      rank3: 7.2,
    };
    const counts: Record<Ch33RankGroup, number> = { rank1: 0, rank2: 0, rank3: 0 };
    this.units.forEach((u) => {
      const g = u.squadGroupKey;
      if (g !== 'rank1' && g !== 'rank2' && g !== 'rank3') return;
      const idx = counts[g]++;
      const targetAlong = Math.max(0, leadAlong - lagByGroup[g]);
      const baseX = jabbokPt.gx + ux * targetAlong + 0.25;
      const baseY = jabbokPt.gy + uy * targetAlong + 0.65;
      const curAlong = (u.x - jabbokPt.gx) * ux + (u.y - jabbokPt.gy) * uy;
      if (targetAlong <= curAlong + 0.15) return;
      const cols = g === 'rank3' ? 2 : 3;
      const ox = ((idx % cols) - (cols - 1) / 2) * 0.72;
      const oy = Math.floor(idx / cols) * 0.56;
      const tx = baseX + ox;
      const ty = baseY + oy;
      u.speed = speed;
      u.startMoveDelay = g === 'rank1' ? 0 : g === 'rank2' ? 0.08 : 0.16;
      u.path = [{ x: tx, y: ty }];
      u.task = { type: 'move', tx, ty };
    });
  },

  /** 为三列家眷指定会合点西侧南岸干地的观礼/下拜站位（确保三列稳稳落入 1.36x 镜头画面内） */
  getCh33FamilyBowTargets(this: MacroWorld): Map<string, { tx: number; ty: number }> {
    const { meetPt } = this.getCh33Layout();
    const rankOffsets: Record<Ch33RankGroup, { dx: number; dy: number }> = {
      rank1: { dx: -2.4, dy: 0.35 },
      rank2: { dx: -4.1, dy: 0.75 },
      rank3: { dx: -5.8, dy: 1.15 },
    };
    const counts: Record<Ch33RankGroup, number> = { rank1: 0, rank2: 0, rank3: 0 };
    const targets = new Map<string, { tx: number; ty: number }>();
    this.units.forEach((u) => {
      const g = u.squadGroupKey;
      if (g !== 'rank1' && g !== 'rank2' && g !== 'rank3') return;
      const idx = counts[g]++;
      const off = rankOffsets[g];
      const cols = g === 'rank3' ? 2 : 3;
      const tx = meetPt.gx + off.dx + ((idx % cols) - (cols - 1) / 2) * 0.66;
      const ty = meetPt.gy + off.dy + Math.floor(idx / cols) * 0.54;
      targets.set(u.id, { tx, ty });
    });
    return targets;
  },

  marchCh33FamilyToBowTargets(this: MacroWorld, speed: number, staggered: boolean): void {
    const targets = this.getCh33FamilyBowTargets();
    this.units.forEach((u) => {
      const g = u.squadGroupKey;
      if (g !== 'rank1' && g !== 'rank2' && g !== 'rank3') return;
      const t = targets.get(u.id);
      if (!t) return;
      if (Math.hypot(u.x - t.tx, u.y - t.ty) <= 0.25) {
        u.path = [];
        u.task = { type: 'idle' };
        return;
      }
      u.speed = speed;
      u.startMoveDelay = staggered ? (g === 'rank1' ? 0 : g === 'rank2' ? 0.14 : 0.28) : 0;
      u.path = [{ x: t.tx, y: t.ty }];
      u.task = { type: 'move', tx: t.tx, ty: t.ty };
    });
  },

  isCh33RankSettledAtBowTarget(this: MacroWorld, group: Ch33RankGroup, targets: Map<string, { tx: number; ty: number }>): boolean {
    const members = this.units.filter((u) => u.squadGroupKey === group);
    if (members.length === 0) return true;
    const rep = members.find((u) => !u.isMateCompanion) ?? members[0];
    const t = targets.get(rep.id);
    if (!t) return true;
    return rep.path.length === 0 || Math.hypot(rep.x - t.tx, rep.y - t.ty) <= 0.55;
  },

  computeCh33EsauTensionForStep(this: MacroWorld, step: number): number {
    // 前 3 步以扫仍紧绷戒备；第 4 步起逐级消退，第 7 步完全卸下戒备
    const curve = [1.0, 0.98, 0.94, 0.88, 0.68, 0.44, 0.22, 0.0];
    return curve[Math.max(0, Math.min(7, step))];
  },

  triggerCh33ManualBowStep(this: MacroWorld): void {
    if (this.currentChapter !== 33 || this.guidedBeatIndex !== 0) return;
    if (!this.completedTaskIds.has('t_ch33_arrange_family')) return;
    if (this.completedTaskIds.has('t_ch33_seven_bows_hug')) return;
    if (this.ch33EmbraceSeqPhase !== 'none' || this.ch33BowPhase !== 'idle') return;
    if (this.ch33BowCount >= 7) return;

    const nextStep = this.ch33BowCount + 1;
    this.ch33BowTargetStep = nextStep;
    this.ch33BowPhase = 'walking';
    this.ch33BowPhaseTimer = 0;
    this.ch33BowFootprintTimer = 0;
    this.ch33WarningText = '';
    this.ch33WarningTimer = 0;

    const { bowWaypoints, meetPt, esauCampPt } = this.getCh33Layout();
    const wp = bowWaypoints[nextStep - 1];
    const jacob = this.units.find((u) => u.kind === 'patriarch');
    const esau = this.units.find((u) => u.kind === 'raider');

    if (jacob && wp) {
      jacob.bowTilt = 0;
      jacob.hasPenielLimp = true;
      jacob.speed = 3.9; // ~3.8–4.2 grid/s，实走约 0.55–0.70s 抵达下一俯伏点
      jacob.path = [{ x: wp.gx, y: wp.gy }];
      jacob.task = { type: 'move', tx: wp.gx, ty: wp.gy };
      jacob.facing = Math.atan2(wp.gy - jacob.y, wp.gx - jacob.x);
      jacob.name = `雅各（正前往第 ${nextStep} 拜）`;
      this.spawnJuiceEffect('dust_puff', jacob.x, jacob.y, 1);
    }

    // 三列家眷随雅各七拜保持安全梯队距离（后方 ~3.6 / 5.6 / 7.6 格）同步沿南岸干地缓步跟进
    if (wp) {
      this.advanceCh33FamilyBehindJacob(wp.gx, wp.gy, 3.6);
    }

    // 远端以扫随步点缓步前移；第 4 步起紧张雾气逐级消退并收起戒备
    if (esau && !esau.isHiddenInEmbrace) {
      const esauFrac = Math.min(0.24, nextStep * 0.036);
      const ex = esauCampPt.gx + (meetPt.gx - esauCampPt.gx) * esauFrac;
      const ey = esauCampPt.gy + (meetPt.gy - esauCampPt.gy) * esauFrac;
      esau.speed = 2.4;
      esau.path = [{ x: ex, y: ey }];
      esau.task = { type: 'move', tx: ex, ty: ey };
      esau.facing = Math.atan2(meetPt.gy - esau.y, meetPt.gx - esau.x);
      if (nextStep >= 5) {
        esau.name = '以扫（凝望渐缓）';
      }
    }

    // 第 1 步推近至 1.22，每步递增 +0.06 至第 6 步 1.52（双锚焦点：雅各 70% + meetPt 30%）
    if (wp) {
      const stepZoom = nextStep <= 6 ? 1.22 + (nextStep - 1) * 0.06 : 1.52;
      this.onFocusCameraToGrid?.(
        wp.gx * 0.7 + meetPt.gx * 0.3,
        wp.gy * 0.7 + meetPt.gy * 0.3,
        true,
        stepZoom,
        false
      );
    }

    // 创 33:3 七拜途中保持庄重留白，仅以脚步声与渐进竖琴伴奏烘托谦卑心境
  },

};
