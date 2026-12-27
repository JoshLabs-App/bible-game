/**
 * 游戏声音总管（章节小游戏共用）。
 *
 * 规则：
 *  - 第一次触摸 / 点击 / 按键后才创建并恢复 AudioContext（iOS Safari、安卓 Chrome 的自动播放限制）。
 *  - 页面切到后台就挂起、回来恢复；iOS 来电等「interrupted」状态在下一次触摸时恢复。
 *  - 总开关关闭 = 不创建任何节点；开着但没声音要播时，空闲几秒后挂起上下文，不持续运行振荡器。
 *  - 四个通道（音效、环境声、音乐、朗读）各有音量；朗读开始时自动压低音乐与环境声。
 *  - 同时发声最多 8 个；总线末端有压缩器加软限幅（峰值不超过 -1 dBFS）。
 *  - 状态存 localStorage `bibgame_audio_v1`。
 *  - ?qa=1 时记录发声日志，经 window.__game.getAudioLog() 读取。
 *
 * 红线：没有「神的声音」「天使的声音」；神的话只以文字出现；灾难只用风、水、火的低沉声。
 */
import { AMBIENCE_NAMES, type AmbienceName, type ChannelName, type CueHandle, type CueName, type CueParams, type GroundKind, CHANNELS } from './cueTypes';
import { AmbienceMixer } from './ambience';
import {
  channelGain, defaultState, loadState, saveState, sanitizeState,
  type AudioState, type DuckMode, type KeyValueStorage,
} from './audioState';
import { CUE_LIBRARY, cueMeta, playCue } from './cueLibrary';
import { createMasterChain } from './masterChain';
import { MusicPlayer, type MusicMood, type MusicTrack } from './music';
import { bindReadingAudioMessages, type MessageHost, type NarrationControl } from './narrationBridge';
import { AudioLog, attachAudioQaHook, type AudioLogEntry, type GameQaHost } from './qaLog';
import { clamp01, mulberry32 } from './rng';
import { StrideAccumulator } from './stride';
import { RateGate, VoicePool } from './voicePool';

type Listener = (e?: unknown) => void;

/** 浏览器宿主（window），测试里可换成假的。 */
export interface GameAudioHost extends GameQaHost {
  addEventListener(type: string, fn: Listener, opts?: unknown): void;
  removeEventListener(type: string, fn: Listener, opts?: unknown): void;
  document?: {
    hidden: boolean;
    addEventListener(type: string, fn: Listener): void;
    removeEventListener(type: string, fn: Listener): void;
  };
  localStorage?: KeyValueStorage;
  location?: { search?: string };
  navigator?: { audioSession?: { type: string }; userActivation?: { isActive: boolean } };
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  AudioContext?: new (o?: AudioContextOptions) => AudioContext;
  webkitAudioContext?: new (o?: AudioContextOptions) => AudioContext;
}

export interface GameAudioOptions {
  host?: GameAudioHost;
  /** 状态存取；缺省用 host.localStorage。传 null 表示不存。 */
  storage?: KeyValueStorage | null;
  /** 换上下文工厂（测试用 mock）；缺省按浏览器创建。 */
  ctxFactory?: () => AudioContext;
  /** 记录发声日志；缺省看地址里有没有 qa=1。 */
  qa?: boolean;
  maxVoices?: number;
  /** 毫秒时钟，日志用。 */
  now?: () => number;
  /** 固定随机种子（测试用）。 */
  seed?: number;
  /** iOS：true 时让 Web Audio 无视静音拨片（默认 false：遵守拨片，静音拨片开着就没有声音）。 */
  iosIgnoreSilentSwitch?: boolean;
  /** 空闲多少毫秒后挂起上下文。 */
  idleSuspendMs?: number;
}

export interface HeldCue {
  /** 改参数（如 strength）。 */
  update(p: CueParams): void;
  /** 放开：fade 秒淡出并停掉振荡器。 */
  release(fade?: number): void;
  readonly active: boolean;
}

export interface Walker {
  /** 前进 distance（与 strideLength 同单位），speed01 为速度 0–1。 */
  advance(distance: number, speed01: number): void;
  setGround(g: GroundKind): void;
  reset(): void;
}

const GESTURE_EVENTS = ['touchend', 'pointerup', 'click', 'keydown'] as const;
const HOLD_WATCHDOG_MS = 90_000;

