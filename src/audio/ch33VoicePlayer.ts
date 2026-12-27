export type Ch33VoiceClipId =
  | 'd_01'
  | 'd_02'
  | 'd_03'
  | 'd_04'
  | 'd_05'
  | 'd_06'
  | 'd_07'
  | 'd_08'
  | 'd_09'
  | 'd_10'
  | 'd_11'
  | 'd_12'
  | 'n_01'
  | 'n_02'
  | 'n_03'
  | 'n_04'
  | 'n_05'
  | 'n_06'
  | 'n_07'
  | 'n_08';

export type Ch33VoiceKind = 'dialogue' | 'narrator';
export type Ch33DialogueSide = 'left' | 'right';
export type Ch33DialogueGroup = 'g1_family' | 'g2_gift' | 'g3_journey' | 'g4_guards';

export type Ch33ScriptureCardId =
  | 'gen_33_2'
  | 'gen_33_3'
  | 'gen_33_4'
  | 'gen_33_17'
  | 'gen_33_20';

export interface Ch33VoiceClipMeta {
  id: Ch33VoiceClipId;
  kind: Ch33VoiceKind;
  speaker: string;
  /** 对话展示站位：左 = 雅各（西侧营队），右 = 以扫（东侧来阵） */
  side?: Ch33DialogueSide;
  /** 节次角标（如「创 33:5」） */
  verseLabel?: string;
  /** 兼容别名 */
  verseRef?: string;
  /** 所属原典对话场次，切换场次时自动清场避免新旧问答混叠 */
  dialogueGroup?: Ch33DialogueGroup;
  text: string;
  src: string;
}

export interface Ch33ScriptureCardMeta {
  id: Ch33ScriptureCardId;
  refLabel: string;
  text: string;
}

export interface Ch33VoicePlayOptions {
  /** 允许自然播毕后衔接下一条语音（单条简写） */
  followUpClipId?: Ch33VoiceClipId;
  /** 允许自然播毕后顺次衔接的多句链（如 d_03 -> d_04 -> d_05；任何新事件或停音立刻取消，绝不排队积压） */
  followUpClipIds?: Ch33VoiceClipId[];
  /** 触发衔接前校验是否仍在对应场景阶段 */
  canPlayFollowUp?: () => boolean;
  /** 新阶段/玩家新动作触发的旁白允许 120ms 淡出切掉旧对白；同帧竞态下默认严格遵循 角色对白 > 旁白解说 */
  allowInterruptDialogue?: boolean;
}

