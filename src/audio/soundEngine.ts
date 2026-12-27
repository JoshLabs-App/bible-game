export type BgmThemeId = 'sinai' | 'eden' | 'covenant';

const BGM_TRACK_URLS: Record<BgmThemeId, string> = {
  sinai: '/audio/bgm/bgm_sinai.mp3',
  eden: '/audio/bgm/bgm_eden.mp3',
  covenant: '/audio/bgm/bgm_covenant.mp3',
};

/**
 * 专业电影级古近东配乐与 RTS 交互音效引擎：
 * 优先流式播放三大纪元录音室配乐（西奈圣火 / 伊甸晨光 / 列祖圣约），支持人声朗读自动闪避（Ducking）与跨纪元平滑淡入淡出；
 * 同时保留低延迟 Web Audio API 交互音效（选中、行军、修筑、角号、经文点亮钟磬）。
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private ducked = false;
  private cinemaPlaying = false;
  private unlockedByUser = false;

  private currentTheme: BgmThemeId = 'sinai';
  private tracks: Partial<Record<BgmThemeId, HTMLAudioElement>> = {};
  private trackFailed: Partial<Record<BgmThemeId, boolean>> = {};
  private fadeTimer: number | null = null;

  private musicTimer: number | null = null;
  private stepIdx = 0;

  private readonly scaleNotes = [
    146.83, 164.81, 185.0, 196.0, 220.0, 246.94, 293.66, 329.63, 369.99, 392.0, 440.0,
  ];
  private readonly melodyPattern = [0, 4, 6, 5, 4, 2, 3, 4, 0, 3, 7, 6, 4, 3, 1, 0];

  constructor() {
    this.startVolumeSmoothingLoop();
  }

  private getTargetBgmVolume(): number {
    if (!this.enabled || this.cinemaPlaying) return 0;
    return this.ducked ? 0.068 : 0.28;
  }

  private ensureTrack(theme: BgmThemeId): HTMLAudioElement {
    let audio = this.tracks[theme];
    if (!audio) {
      audio = new Audio(BGM_TRACK_URLS[theme]);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      audio.addEventListener('error', () => {
        this.trackFailed[theme] = true;
      });
      audio.addEventListener('canplay', () => {
        this.trackFailed[theme] = false;
      });
      this.tracks[theme] = audio;
    }
    return audio;
  }

  private startVolumeSmoothingLoop(): void {
    if (this.fadeTimer !== null) return;
    this.fadeTimer = window.setInterval(() => {
      const targetVol = this.getTargetBgmVolume();
      (Object.keys(BGM_TRACK_URLS) as BgmThemeId[]).forEach((theme) => {
        const audio = this.tracks[theme];
        if (!audio) return;
        const desired = theme === this.currentTheme ? targetVol : 0;
        const diff = desired - audio.volume;
        if (Math.abs(diff) < 0.008) {
          audio.volume = Math.max(0, Math.min(1, desired));
          if (desired === 0 && !audio.paused) {
            audio.pause();
          }
        } else {
          audio.volume = Math.max(0, Math.min(1, audio.volume + diff * 0.18));
        }
      });
    }, 90);
  }

  private tryPlayActiveStudioTrack(): void {
    if (!this.enabled || this.cinemaPlaying || !this.unlockedByUser) return;
    if (this.trackFailed[this.currentTheme]) return;
    const audio = this.ensureTrack(this.currentTheme);
    if (audio.paused) {
      audio.play().catch(() => {
        // 等待下一次用户手势解锁
      });
    }
  }

  private isStudioTrackAudible(): boolean {
    const active = this.tracks[this.currentTheme];
    return Boolean(active && !active.paused && !this.trackFailed[this.currentTheme] && active.readyState >= 2);
  }

  public setEraTheme(theme: BgmThemeId): void {
    if (this.currentTheme === theme && this.tracks[theme]) {
      this.tryPlayActiveStudioTrack();
      return;
    }
    this.currentTheme = theme;
    this.ensureTrack(theme);
    this.tryPlayActiveStudioTrack();
  }

  public setDucking(val: boolean): void {
    this.ducked = val;
  }

  public setCinemaPlaying(val: boolean): void {
    this.cinemaPlaying = val;
    if (!val) {
      this.tryPlayActiveStudioTrack();
    }
  }

  public unlock(): void {
    this.unlockedByUser = true;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.enabled) {
      this.tryPlayActiveStudioTrack();
      if (this.musicTimer === null) {
        this.startFallbackKinnor();
      }
    }
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
    if (!val) {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      Object.values(this.tracks).forEach((a) => {
        if (a && !a.paused) {
          a.volume = 0;
          a.pause();
        }
      });
    } else {
      this.unlock();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /** 仅在录音室配乐尚未缓冲完成或离线时充当轻柔兜底，一旦录音室配乐响起自动静默让位 */
  private startFallbackKinnor(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || this.cinemaPlaying || !this.ctx || this.ctx.state !== 'running') return;
      if (this.isStudioTrackAudible()) return;
      const idx = this.melodyPattern[this.stepIdx % this.melodyPattern.length];
      const freq = this.scaleNotes[idx];
      const baseGain = this.ducked ? 0.014 : 0.038;
      this.playPluck(freq, baseGain, 2.1);
      if (this.stepIdx % 4 === 0) {
        this.playPluck(freq * 0.5, baseGain * 0.75, 3.0);
      }
      this.stepIdx++;
    }, 1450);
  }

  private playPluck(freq: number, gainPeak: number, duration: number): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  public playSelect(isHero = false): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    if (isHero) {
      this.playPluck(293.66, 0.09, 0.55);
      setTimeout(() => this.playPluck(440.0, 0.09, 0.7), 70);
    } else {
      this.playPluck(329.63, 0.07, 0.32);
    }
  }

  public playCommand(): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(392, now);
    osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.11);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWorkHit(kind: 'wood' | 'stone' | 'build'): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'stone' ? 'triangle' : 'sine';
    const baseFreq = kind === 'stone' ? 580 : kind === 'build' ? 240 : 145;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.08);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playShofar(): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(293.66, now + 0.25);
    osc.frequency.setValueAtTime(293.66, now + 0.65);
    osc.frequency.linearRampToValueAtTime(440, now + 0.95);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.Q.setValueAtTime(2.5, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  public playScriptureChime(): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playPluck(f, 0.08, 1.8), idx * 95);
    });
  }

  /**
   * 第 33 章高光经文浮现卡专用轻磬音：高音区清亮短衰减、极轻音量，绝不与人声语音主频段撞车。
   */
  public playScriptureCardChime(): void {
    this.unlock();
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const volScale = this.ducked ? 0.62 : 1.0;
    const ring = (delayMs: number, freq: number, peak: number, dur: number) => {
      window.setTimeout(() => {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const hp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);
        osc2.frequency.setValueAtTime(freq * 2.0, now);
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(520, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak * volScale, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc1.connect(hp);
        osc2.connect(hp);
        hp.connect(g);
        g.connect(this.ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + dur + 0.04);
        osc2.stop(now + dur + 0.04);
      }, delayMs);
    };
    ring(0, 587.33, 0.032, 0.85);
    ring(90, 880.0, 0.024, 1.05);
  }

  /**
   * 创 33:3 七次俯伏渐进竖琴拨弦：第 1–6 步音高沉稳递升，第 7 步汇成温暖和解大调和弦。
   */
  public playBowStep(step: number): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    const clamped = Math.max(1, Math.min(7, Math.round(step)));
    const ascending = [220.0, 246.94, 293.66, 329.63, 369.99, 440.0];
    if (clamped < 7) {
      const f = ascending[clamped - 1];
      this.playPluck(f, 0.085, 1.15);
      setTimeout(() => this.playPluck(f * 0.5, 0.045, 1.35), 45);
      return;
    }
    // 第七拜：和解完满和弦（D - F# - A - D5）
    const chord = [293.66, 369.99, 440.0, 587.33];
    chord.forEach((freq, idx) => {
      setTimeout(() => this.playPluck(freq, 0.09, 2.3), idx * 80);
    });
  }

  /**
   * 创 33:19 一百块银子（qesitah）秤量古银清脆敲击声。
   */
  public playSilverChime(): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    const triggerPing = (delayMs: number, baseFreq: number, peak: number) => {
      setTimeout(() => {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(baseFreq, now);
        osc2.frequency.setValueAtTime(baseFreq * 1.5, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        osc1.connect(g);
        osc2.connect(g);
        g.connect(this.ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.55);
        osc2.stop(now + 0.55);
      }, delayMs);
    };
    triggerPing(0, 1480, 0.048);
    triggerPing(78, 1760, 0.036);
  }

  /**
   * 非阻塞温和警示低双音（排阵不合经文、直冲红区、牲畜急赶过劳、坛名选错时的回退提示）。
   */
  public playWarningTone(): void {
    this.unlock();
    if (!this.ctx || !this.enabled) return;
    const playLowNote = (delayMs: number, freq: number) => {
      setTimeout(() => {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.24);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(620, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.065, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
      }, delayMs);
    };
    playLowNote(0, 220);
    playLowNote(140, 185);
  }

  /**
   * 旷野牧群自然环境声合成（羊咩、牛哞、骆驼低吟、毛驴轻鸣与铜牧铃）：
   * 朗读人声进行时自动压低（ducked），平时每隔数秒轻柔响起，营造鲜活近东游牧生态！
   */
  public playLivestockAmbient(
    species: 'sheep' | 'cattle' | 'camel' | 'donkey' | 'bell'
  ): void {
    if (!this.ctx || !this.enabled || this.cinemaPlaying || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const volScale = this.ducked ? 0.32 : 0.85;

    if (species === 'bell') {
      // 清脆古牧羊铜铃（双泛音轻碰）
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(1180 + Math.random() * 90, now);
      osc2.frequency.setValueAtTime(1790 + Math.random() * 110, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022 * volScale, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc1.connect(g);
      osc2.connect(g);
      g.connect(this.ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.45);
      osc2.stop(now + 0.45);
      return;
    }

    if (species === 'sheep') {
      // 绵羊轻柔「咩~」声（带 ~11Hz 颤音调制与鼻音共振峰）
      const osc = this.ctx.createOscillator();
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      const f0 = 285 + Math.random() * 55;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0 * 0.94, now);
      osc.frequency.linearRampToValueAtTime(f0 * 1.05, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.86, now + 0.58);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(11.5, now);
      vibGain.gain.setValueAtTime(14, now);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1050, now);
      bp.Q.setValueAtTime(2.6, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.032 * volScale, now + 0.06);
      g.gain.setValueAtTime(0.028 * volScale, now + 0.34);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      vib.start(now);
      osc.stop(now + 0.65);
      vib.stop(now + 0.65);
      return;
    }

    if (species === 'cattle') {
      // 黄牛浑厚温润「哞——」声（低频双共振峰平滑上扬后回落）
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      const f0 = 108 + Math.random() * 18;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0 * 0.88, now);
      osc.frequency.linearRampToValueAtTime(f0 * 1.12, now + 0.32);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, now + 1.05);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.linearRampToValueAtTime(520, now + 0.35);
      lp.frequency.exponentialRampToValueAtTime(260, now + 1.05);
      lp.Q.setValueAtTime(3.2, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.042 * volScale, now + 0.16);
      g.gain.setValueAtTime(0.036 * volScale, now + 0.58);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.12);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.16);
      return;
    }

    if (species === 'camel') {
      // 单峰骆驼低沉喉音轻哼
      const osc = this.ctx.createOscillator();
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(86 + Math.random() * 14, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.72);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(19, now);
      vibGain.gain.setValueAtTime(9, now);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(390, now);
      lp.Q.setValueAtTime(2.2, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.035 * volScale, now + 0.11);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      vib.start(now);
      osc.stop(now + 0.8);
      vib.stop(now + 0.8);
      return;
    }

    // 毛驴短促柔和双音鼻鸣
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.setValueAtTime(235, now + 0.18);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(880, now);
    bp.Q.setValueAtTime(2.0, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028 * volScale, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }
}
