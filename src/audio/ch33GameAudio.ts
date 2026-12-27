/**
 * 创世记第 33 章独立关卡 · 轻量单通道真人原声与 Web Audio 触觉音效
 *
 * - 复用唯一 voice HTMLAudioElement（首触解锁后在 iOS Safari 全程免二次拦截、零频繁分配 GC）
 * - BGM 延后至首次手势后懒加载，零抢占首屏带宽
 * - 静音或弱网时平滑按自然阅读时长推进字幕，绝不阻塞游戏手感
 */

export type Ch33SfxKind =
  | 'step_good'
  | 'step_limp'
  | 'bow'
  | 'shatter'
  | 'embrace'
  | 'chime'
  | 'warn'
  | 'bell'
  | 'sheep'
  | 'build_house'
  | 'build_booth'
  | 'water'
  | 'silver'
  | 'stone'
  | 'fire';

const CLIP_PATHS: Record<string, string> = {
  '32-30': '/audio/jabbok/32-30.mp3',
  '32-31': '/audio/jabbok/32-31.mp3',
  d_01: '/audio/ch33/d_01.mp3',
  d_02: '/audio/ch33/d_02.mp3',
  d_03: '/audio/ch33/d_03.mp3',
  d_04: '/audio/ch33/d_04.mp3',
  d_05: '/audio/ch33/d_05.mp3',
  d_06: '/audio/ch33/d_06.mp3',
  d_07: '/audio/ch33/d_07.mp3',
  d_08: '/audio/ch33/d_08.mp3',
  d_09: '/audio/ch33/d_09.mp3',
  d_10: '/audio/ch33/d_10.mp3',
  d_11: '/audio/ch33/d_11.mp3',
  d_12: '/audio/ch33/d_12.mp3',
  n_01: '/audio/ch33/n_01.mp3',
  n_02: '/audio/ch33/n_02.mp3',
  n_03: '/audio/ch33/n_03.mp3',
  n_04: '/audio/ch33/n_04.mp3',
  n_05: '/audio/ch33/n_05.mp3',
  n_06: '/audio/ch33/n_06.mp3',
  n_07: '/audio/ch33/n_07.mp3',
  n_08: '/audio/ch33/n_08.mp3',
};

export class Ch33GameAudio {
  private enabled = true;
  private unlocked = false;
  private ctx: AudioContext | null = null;
  private bgm: HTMLAudioElement | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private seq = 0;
  private silentTimer: number | null = null;
  private onClipActive: (clipId: string | null) => void;