export const CH33_VOICE_CLIPS: Record<Ch33VoiceClipId, Ch33VoiceClipMeta> = {
  // ① 问家眷（创 33:5）
  d_01: {
    id: 'd_01',
    kind: 'dialogue',
    speaker: '以扫',
    side: 'right',
    verseLabel: '创 33:5',
    verseRef: '创 33:5',
    dialogueGroup: 'g1_family',
    text: '这些和你同行的是谁呢？',
    src: '/audio/ch33/d_01.mp3',
  },
  d_02: {
    id: 'd_02',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:5',
    verseRef: '创 33:5',
    dialogueGroup: 'g1_family',
    text: '这些孩子是神施恩给你的仆人的。',
    src: '/audio/ch33/d_02.mp3',
  },
  // ② 问群畜与纳礼（创 33:8–11上）
  d_03: {
    id: 'd_03',
    kind: 'dialogue',
    speaker: '以扫',
    side: 'right',
    verseLabel: '创 33:8',
    verseRef: '创 33:8',
    dialogueGroup: 'g2_gift',
    text: '我所遇见的这些群畜是甚么意思呢？',
    src: '/audio/ch33/d_03.mp3',
  },
  d_04: {
    id: 'd_04',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:8',
    verseRef: '创 33:8',
    dialogueGroup: 'g2_gift',
    text: '是要在我主面前蒙恩的。',
    src: '/audio/ch33/d_04.mp3',
  },
  d_05: {
    id: 'd_05',
    kind: 'dialogue',
    speaker: '以扫',
    side: 'right',
    verseLabel: '创 33:9',
    verseRef: '创 33:9',
    dialogueGroup: 'g2_gift',
    text: '兄弟啊，我的已经够了，你的仍归你吧！',
    src: '/audio/ch33/d_05.mp3',
  },
  d_06: {
    id: 'd_06',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:10',
    verseRef: '创 33:10',
    dialogueGroup: 'g2_gift',
    text: '不然，我若在你眼前蒙恩，就求你从我手里收下这礼物；因为我见了你的面，如同见了神的面，并且你容纳了我。',
    src: '/audio/ch33/d_06.mp3',
  },
  d_07: {
    id: 'd_07',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:11',
    verseRef: '创 33:11',
    dialogueGroup: 'g2_gift',
    text: '求你收下我带来给你的礼物；因为神恩待我，使我充足。',
    src: '/audio/ch33/d_07.mp3',
  },
  // ③ 邀同行与辞谢（创 33:12–14）
  d_08: {
    id: 'd_08',
    kind: 'dialogue',
    speaker: '以扫',
    side: 'right',
    verseLabel: '创 33:12',
    verseRef: '创 33:12',
    dialogueGroup: 'g3_journey',
    text: '我们可以起身前往，我在你前头走。',
    src: '/audio/ch33/d_08.mp3',
  },
  d_09: {
    id: 'd_09',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:13',
    verseRef: '创 33:13',
    dialogueGroup: 'g3_journey',
    text: '我主知道孩子们年幼娇嫩，牛羊也正在乳养的时候，若是催赶一天，群畜都必死了。',
    src: '/audio/ch33/d_09.mp3',
  },
  d_10: {
    id: 'd_10',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:14',
    verseRef: '创 33:14',
    dialogueGroup: 'g3_journey',
    text: '求我主在仆人前头走，我要量着在我面前群畜和孩子的力量慢慢的前行，直走到西珥我主那里。',
    src: '/audio/ch33/d_10.mp3',
  },
  // ④ 留随从与婉谢（创 33:15）
  d_11: {
    id: 'd_11',
    kind: 'dialogue',
    speaker: '以扫',
    side: 'right',
    verseLabel: '创 33:15',
    verseRef: '创 33:15',
    dialogueGroup: 'g4_guards',
    text: '容我把跟随我的人留几个在你这里。',
    src: '/audio/ch33/d_11.mp3',
  },
  d_12: {
    id: 'd_12',
    kind: 'dialogue',
    speaker: '雅各',
    side: 'left',
    verseLabel: '创 33:15',
    verseRef: '创 33:15',
    dialogueGroup: 'g4_guards',
    text: '何必呢？只要在我主眼前蒙恩就是了。',
    src: '/audio/ch33/d_12.mp3',
  },
  // 8 条旁白解说
  n_01: {
    id: 'n_01',
    kind: 'narrator',
    speaker: '旁白',
    text: '昨夜雅各在雅博渡口与神摔跤、大腿瘸了。黎明刚亮，哥哥以扫正带着四百人迎面而来。',
    src: '/audio/ch33/n_01.mp3',
  },
  n_02: {
    id: 'n_02',
    kind: 'narrator',
    speaker: '旁白',
    text: '家眷依次上前下拜。二十年的夺福怨恨，在哥哥奔跑相拥的眼泪里解开了。',
    src: '/audio/ch33/n_02.mp3',
  },
  n_03: {
    id: 'n_03',
    kind: 'narrator',
    speaker: '旁白',
    text: '雅各把当年夺走的「祝福」二字亲手奉还，以扫终于收下这份心意。',
    src: '/audio/ch33/n_03.mp3',
  },
  n_04: {
    id: 'n_04',
    kind: 'narrator',
    speaker: '旁白',
    text: '于是，以扫当日起行，回往西珥去了。雅各带着家眷与乳畜，按着孩童的脚力徐徐往疏割前行。',
    src: '/audio/ch33/n_04.mp3',
  },
  n_05: {
    id: 'n_05',
    kind: 'narrator',
    speaker: '旁白',
    text: '小羊和幼童跟不上了，放慢脚步或停下来等一等，别硬催。',
    src: '/audio/ch33/n_05.mp3',
  },
  n_06: {
    id: 'n_06',
    kind: 'narrator',
    speaker: '旁白',
    text: '离开疏割，全队涉过约旦河，平平安安踏入迦南地的示剑城东。',
    src: '/audio/ch33/n_06.mp3',
  },
  n_07: {
    id: 'n_07',
    kind: 'narrator',
    speaker: '旁白',
    text: '一百块银子落地，雅各头一回在应许之地实实在在买下了一块立帐棚的产业。',
    src: '/audio/ch33/n_07.mp3',
  },
  n_08: {
    id: 'n_08',
    kind: 'narrator',
    speaker: '旁白',
    text: '坛名「伊利伊罗伊以色列」——那位在雅博渡口赐他新名的神，如今真是以色列的神。',
    src: '/audio/ch33/n_08.mp3',
  },
};