/** 默认上下文工厂：只在 unlockFromGesture 里被调用（audit-audio.mjs 检查这一点）。 */
function defaultContextFactory(host: GameAudioHost): AudioContext {
  const AC = host.AudioContext ?? host.webkitAudioContext;
  if (!AC) throw new Error('no-webaudio');
  return new AC({ latencyHint: 'interactive' });
}

export class GameAudio {
  private host: GameAudioHost;
  private storage: KeyValueStorage | null;
  private state: AudioState;
  private opts: GameAudioOptions;
  private log = new AudioLog();
  private qa: boolean;
  private now: () => number;
  private rng: () => number;

  private ctx: AudioContext | null = null;
  private unsupported = false;
  private chGain: Partial<Record<ChannelName, GainNode>> = {};
  private mixer: AmbienceMixer | null = null;
  private musicPlayer: MusicPlayer | null = null;
  private pool: VoicePool;
  private gate = new RateGate();
  private live = new Map<number, CueHandle>();
  private duck: DuckMode = 'none';
  private narrationActive = false;
  private readingPlaying = false;
  private attachedEls = 0;
  private idleTimer: number | null = null;
  private attached = false;
  private wantedAmb = new Map<AmbienceName, { level: number; fade: number }>();
  private wantedMusic: { kind: 'pad'; mood: MusicMood; fade: number } | { kind: 'track'; id: MusicTrack; fade: number } | null = null;
  private musicKey: string | null = null;
  private unbind: (() => void)[] = [];

  readonly ambience: {
    set(name: AmbienceName, level: number, fadeSec?: number): void;
    stopAll(fadeSec?: number): void;
    levels(): Partial<Record<AmbienceName, number>>;
  };
  readonly music: {
    startPad(mood?: MusicMood, fadeSec?: number): void;
    playTrack(id: MusicTrack, fadeSec?: number): void;
    stop(fadeSec?: number): void;
  };
  readonly narration: NarrationControl;

  constructor(opts: GameAudioOptions = {}) {
    this.opts = opts;
    this.host = opts.host ?? (globalThis as unknown as GameAudioHost);
    this.storage = opts.storage === undefined ? (this.host.localStorage ?? null) : opts.storage;
    this.state = loadState(this.storage);
    this.qa = opts.qa ?? /[?&]qa=1\b/.test(this.host.location?.search ?? '');
    this.now = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.rng = opts.seed !== undefined ? mulberry32(opts.seed) : Math.random;
    this.pool = new VoicePool(opts.maxVoices ?? 8);
    if (this.qa) attachAudioQaHook(this.host, this);

    this.ambience = {
      set: (name, level, fade = 2) => this.setAmbience(name, level, fade),
      stopAll: (fade = 1) => {
        for (const n of AMBIENCE_NAMES) if (this.wantedAmb.has(n)) this.setAmbience(n, 0, fade);
      },
      levels: () => Object.fromEntries([...this.wantedAmb].map(([k, v]) => [k, v.level])),
    };
    this.music = {
      startPad: (mood = 'quiet', fade = 4) => this.setMusic({ kind: 'pad', mood, fade }),
      playTrack: (id, fade = 3) => this.setMusic({ kind: 'track', id, fade }),
      stop: (fade = 2) => this.setMusic(null, fade),
    };
    this.narration = {
      setActive: (active) => {
        this.narrationActive = active;
        this.logEvent('narration:active', { active }, this.state.enabled && this.ready());
        this.updateDuck();
      },
      setEnabled: (on) => {
        this.state = { ...this.state, narrationOn: on };
        this.persist();
        this.applyGains();
      },
      attachElement: (el) => {
        if (!this.ctx || !this.state.enabled) return () => {};
        const ctx = this.ctx;
        const src = ctx.createMediaElementSource(el);
        src.connect(this.chGain.narration ?? ctx.destination);
        this.attachedEls += 1;
        return () => {
          try {
            src.disconnect();
          } catch {
            // ignore
          }
          this.attachedEls = Math.max(0, this.attachedEls - 1);
        };
      },
      bindReadingMessages: (h: MessageHost) =>
        bindReadingAudioMessages(h, (playing) => {
          this.readingPlaying = playing;
          this.logEvent('narration:reading-audio', { playing }, this.state.enabled && this.ready());
          this.updateDuck();
        }),
    };
  }

  // ───────────── 生命周期 ─────────────