  constructor(onClipActive: (clipId: string | null) => void) {
    this.onClipActive = onClipActive;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      if (this.bgm) this.bgm.pause();
      if (this.voiceEl) {
        this.voiceEl.pause();
      }
    } else {
      this.unlock();
      this.ensureBgm();
    }
  }

  private getVoiceEl(): HTMLAudioElement {
    if (!this.voiceEl) {
      this.voiceEl = new Audio();
      this.voiceEl.preload = 'none';
      this.voiceEl.volume = 0.96;
    }
    return this.voiceEl;
  }

  public unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.unlocked) {
      this.unlocked = true;
      // 延后 600ms 启动背景竖琴，绝不抢占首帧点击响应
      window.setTimeout(() => this.ensureBgm(), 600);
    } else {
      this.ensureBgm();
    }
  }

  private ensureBgm(): void {
    if (!this.enabled || !this.unlocked) return;
    if (!this.bgm) {
      this.bgm = new Audio();
      this.bgm.preload = 'none';
      this.bgm.src = '/audio/bgm/bgm_covenant.mp3';
      this.bgm.loop = true;
      this.bgm.volume = 0.2;
    }
    if (this.bgm.paused) {
      void this.bgm.play().catch(() => {});
    }
  }

  private setDucking(ducked: boolean): void {
    if (!this.bgm) return;
    this.bgm.volume = ducked ? 0.08 : 0.2;
  }

  public stopVoice(): void {
    this.seq += 1;
    if (this.silentTimer !== null) {
      window.clearTimeout(this.silentTimer);
      this.silentTimer = null;
    }
    if (this.voiceEl) {
      this.voiceEl.onended = null;
      this.voiceEl.onerror = null;
      try {
        this.voiceEl.pause();
      } catch {
        // ignore
      }
    }
    this.setDucking(false);
    this.onClipActive(null);
  }

  public playVoice(clipId: string, followQueue: string[] = []): void {
    const src = CLIP_PATHS[clipId];
    if (!src) return;
    this.stopVoice();
    const token = ++this.seq;
    this.onClipActive(clipId);

    const advance = () => {
      if (token !== this.seq) return;
      if (followQueue.length > 0) {
        const [nextId, ...rest] = followQueue;
        this.playVoice(nextId, rest);
      } else {
        this.setDucking(false);
        this.silentTimer = window.setTimeout(() => {
          if (token === this.seq) this.onClipActive(null);
        }, 1100);
      }
    };

    if (!this.enabled || !this.unlocked) {
      this.silentTimer = window.setTimeout(advance, 3000);
      return;
    }

    const audio = this.getVoiceEl();
    audio.onended = advance;
    audio.onerror = () => {
      this.silentTimer = window.setTimeout(advance, 2400);
    };
    audio.src = src;
    this.setDucking(true);
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (token !== this.seq) return;
        this.setDucking(false);
        this.silentTimer = window.setTimeout(advance, 3000);
      });
    }
  }

  public playSfx(kind: Ch33SfxKind): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const tone = (
      freq: number,
      endFreq: number,
      dur: number,
      gainVal: number,
      type: OscillatorType = 'triangle',
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + delay + dur);
      }
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(gainVal, now + delay + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.03);
    };

    switch (kind) {
      case 'step_good':
        tone(112, 70, 0.075, 0.07, 'sine');
        break;
      case 'step_limp':
        tone(90, 54, 0.12, 0.1, 'triangle');
        break;
      case 'bow':
        tone(196, 146.8, 0.45, 0.13, 'sine');
        tone(293.6, 293.6, 0.38, 0.07, 'triangle', 0.04);
        break;
      case 'shatter':
        [330, 440, 554.3, 659.2, 880].forEach((f, idx) => tone(f, f * 1.01, 0.72, 0.08, 'triangle', idx * 0.05));
        break;
      case 'embrace':
        [261.6, 329.6, 392, 523.2].forEach((f, idx) => tone(f, f, 1.1, 0.08, 'sine', idx * 0.07));
        break;
      case 'chime':
        tone(523.2, 523.2, 0.36, 0.08, 'sine');
        tone(659.2, 659.2, 0.44, 0.07, 'sine', 0.08);
        break;
      case 'warn':
        tone(210, 178, 0.18, 0.09, 'triangle');
        break;
      case 'bell':
        tone(880, 872, 0.3, 0.06, 'sine');
        tone(1320, 1310, 0.24, 0.035, 'sine', 0.03);
        break;
      case 'sheep':
        tone(340, 270, 0.22, 0.06, 'triangle');
        tone(290, 240, 0.18, 0.045, 'triangle', 0.1);
        break;
      case 'build_house':
        tone(132, 62, 0.18, 0.14, 'triangle');
        break;
      case 'build_booth':
        tone(240, 180, 0.12, 0.07, 'triangle');
        break;
      case 'water':
        tone(320, 460, 0.16, 0.05, 'sine');
        break;
      case 'silver':
        tone(1680, 1660, 0.3, 0.08, 'sine');
        tone(2420, 2380, 0.22, 0.05, 'sine', 0.04);
        break;
      case 'stone':
        tone(105, 52, 0.18, 0.15, 'triangle');
        break;
      case 'fire':
        [293.6, 369.9, 440, 587.3].forEach((f, idx) => tone(f, f, 1.2, 0.075, 'sine', idx * 0.08));
        break;
    }
  }
}