export const CH33_SCRIPTURE_CARDS: Record<Ch33ScriptureCardId, Ch33ScriptureCardMeta> = {
  gen_33_2: {
    id: 'gen_33_2',
    refLabel: '✦ 创世记 33:2',
    text: '叫两个使女和她们的孩子在前头，利亚和她的孩子在后头，拉结和约瑟在尽后头。',
  },
  gen_33_3: {
    id: 'gen_33_3',
    refLabel: '✦ 创世记 33:3',
    text: '他自己在他们前头过去，一连七次俯伏在地，才就近他哥哥。',
  },
  gen_33_4: {
    id: 'gen_33_4',
    refLabel: '✦ 创世记 33:4',
    text: '以扫跑来迎接他，将他抱住，又搂着他的颈项，与他亲嘴，两个人就哭了。',
  },
  gen_33_17: {
    id: 'gen_33_17',
    refLabel: '✦ 创世记 33:17',
    text: '雅各就往疏割去，在那里为自己盖造房屋，又为牲畜搭棚。',
  },
  gen_33_20: {
    id: 'gen_33_20',
    refLabel: '✦ 创世记 33:20',
    text: '在那里筑了一座坛，起名叫伊利伊罗伊以色列。',
  },
};

export interface Ch33VoicePlayerCallbacks {
  isSoundEnabled: () => boolean;
  onDuckingChange: (ducked: boolean) => void;
  onBeforePlay?: () => void;
  onNarratorSubtitle?: (text: string | null, clipId: Ch33VoiceClipId | null) => void;
  /** 当某条语音真正开始播放（或静音/无手势兜底进入其展示窗口）时触发，用于音画与左右剧场对话栏严格同步 */
  onClipStart?: (clipId: Ch33VoiceClipId) => void;
  /** 当一条角色对白自然播毕且后续无紧接对白时通知 UI 安排柔和淡出 */
  onDialogueEnd?: (clipId: Ch33VoiceClipId) => void;
  /** 停音时同步清理或让位对话舞台 */
  onStop?: (immediate: boolean) => void;
}

const FADE_OUT_MS = 120;
const SAME_MOMENT_PRIORITY_WINDOW_MS = 350;

function resolveFollowUpQueue(opts?: Ch33VoicePlayOptions): Ch33VoiceClipId[] {
  if (!opts) return [];
  if (opts.followUpClipIds && opts.followUpClipIds.length > 0) {
    return [...opts.followUpClipIds];
  }
  if (opts.followUpClipId) {
    return [opts.followUpClipId];
  }
  return [];
}

/**
 * 第 33 章单通道语音演出引擎：
 * - 同一时刻最多播放 1 条语音，优先级：角色对白（dialogue） > 旁白解说（narrator）
 * - 支持自然播毕后的多句原典问答衔接（如 d_03 -> d_04 -> d_05），任何新事件或停音立刻取消并 120ms 淡出切换
 * - 静音或受浏览器自动播放策略限制时，按自然阅读时长自动推进左右高亮衔接，绝不阻塞画布或按钮
 */
export class Ch33VoicePlayer {
  private cb: Ch33VoicePlayerCallbacks;
  private activeAudio: HTMLAudioElement | null = null;
  private activeClip: Ch33VoiceClipMeta | null = null;
  private pendingClipId: Ch33VoiceClipId | null = null;
  private silentActiveClipId: Ch33VoiceClipId | null = null;
  private activeStartMs = 0;
  private playSeq = 0;
  private pendingStartTimer: number | null = null;
  private subtitleReleaseTimer: number | null = null;
  private fadeTimers = new Set<number>();
  private fadingAudios = new Set<HTMLAudioElement>();
  private blockedAutoplayClip: {
    clipId: Ch33VoiceClipId;
    opts?: Ch33VoicePlayOptions;
  } | null = null;

  constructor(cb: Ch33VoicePlayerCallbacks) {
    this.cb = cb;
  }

  public isPlaying(): boolean {
    return Boolean(this.activeAudio && !this.activeAudio.paused && !this.activeAudio.ended);
  }

  public isClipActive(clipId: Ch33VoiceClipId): boolean {
    if (this.pendingClipId === clipId || this.silentActiveClipId === clipId) return true;
    return Boolean(
      this.activeClip?.id === clipId &&
        this.activeAudio &&
        !this.activeAudio.paused &&
        !this.activeAudio.ended
    );
  }

  public getActiveClipId(): Ch33VoiceClipId | null {
    return this.activeClip?.id ?? this.pendingClipId ?? this.silentActiveClipId ?? null;
  }