  /** 开始监听手势与页面可见性。重复调用无副作用。此时不创建任何音频节点。 */
  attach(): void {
    if (this.attached) return;
    this.attached = true;
    const onGesture: Listener = () => this.unlockFromGesture();
    for (const ev of GESTURE_EVENTS) {
      this.host.addEventListener(ev, onGesture, { capture: true, passive: true });
      this.host.addEventListener(ev, onGesture, { passive: true });
      this.unbind.push(() => {
        this.host.removeEventListener(ev, onGesture, { capture: true });
        this.host.removeEventListener(ev, onGesture);
      });
    }
    const onVis: Listener = () => (this.host.document?.hidden ? this.pauseForBackground() : this.resumeFromBackground());
    this.host.document?.addEventListener('visibilitychange', onVis);
    this.unbind.push(() => this.host.document?.removeEventListener('visibilitychange', onVis));
    const onHide: Listener = () => this.pauseForBackground();
    const onShow: Listener = () => {
      if (!this.host.document?.hidden) this.resumeFromBackground();
    };
    this.host.addEventListener('pagehide', onHide);
    this.host.addEventListener('pageshow', onShow);
    this.unbind.push(() => {
      this.host.removeEventListener('pagehide', onHide);
      this.host.removeEventListener('pageshow', onShow);
    });
  }

  dispose(): void {
    for (const u of this.unbind) u();
    this.unbind = [];
    this.attached = false;
    this.stopEverything();
    const c = this.ctx;
    this.ctx = null;
    this.mixer = null;
    this.musicPlayer = null;
    this.chGain = {};
    if (c) void c.close().catch(() => {});
  }

  /** 是否已被手势解锁并有了上下文（静音时永远为 false）。 */
  isUnlocked(): boolean {
    return this.ctx !== null;
  }

  private ready(): boolean {
    return this.ctx !== null && !this.hidden();
  }

  private hidden(): boolean {
    return !!this.host.document?.hidden;
  }

  /** 唯一创建 AudioContext 的地方：必须由用户手势事件触发。 */
  private unlockFromGesture(): void {
    if (!this.state.enabled || this.unsupported || this.hidden()) return;
    if (!this.ctx) {
      try {
        this.ctx = this.opts.ctxFactory ? this.opts.ctxFactory() : defaultContextFactory(this.host);
      } catch {
        this.unsupported = true;
        return;
      }
      this.buildGraph(this.ctx);
      const sess = this.host.navigator?.audioSession;
      if (sess) {
        try {
          // 'ambient'：遵守 iOS 静音拨片、不打断别的 App；'playback'：无视拨片
          sess.type = this.opts.iosIgnoreSilentSwitch ? 'playback' : 'ambient';
        } catch {
          // 旧系统没有
        }
      }
      // iOS 解锁：在手势里放一个 1 采样的静音缓冲
      try {
        const b = this.ctx.createBuffer(1, 1, 22050);
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.connect(this.ctx.destination);
        s.start(0);
      } catch {
        // ignore
      }
    }
    const ctx = this.ctx;
    if (ctx.state !== 'running') {
      void ctx.resume().then(() => this.onRunning()).catch(() => {});
    } else {
      this.onRunning();
    }
  }

