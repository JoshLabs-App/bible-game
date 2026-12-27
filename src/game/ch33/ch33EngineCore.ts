import type { DiscoveryId } from '../../data/ch33GameStudy';
import {
  type Ch33ActId,
  type Ch33EngineEvents,
  type Ch33GameState,
  type DialogueBubble,
  type ParticleFx,
} from './ch33Types';

// 第33章引擎底座：初始状态、台词表、共享字段与通用效果（自 ch33Engine.ts 原样拆出）
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

const VOICE_DIALOGUES: Record<string, DialogueBubble> = {
  '32-30': {
    speaker: '旁白',
    side: 'center',
    verseRef: '创 32:30',
    text: '雅各便给那地方起名叫毗努伊勒，意思说：「我面对面见了神，我的性命仍得保全。」',
    clipId: '32-30',
  },
  '32-31': {
    speaker: '旁白',
    side: 'center',
    verseRef: '创 32:31',
    text: '日头刚出来的时候，雅各经过毗努伊勒，他的大腿就瘸了。',
    clipId: '32-31',
  },
  d_01: { speaker: '以扫', side: 'right', verseRef: '创 33:5', text: '这些和你同行的是谁呢？', clipId: 'd_01' },
  d_02: { speaker: '雅各', side: 'left', verseRef: '创 33:5', text: '这些孩子是神施恩给你的仆人的。', clipId: 'd_02' },
  d_03: { speaker: '以扫', side: 'right', verseRef: '创 33:8', text: '我所遇见的这些群畜是甚么意思呢？', clipId: 'd_03' },
  d_04: { speaker: '雅各', side: 'left', verseRef: '创 33:8', text: '是要在我主面前蒙恩的。', clipId: 'd_04' },
  d_05: { speaker: '以扫', side: 'right', verseRef: '创 33:9', text: '兄弟啊，我的已经够了，你的仍归你吧！', clipId: 'd_05' },
  d_06: {
    speaker: '雅各',
    side: 'left',
    verseRef: '创 33:10',
    text: '不然，我若在你眼前蒙恩，就求你从我手里收下这礼物；因为我见了你的面，如同见了神的面，并且你容纳了我。',
    clipId: 'd_06',
  },
  d_07: {
    speaker: '雅各',
    side: 'left',
    verseRef: '创 33:11',
    text: '求你收下我带来给你的礼物；因为神恩待我，使我充足。',
    clipId: 'd_07',
  },
  d_08: { speaker: '以扫', side: 'right', verseRef: '创 33:12', text: '我们可以起身前往，我在你前头走。', clipId: 'd_08' },
  d_09: {
    speaker: '雅各',
    side: 'left',
    verseRef: '创 33:13',
    text: '我主知道孩子们年幼娇嫩，牛羊也正在乳养的时候，若是催赶一天，群畜都必死了。',
    clipId: 'd_09',
  },
  d_10: {
    speaker: '雅各',
    side: 'left',
    verseRef: '创 33:14',
    text: '求我主在仆人前头走，我要量着在我面前群畜和孩子的力量慢慢的前行，直走到西珥我主那里。',
    clipId: 'd_10',
  },
  d_11: { speaker: '以扫', side: 'right', verseRef: '创 33:15', text: '容我把跟随我的人留几个在你这里。', clipId: 'd_11' },
  d_12: { speaker: '雅各', side: 'left', verseRef: '创 33:15', text: '何必呢？只要在我主眼前蒙恩就是了。', clipId: 'd_12' },
};

export function createInitialCh33State(): Ch33GameState {
  return {
    act: 'dawn',
    time: 0,
    shakeTime: 0,
    shakePower: 0,
    discoveries: new Set<DiscoveryId>(),
    dialogue: null,
    toastText: '',
    toastTimer: 0,
    toastTone: 'neutral',
    particles: [],

    dawnPhase: 'crouch',
    liftProgress: 0,
    sunrise: 0.08,
    horizonDust: 0,

    ranksPhase: 'arrange',
    rankSlots: { front: null, mid: null, back: null },
    selectedGroup: null,
    playerMatchedBible: false,
    playerSnapshot: null,
    dangerApproach: 0,

    bowsPhase: 'approach',
    jacobX: 19,
    jacobWalkCycle: 0,
    limpPhase: 0,
    isHoldingWalk: false,
    isHoldingBow: false,
    bowHoldProgress: 0,
    bowCount: 0,
    bowAnim: 0,
    esauX: 93,
    esauTension: 1,
    guardWarningTimer: 0,
    shatterProgress: 0,
    embraceProgress: 0,
    countedVerbs: [false, false, false, false],
    familyBowIndex: 0,
    familyBowTimer: 0,
    footprints: [],

    blessingPhase: 'panim',
    panimMatched: false,
    gen27Peeked: false,
    minhahTried: false,
    berakahAccepted: false,
    blessingGlow: 0,

    pacePhase: 'intro',
    paceMode: 'slow',
    caravanProgress: 0,
    esauRunnerProgress: 12,
    tenders: [
      { id: 'joseph', label: '幼童约瑟', stamina: 100, lag: 0.05, needsCare: false, carePulse: 0 },
      { id: 'ewes', label: '乳养母羊与羊羔', stamina: 100, lag: 0.1, needsCare: false, carePulse: 0 },
      { id: 'calves', label: '乳牛与牛犊', stamina: 100, lag: 0.14, needsCare: false, carePulse: 0 },
    ],
    herderCareAnim: 0,
    haltedByStrain: false,
    guardsTriedAccept: false,
    departProgress: 0,

    crossroadsPhase: 'compass',
    examinedSeir: false,
    examinedBethel: false,
    succothHouse: false,
    succothBooths: 0,
    fordProgress: 0,
    isHoldingFord: false,
    silverCount: 0,
    scaleTilt: -0.78,
    scaleVel: 0,
    altarStones: 0,
    altarFire: 0,
    altarNameWrong: '',

    epilogueReveal: 0,
    reflectionIndex: 0,
  };
}