  private clearPendingStart(): void {
    if (this.pendingStartTimer !== null) {
      window.clearTimeout(this.pendingStartTimer);
      this.pendingStartTimer = null;
    }
    this.pendingClipId = null;
  }

  private clearSubtitleReleaseTimer(): void {
    if (this.subtitleReleaseTimer !== null) {
      window.clearTimeout(this.subtitleReleaseTimer);
      this.subtitleReleaseTimer = null;
    }
    this.silentActiveClipId = null;
  }

  private detachAudioListeners(audio: HTMLAudioElement): void {
    audio.onended = null;
    audio.onerror = null;
  }

  private fadeOutAudio(audio: HTMLAudioElement, durationMs = FADE_OUT_MS): void {
    this.detachAudioListeners(audio);
    if (audio.paused || audio.ended || durationMs <= 0) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore
      }
      return;
    }

    this.fadingAudios.add(audio);
    const startVol = Math.max(0, Math.min(1, audio.volume));
    const startAt = performance.now();
    const timer = window.setInterval(() => {
      const ratio = Math.min(1, (performance.now() - startAt) / durationMs);
      audio.volume = Math.max(0, startVol * (1 - ratio));
      if (ratio >= 1) {
        window.clearInterval(timer);
        this.fadeTimers.delete(timer);
        this.fadingAudios.delete(audio);
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      }
    }, 20);
    this.fadeTimers.add(timer);
  }

  private scheduleSilentReadingWindow(
    nextClip: Ch33VoiceClipMeta,
    token: number,
    followQueue: Ch33VoiceClipId[],
    canPlayFollowUp?: () => boolean
  ): void {
    this.silentActiveClipId = nextClip.id;
    const readMs =
      nextClip.kind === 'narrator'
        ? Math.max(3200, Math.min(7200, nextClip.text.length * 140))
        : Math.max(2600, Math.min(7800, nextClip.text.length * 145));

    this.subtitleReleaseTimer = window.setTimeout(() => {
      this.subtitleReleaseTimer = null;
      this.silentActiveClipId = null;
      if (token !== this.playSeq) return;
      if (followQueue.length > 0) {
        const allowed = canPlayFollowUp ? canPlayFollowUp() : true;
        if (allowed) {
          const [nextId, ...rest] = followQueue;
          this.play(nextId, {
            followUpClipIds: rest.length > 0 ? rest : undefined,
            canPlayFollowUp,
            allowInterruptDialogue: true,
          });
          return;
        }
      }
      if (nextClip.kind === 'narrator') {
        this.cb.onNarratorSubtitle?.(null, null);
      } else {
        this.cb.onDialogueEnd?.(nextClip.id);
      }
    }, readMs);
  }

  public play(clipId: Ch33VoiceClipId, opts?: Ch33VoicePlayOptions): void {
    const nextClip = CH33_VOICE_CLIPS[clipId];
    if (!nextClip) return;

    // 同帧或紧邻窗口内，严格保持「角色对白 > 旁白解说」优先级，防止低优先级旁白误切刚触发的角色对白
    if (
      this.activeClip &&
      this.activeClip.kind === 'dialogue' &&
      nextClip.kind === 'narrator' &&
      !opts?.allowInterruptDialogue &&
      this.isPlaying() &&
      performance.now() - this.activeStartMs < SAME_MOMENT_PRIORITY_WINDOW_MS
    ) {
      return;
    }

    const followQueue = resolveFollowUpQueue(opts);

    this.clearPendingStart();
    this.clearSubtitleReleaseTimer();
    this.blockedAutoplayClip = null;
    const token = ++this.playSeq;

    // 旁白解说同步更新底部字幕条；对白起播时归还底部给场景操作提示
    if (nextClip.kind === 'narrator') {
      this.cb.onNarratorSubtitle?.(nextClip.text, nextClip.id);
    } else {
      this.cb.onNarratorSubtitle?.(null, null);
    }

    const hadActive = Boolean(this.activeAudio && !this.activeAudio.paused && !this.activeAudio.ended);
    if (this.activeAudio) {
      const prev = this.activeAudio;
      this.activeAudio = null;
      this.activeClip = null;
      this.fadeOutAudio(prev, hadActive ? FADE_OUT_MS : 0);
    }

    // 静音开关关闭时：不播语音、立即释放 Ducking，但在自然阅读窗口后自动推进左右对话高亮或字幕归还
    if (!this.cb.isSoundEnabled()) {
      this.cb.onDuckingChange(false);
      this.cb.onClipStart?.(nextClip.id);
      this.scheduleSilentReadingWindow(nextClip, token, followQueue, opts?.canPlayFollowUp);
      return;
    }

    const startNow = () => {
      this.pendingClipId = null;
      if (token !== this.playSeq) return;
      if (!this.cb.isSoundEnabled()) {
        this.cb.onDuckingChange(false);
        this.cb.onClipStart?.(nextClip.id);
        this.scheduleSilentReadingWindow(nextClip, token, followQueue, opts?.canPlayFollowUp);
        return;
      }

      this.cb.onBeforePlay?.();

      const audio = new Audio(nextClip.src);
      audio.preload = 'auto';
      audio.volume = 1;
      this.activeAudio = audio;
      this.activeClip = nextClip;
      this.activeStartMs = performance.now();

      const finish = (naturalEnd: boolean) => {
        if (token !== this.playSeq || this.activeAudio !== audio) return;
        this.detachAudioListeners(audio);
        this.activeAudio = null;
        this.activeClip = null;

        if (naturalEnd && followQueue.length > 0) {
          const allowed = opts?.canPlayFollowUp ? opts.canPlayFollowUp() : true;
          if (allowed) {
            const [nextId, ...rest] = followQueue;
            this.play(nextId, {
              followUpClipIds: rest.length > 0 ? rest : undefined,
              canPlayFollowUp: opts?.canPlayFollowUp,
              allowInterruptDialogue: true,
            });
            return;
          }
        }

        this.cb.onDuckingChange(false);
        if (nextClip.kind === 'narrator') {
          this.subtitleReleaseTimer = window.setTimeout(() => {
            this.subtitleReleaseTimer = null;
            if (token !== this.playSeq) return;
            this.cb.onNarratorSubtitle?.(null, null);
          }, 900);
        } else {
          this.cb.onDialogueEnd?.(nextClip.id);
        }
      };

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      this.cb.onDuckingChange(true);
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (token !== this.playSeq || this.activeAudio !== audio) return;
          this.cb.onClipStart?.(nextClip.id);
        }).catch(() => {
          if (token !== this.playSeq || this.activeAudio !== audio) return;
          this.detachAudioListeners(audio);
          this.activeAudio = null;
          this.activeClip = null;
          this.cb.onDuckingChange(false);
          // 首次进入页面或无手势环境被浏览器拦截：
          // 旁白记下待补播；角色对白同步点亮剧场对话栏并按自然阅读窗口顺次推进，绝不漏句卡死
          if (nextClip.kind === 'narrator') {
            this.blockedAutoplayClip = { clipId, opts };
          } else {
            this.cb.onClipStart?.(nextClip.id);
            this.scheduleSilentReadingWindow(nextClip, token, followQueue, opts?.canPlayFollowUp);
          }
        });
      } else {
        this.cb.onClipStart?.(nextClip.id);
      }
    };

    if (hadActive) {
      this.pendingClipId = clipId;
      this.pendingStartTimer = window.setTimeout(() => {
        this.pendingStartTimer = null;
        startNow();
      }, FADE_OUT_MS);
    } else {
      startNow();
    }
  }

  /** 若页面首屏语音因浏览器自动播放策略被拦截，在玩家首次轻触且无新语音接管时自动补播 */
  public tryResumeBlockedAutoplay(): void {
    if (!this.blockedAutoplayClip || !this.cb.isSoundEnabled()) return;
    const pending = this.blockedAutoplayClip;
    this.blockedAutoplayClip = null;
    if (!this.activeAudio) {
      this.play(pending.clipId, pending.opts);
    }
  }

  public stop(immediate = false): void {
    this.playSeq++;
    this.clearPendingStart();
    this.clearSubtitleReleaseTimer();
    this.blockedAutoplayClip = null;

    if (this.activeAudio) {
      const prev = this.activeAudio;
      this.activeAudio = null;
      this.activeClip = null;
      this.fadeOutAudio(prev, immediate ? 0 : FADE_OUT_MS);
    }

    if (immediate) {
      this.fadeTimers.forEach((t) => window.clearInterval(t));
      this.fadeTimers.clear();
      this.fadingAudios.forEach((a) => {
        try {
          a.pause();
          a.currentTime = 0;
        } catch {
          // ignore
        }
      });
      this.fadingAudios.clear();
    }

    this.cb.onDuckingChange(false);
    this.cb.onNarratorSubtitle?.(null, null);
    this.cb.onStop?.(immediate);
  }
}
