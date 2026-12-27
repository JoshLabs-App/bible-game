/**
 * 音乐：默认是极简的程序合成氛围垫底（几个慢呼吸的长音，没有旋律、没有鼓点）；
 * 也可以按需懒加载 public/audio/bgm 里已有的曲子（不进首屏，调用 playTrack 才取）。
 *
 * 版权提醒：public/audio/bgm 三首曲子的来源与授权在仓库文档里没有记录（见 docs/audio/CUE_SHEET.md「待 JOSHUA 决定」）。
 * 在 JOSHUA 确认之前，默认只用程序合成垫底；章数据要用曲子须显式写 track。
 * 音乐按章可以不放：不调用 start / playTrack 就是没有音乐。
 */
import { mulberry32 } from './rng';

export type MusicMood = 'quiet' | 'dusk' | 'dawn';

/** 已有的曲子（本地同源路径，复用不新增文件）。 */
export const MUSIC_TRACKS = {
  covenant: '/audio/bgm/bgm_covenant.mp3',
  eden: '/audio/bgm/bgm_eden.mp3',
  sinai: '/audio/bgm/bgm_sinai.mp3',
} as const;
export type MusicTrack = keyof typeof MUSIC_TRACKS;

export type MusicChoice = { kind: 'pad'; mood: MusicMood } | { kind: 'track'; id: MusicTrack };

const PAD_NOTES: Record<MusicMood, number[]> = {
  quiet: [146.83, 220, 293.66, 369.99], // D 大三和弦的开放排列
  dusk: [110, 164.81, 220, 261.63], // A 小
  dawn: [98, 146.83, 196, 246.94], // G 大
};

/** 垫底整体电平：离线测得单位增益时 rms 约 -12.5 dBFS，压到约 -21.5，再经音乐通道（默认 0.3）才进总线，比提示音轻得多。 */
const PAD_LEVEL = 0.35;

interface Timers {
  set: (fn: () => void, ms: number) => number;
  clear: (id: number) => void;
}

export class MusicPlayer {
  private pad: { gain: GainNode; srcs: OscillatorNode[]; nodes: AudioNode[] } | null = null;
  private el: HTMLAudioElement | null = null;
  private elSrc: MediaElementAudioSourceNode | null = null;
  private elGain: GainNode | null = null;
  private killTimer: number | null = null;

  constructor(
    private ctx: AudioContext,
    private out: AudioNode,
    private timers: Timers,
  ) {}

  get active(): boolean {
    return this.pad !== null || (this.el !== null && !this.el.paused);
  }

  /** 程序合成垫底：慢渐入。 */
  startPad(mood: MusicMood, fade = 4): void {
    this.stop(0.4);
    const ctx = this.ctx;
    const rng = mulberry32(PAD_NOTES[mood][0]);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.connect(gain);
    gain.connect(this.out);
    const srcs: OscillatorNode[] = [];
    const nodes: AudioNode[] = [gain, lp];
    PAD_NOTES[mood].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 1 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (rng() - 0.5) * 12;
      const vg = ctx.createGain();
      vg.gain.value = 0.16 - i * 0.025;
      // 每个声部各自慢呼吸
      const l = ctx.createOscillator();
      l.frequency.value = 0.04 + rng() * 0.06;
      const lg = ctx.createGain();
      lg.gain.value = 0.04;
      l.connect(lg);
      lg.connect(vg.gain);
      o.connect(vg);
      vg.connect(lp);
      o.start();
      l.start();
      srcs.push(o, l);
      nodes.push(vg, lg);
    });
    const now = ctx.currentTime;
    gain.gain.linearRampToValueAtTime(PAD_LEVEL, now + Math.max(0.2, fade));
    this.pad = { gain, srcs, nodes };
  }

  /** 懒加载已有曲子（首次调用才创建 <audio>，preload=none）。 */
  playTrack(id: MusicTrack, fade = 3): void {
    this.stop(0.4);
    if (!this.el) {
      const el = new Audio();
      el.preload = 'none';
      el.loop = true;
      this.el = el;
    }
    const el = this.el;
    if (!this.elSrc) {
      // 走 Web Audio：iOS 的 <audio>.volume 是只读的，只有这样音乐通道音量才管用
      this.elSrc = this.ctx.createMediaElementSource(el);
      this.elGain = this.ctx.createGain();
      this.elSrc.connect(this.elGain);
      this.elGain.connect(this.out);
    }
    const g = this.elGain!.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(0, now);
    g.linearRampToValueAtTime(1, now + Math.max(0.2, fade));
    const url = MUSIC_TRACKS[id];
    if (!el.src.endsWith(url)) el.src = url;
    void el.play().catch(() => {});
  }

  stop(fade = 2): void {
    const now = this.ctx.currentTime;
    if (this.killTimer !== null) {
      this.timers.clear(this.killTimer);
      this.killTimer = null;
    }
    if (this.pad) {
      const p = this.pad;
      this.pad = null;
      p.gain.gain.cancelScheduledValues(now);
      p.gain.gain.setValueAtTime(p.gain.gain.value, now);
      p.gain.gain.linearRampToValueAtTime(0, now + fade);
      this.timers.set(() => {
        for (const s of p.srcs) {
          try {
            s.stop();
          } catch {
            // ignore
          }
        }
        for (const n of p.nodes) {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        }
      }, (fade + 0.1) * 1000);
    }
    if (this.el && !this.el.paused && this.elGain) {
      const el = this.el;
      this.elGain.gain.cancelScheduledValues(now);
      this.elGain.gain.setValueAtTime(this.elGain.gain.value, now);
      this.elGain.gain.linearRampToValueAtTime(0, now + fade);
      this.killTimer = this.timers.set(() => el.pause(), (fade + 0.1) * 1000);
    }
  }
}