  private onRunning(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.state.enabled || this.hidden()) return;
    this.applyGains(true);
    this.syncAmbience();
    this.syncMusic();
    this.armIdle();
  }

  private buildGraph(ctx: AudioContext): void {
    const chainIn = createMasterChain(ctx);
    for (const ch of CHANNELS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(chainIn);
      this.chGain[ch] = g;
    }
    const timers = this.timers();
    this.mixer = new AmbienceMixer(ctx, this.chGain.ambience!, this.rng, timers);
    this.musicPlayer = new MusicPlayer(ctx, this.chGain.music!, timers);
    ctx.onstatechange = () => {
      if (ctx.state === 'running') this.onRunning();
    };
  }

  private timers() {
    return {
      set: (fn: () => void, ms: number) => this.host.setTimeout(fn, ms),
      clear: (id: number) => this.host.clearTimeout(id),
    };
  }

  // ───────────── 状态 ─────────────

  getState(): AudioState {
    return sanitizeState(this.state);
  }

  private persist(): void {
    saveState(this.storage, this.state);
  }

  setEnabled(on: boolean): void {
    if (this.state.enabled === on) return;
    this.state = { ...this.state, enabled: on };
    this.persist();
    if (!on) {
      this.stopEverything();
      if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
    } else {
      // 只在这次调用本身来自手势时才创建上下文；否则等下一次触摸（手势监听兜底）
      const ua = this.host.navigator?.userActivation;
      if (!ua || ua.isActive) this.unlockFromGesture();
      this.onRunning();
    }
  }

  setMasterVolume(v: number): void {
    this.state = { ...this.state, master: clamp01(v) };
    this.persist();
    this.applyGains();
  }

  setChannelVolume(ch: ChannelName, v: number): void {
    this.state = { ...this.state, volumes: { ...this.state.volumes, [ch]: clamp01(v) } };
    this.persist();
    this.applyGains();
  }

  resetState(): void {
    this.state = defaultState();
    this.persist();
    this.applyGains();
  }

  private currentDuck(): DuckMode {
    if (this.readingPlaying) return 'reading';
    if (this.narrationActive) return 'narration';
    return 'none';
  }

  private updateDuck(): void {
    this.duck = this.currentDuck();
    this.applyGains();
  }

  private applyGains(immediate = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const ch of CHANNELS) {
      const g = this.chGain[ch];
      if (!g) continue;
      const v = channelGain(this.state, ch, this.duck);
      if (immediate) g.gain.setValueAtTime(v, now);
      else g.gain.setTargetAtTime(v, now, 0.18);
    }
  }

  // ───────────── 发声 ─────────────

  /** 当前能否真的送声：开着、解锁了、在前台。 */
  private canSound(): boolean {
    return this.state.enabled && this.ctx !== null && !this.hidden() && !this.unsupported;
  }

  /**
   * 播一个一次性提示音。返回是否真的送进了音频图。
   * 静音时什么都不做（不记日志、不建节点）。
   */
  cue(name: CueName, params: CueParams = {}): boolean {
    return this.start(name, params, false) !== null;
  }

  /** 播持续型提示音（drag_tension）：用返回的句柄 update / release。 */
  hold(name: CueName, params: CueParams = {}): HeldCue | null {
    if (!CUE_LIBRARY[name]?.sustained) {
      this.cue(name, params);
      return null;
    }
    const r = this.start(name, params, true);
    if (!r) return null;
    const { id, handle } = r;
    let active = true;
    const release = (fade = 0.15) => {
      if (!active) return;
      active = false;
      this.host.clearTimeout(wd);
      handle.stop(fade);
      this.live.delete(id);
      this.pool.release(id);
      this.armIdle();
    };
    const wd = this.host.setTimeout(() => release(0.3), HOLD_WATCHDOG_MS);
    return {
      update: (p) => active && handle.update?.(p),
      release,
      get active() {
        return active;
      },
    };
  }

  private start(name: CueName, params: CueParams, sustained: boolean): { id: number; handle: CueHandle } | null {
    if (!this.state.enabled || !CUE_LIBRARY[name]) return null;
    const meta = cueMeta(name);
    if (!this.canSound()) {
      this.log.add(this.now(), name, params, false, 'locked');
      return null;
    }
    const ctx = this.ctx!;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    if (!this.gate.allow(name, t, meta.minGap)) {
      this.log.add(this.now(), name, params, false, 'rate');
      return null;
    }
    const got = this.pool.acquire(t, name, meta.priority, Infinity);
    if (!got.ok) {
      this.log.add(this.now(), name, params, false, 'full');
      return null;
    }
    if (got.stolen) {
      const h = this.live.get(got.stolen.id);
      h?.stop(0.04);
      this.live.delete(got.stolen.id);
    }
    const out = this.chGain[meta.channel]!;
    const handle = playCue(name, ctx, out, t + 0.004, params, this.rng);
    this.live.set(got.id, handle);
    if (!sustained) this.pool.setEnd(got.id, t + handle.duration + 0.05);
    this.log.add(this.now(), name, params, true);
    this.armIdle();
    return { id: got.id, handle };
  }

  /** 走路：距离驱动脚步。每个角色一个 Walker。 */
  footsteps(opts: { ground?: GroundKind; strideLength: number }): Walker {
    const acc = new StrideAccumulator(opts.strideLength);
    let ground: GroundKind = opts.ground ?? 'dirt';
    return {
      advance: (distance, speed01) => {
        for (const s of acc.advance(distance, speed01)) this.cue('step', { ground, foot: s.foot, strength: s.strength });
      },
      setGround: (g) => {
        ground = g;
      },
      reset: () => acc.reset(),
    };
  }

  // ───────────── 环境声与音乐 ─────────────

  private setAmbience(name: AmbienceName, level: number, fade: number): void {
    const lv = clamp01(level);
    if (!this.state.enabled) {
      // 静音：只记住章数据想要的，不建任何节点、不记日志
      if (lv > 0) this.wantedAmb.set(name, { level: lv, fade });
      else this.wantedAmb.delete(name);
      return;
    }
    if (lv > 0) this.wantedAmb.set(name, { level: lv, fade });
    else this.wantedAmb.delete(name);
    const audible = this.canSound() && !!this.mixer;
    this.log.add(this.now(), `ambience:${name}`, { level: lv, fade }, audible, audible ? undefined : 'locked');
    if (audible) {
      this.mixer!.set(name, lv, fade);
      this.armIdle();
    }
  }

  private syncAmbience(): void {
    if (!this.canSound() || !this.mixer) return;
    for (const [name, w] of this.wantedAmb) this.mixer.set(name, w.level, Math.max(w.fade, 1.2));
  }

  private setMusic(m: typeof this.wantedMusic, stopFade = 2): void {
    this.wantedMusic = m;
    if (!this.state.enabled) return;
    const label = m ? (m.kind === 'pad' ? `music:pad:${m.mood}` : `music:track:${m.id}`) : 'music:stop';
    const audible = this.canSound() && !!this.musicPlayer;
    this.log.add(this.now(), label, m ? { fade: m.fade } : { fade: stopFade }, audible, audible ? undefined : 'locked');
    if (!audible) return;
    if (!m) {
      this.musicKey = null;
      this.musicPlayer!.stop(stopFade);
    } else this.syncMusic();
    this.armIdle();
  }

  private syncMusic(): void {
    if (!this.canSound() || !this.musicPlayer) return;
    const m = this.wantedMusic;
    if (!m) return;
    const key = m.kind === 'pad' ? `pad:${m.mood}` : `track:${m.id}`;
    if (this.musicKey === key && this.musicPlayer.active) return; // 已经在放，不重启
    this.musicKey = key;
    if (m.kind === 'pad') this.musicPlayer.startPad(m.mood, m.fade);
    else this.musicPlayer.playTrack(m.id, m.fade);
  }

  // ───────────── 后台、静音、空闲 ─────────────

  private stopEverything(): void {
    for (const h of this.live.values()) h.stop(0.05);
    this.live.clear();
    this.pool.clear();
    this.gate.reset();
    this.mixer?.pause();
    this.musicPlayer?.stop(0.1);
    this.musicKey = null;
    if (this.idleTimer !== null) this.host.clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private pauseForBackground(): void {
    if (!this.ctx) return;
    this.stopEverything();
    if (this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
  }

  private resumeFromBackground(): void {
    if (!this.ctx || !this.state.enabled) return;
    // 回前台：iOS 往往还需要下一次触摸才能真正恢复；这里先尝试，失败则等手势监听兜底
    void this.ctx.resume().then(() => this.onRunning()).catch(() => {});
  }

  /** 没有任何声音要播时挂起上下文（手机省电）。 */
  private armIdle(): void {
    if (this.idleTimer !== null) this.host.clearTimeout(this.idleTimer);
    const ms = this.opts.idleSuspendMs ?? 4000;
    this.idleTimer = this.host.setTimeout(() => {
      this.idleTimer = null;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const busy =
        this.pool.active(ctx.currentTime) > 0 || !!this.mixer?.active || this.wantedMusic !== null || this.attachedEls > 0 || this.narrationActive;
      if (busy) {
        this.armIdle();
        return;
      }
      void ctx.suspend().catch(() => {});
    }, ms);
  }

  // ───────────── QA ─────────────

  private logEvent(name: string, params: Record<string, unknown>, audible: boolean): void {
    if (!this.state.enabled) return;
    this.log.add(this.now(), name, params, audible, audible ? undefined : 'locked');
  }

  /** QA 发声日志（?qa=1 才有内容）；静音时的不记。 */
  getAudioLog(): AudioLogEntry[] {
    return this.qa ? this.log.get() : [];
  }

  clearAudioLog(): void {
    this.log.clear();
  }

  /** 活动提示音名单与名额（QA）。 */
  debug(): { voices: number; ctxState: string; duck: DuckMode; ambience: AmbienceName[] } {
    return {
      voices: this.ctx ? this.pool.active(this.ctx.currentTime) : 0,
      ctxState: this.ctx?.state ?? 'none',
      duck: this.duck,
      ambience: this.mixer?.names ?? [],
    };
  }
}