export abstract class Ch33EngineCore {
  public abstract jumpToAct(act: Ch33ActId): void;

  public readonly state: Ch33GameState;
  protected events: Ch33EngineEvents;
  protected stepSoundCooldown = 0;
  protected careSpawnTimer = 2.1;
  protected sheepSoundCooldown = 0;
  protected autoVerbTimer = 0;
  protected dawnTimer = 0;
  protected bowReleaseCooldown = 0;
  protected autoStrideToNextMark = false;
  protected dawnAutoLifting = false;

  constructor(events: Ch33EngineEvents = {}) {
    this.state = createInitialCh33State();
    this.events = events;
  }

  public notifyVoiceClipActive(clipId: string | null): void {
    if (!clipId) {
      this.state.dialogue = null;
      this.events.onDialogueChange?.(null);
      return;
    }
    const entry = VOICE_DIALOGUES[clipId] ?? null;
    this.state.dialogue = entry;
    this.events.onDialogueChange?.(entry);
  }

  public unlockDiscovery(id: DiscoveryId): void {
    if (this.state.discoveries.has(id)) return;
    this.state.discoveries.add(id);
    this.events.onDiscoveryUnlocked?.(id);
  }

  public pushToast(text: string, tone: 'neutral' | 'gold' | 'warn' = 'neutral', duration = 3.2): void {
    this.state.toastText = text;
    this.state.toastTone = tone;
    this.state.toastTimer = duration;
  }

  public triggerShake(power = 4, duration = 0.22): void {
    this.state.shakePower = Math.max(this.state.shakePower, power);
    this.state.shakeTime = Math.max(this.state.shakeTime, duration);
  }

  public spawnParticles(
    kind: ParticleFx['kind'],
    x: number,
    y: number,
    count: number
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'shatter' ? 0.14 + Math.random() * 0.24 : 0.03 + Math.random() * 0.09;
      this.state.particles.push({
        x: x + (Math.random() - 0.5) * 0.03,
        y: y + (Math.random() - 0.5) * 0.03,
        vx: Math.cos(a) * sp,
        vy: kind === 'ember' ? -0.06 - Math.random() * 0.09 : Math.sin(a) * sp - (kind === 'gold' ? 0.05 : 0.02),
        life: kind === 'shatter' ? 1.45 : kind === 'ember' ? 1.6 : 0.9,
        maxLife: kind === 'shatter' ? 1.45 : kind === 'ember' ? 1.6 : 0.9,
        size: kind === 'shatter' ? 4 + Math.random() * 4 : 2.5 + Math.random() * 3.5,
        kind,
      });
    }
    if (this.state.particles.length > 140) {
      this.state.particles.splice(0, this.state.particles.length - 140);
    }
  }

  // ================= Act 0: 黎明扶起雅各 =================

  public setDawnLiftProgress(progress: number): void {
    const s = this.state;
    if (s.act !== 'dawn' || s.dawnPhase !== 'crouch') return;
    s.liftProgress = clamp(progress, 0, 1);
    s.sunrise = 0.08 + s.liftProgress * 0.62;
    if (s.liftProgress >= 0.96) {
      this.completeDawnLift();
    }
  }

  /** 松手或轻点扶起：只要已拉过 28% 或轻点按钮，丝滑惯性完成扶起，绝不半途卡死 */
  public releaseDawnLift(fromTap = false): void {
    const s = this.state;
    if (s.act !== 'dawn' || s.dawnPhase !== 'crouch') return;
    if (fromTap || s.liftProgress >= 0.28) {
      this.dawnAutoLifting = true;
    } else {
      s.liftProgress = 0;
      s.sunrise = 0.08;
    }
  }

  public completeDawnLift(): void {
    const s = this.state;
    if (s.act !== 'dawn' || s.dawnPhase !== 'crouch') return;
    this.dawnAutoLifting = false;
    s.liftProgress = 1;
    s.dawnPhase = 'risen';
    this.dawnTimer = 0;
    this.events.onPlaySfx?.('chime');
    this.events.onVibrate?.(18);
    this.spawnParticles('gold', 0.45, 0.54, 14);
    this.events.onPlayVoice?.('32-30', ['32-31']);
  }

  public enterRanksFromDawn(): void {
    if (this.state.act !== 'dawn') return;
    this.jumpToAct('ranks');
  }

  // ================= Act 1: 自由排阵与镜像对照（单指直点自动落位 + 轻点互换） =================
}
