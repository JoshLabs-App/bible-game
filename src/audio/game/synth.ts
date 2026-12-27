/**
 * 合成积木：噪声、音调、滤波、包络。所有提示音由它搭出来，不读任何音频文件。
 * 只依赖 BaseAudioContext，所以 AudioContext 与 OfflineAudioContext（试听页离线渲染）都能跑。
 */
import type { CueHandle, CueParams } from './cueTypes';
import { clamp01, jitter, semitones, type Rng } from './rng';

export type NoiseColor = 'white' | 'pink' | 'brown';

const noiseCache = new WeakMap<BaseAudioContext, Partial<Record<NoiseColor, AudioBuffer>>>();

/** 2 秒循环噪声（按上下文缓存，三种颜色各最多生成一次；固定种子，所以每次渲染一致）。 */
export function noiseBuffer(ctx: BaseAudioContext, color: NoiseColor): AudioBuffer {
  let m = noiseCache.get(ctx);
  if (!m) noiseCache.set(ctx, (m = {}));
  const hit = m[color];
  if (hit) return hit;
  const len = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let s = 12345 + (color === 'pink' ? 1 : color === 'brown' ? 2 : 0);
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296 * 2 - 1;
  };
  if (color === 'white') {
    for (let i = 0; i < len; i++) d[i] = rnd();
  } else if (color === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = rnd();
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * rnd()) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // 首尾 20ms 交叉淡化，循环无接缝爆音
  const x = Math.floor(ctx.sampleRate * 0.02);
  for (let i = 0; i < x; i++) {
    const a = i / x;
    d[i] = d[i] * a + d[len - x + i] * (1 - a);
  }
  m[color] = buf;
  return buf;
}

/** 参数解析后的值：强度、音高倍率、随机量，以及抖动函数。 */
export interface Resolved {
  p: CueParams;
  /** 强度 0–1。 */
  s: number;
  /** 音高倍率（pitch 半音 + 随机变化）。 */
  pf: number;
  /** 随机量 0–1。 */
  vary: number;
  rng: Rng;
  /** 在 ±amount 里按 vary 缩放抖动，返回乘数 1±。 */
  mul(amount: number): number;
}

export function resolveParams(p: CueParams, rng: Rng, defStrength = 0.6, pitchJitterSemis = 0.6): Resolved {
  const vary = clamp01(p.variation ?? 0.5);
  const s = clamp01(p.strength ?? defStrength);
  const pf = semitones((p.pitch ?? 0) + jitter(rng, pitchJitterSemis) * vary);
  return { p, s, pf, vary, rng, mul: (a) => 1 + jitter(rng, a) * vary };
}

export interface ToneOpts {
  type?: OscillatorType;
  f: number;
  /** 结束频率（指数滑音）。 */
  f2?: number;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  /** 'exp' 指数衰减到静音；'hold' 保持到尾部再淡出。 */
  shape?: 'exp' | 'hold';
  detune?: number;
  dest?: AudioNode;
}

export interface NoiseOpts {
  color?: NoiseColor;
  at?: number;
  dur: number;
  peak: number;
  attack?: number;
  shape?: 'exp' | 'hold';
  /** 串联滤波器；f2 表示 dur 内滑向的频率。 */
  filters?: { type: BiquadFilterType; f: number; f2?: number; q?: number }[];
  dest?: AudioNode;
}

const FLOOR = 0.0001;

/** 一个提示音的发声单元：自带总线，统一管理并能整体淡出停止。 */
export class Voice {
  readonly bus: GainNode;
  private srcs: AudioScheduledSourceNode[] = [];
  private nodes: AudioNode[] = [];
  private stopped = false;
  /** 已排程的最晚结束时刻（相对 t0 的秒）。 */
  end = 0;

  constructor(
    readonly ctx: BaseAudioContext,
    out: AudioNode,
    readonly t0: number,
    readonly rng: Rng,
    trim = 1,
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = trim;
    this.bus.connect(out);
  }

  private mark(at: number, dur: number): void {
    this.end = Math.max(this.end, at + dur);
  }

  /** 登记一个已启动的声源，stop 时一起停。 */
  track(src: AudioScheduledSourceNode, ...extra: AudioNode[]): void {
    this.srcs.push(src);
    this.nodes.push(...extra);
  }

  private env(g: GainNode, t: number, dur: number, peak: number, attack: number, shape: 'exp' | 'hold'): void {
    const a = Math.min(attack, dur * 0.6);
    g.gain.setValueAtTime(FLOOR, t);
    g.gain.linearRampToValueAtTime(Math.max(peak, FLOOR * 2), t + a);
    if (shape === 'hold') {
      const rel = Math.min(dur * 0.4, 0.4);
      g.gain.setValueAtTime(Math.max(peak, FLOOR * 2), t + dur - rel);
    }
    g.gain.exponentialRampToValueAtTime(FLOOR, t + dur);
  }

  tone(o: ToneOpts): GainNode {
    const at = o.at ?? 0;
    const t = this.t0 + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2 !== undefined && o.f2 !== o.f) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    this.env(g, t, o.dur, o.peak, o.attack ?? 0.008, o.shape ?? 'exp');
    osc.connect(g);
    g.connect(o.dest ?? this.bus);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
    this.track(osc, g);
    this.mark(at, o.dur + 0.05);
    return g;
  }

  noise(o: NoiseOpts): GainNode {
    const at = o.at ?? 0;
    const t = this.t0 + at;
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuffer(this.ctx, o.color ?? 'white');
    src.loop = true;
    const g = this.ctx.createGain();
    this.env(g, t, o.dur, o.peak, o.attack ?? 0.004, o.shape ?? 'exp');
    let prev: AudioNode = src;
    const made: AudioNode[] = [g];
    for (const f of o.filters ?? []) {
      const bq = this.ctx.createBiquadFilter();
      bq.type = f.type;
      bq.frequency.setValueAtTime(f.f, t);
      if (f.f2 !== undefined) bq.frequency.exponentialRampToValueAtTime(Math.max(20, f.f2), t + o.dur);
      bq.Q.value = f.q ?? 0.7;
      prev.connect(bq);
      prev = bq;
      made.push(bq);
    }
    prev.connect(g);
    g.connect(o.dest ?? this.bus);
    // 随机起点，避免每次都从同一段噪声开始
    src.start(t, this.rng() * 1.5);
    src.stop(t + o.dur + 0.05);
    this.track(src, ...made);
    this.mark(at, o.dur + 0.05);
    return g;
  }

  /** 淡出并停掉全部声源。 */
  stop(fade = 0.06): void {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    try {
      this.bus.gain.cancelScheduledValues(now);
      this.bus.gain.setValueAtTime(this.bus.gain.value, now);
      this.bus.gain.linearRampToValueAtTime(0, now + fade);
    } catch {
      // ignore
    }
    for (const s of this.srcs) {
      try {
        s.stop(now + fade + 0.02);
      } catch {
        // 已经停了
      }
    }
  }

  /** 全部声源都结束后断开节点（避免长期挂着）。注意：必须等「所有」声源结束，不是最后登记的那个。 */
  disposeAfterEnd(): void {
    let remaining = this.srcs.length;
    if (remaining === 0) return;
    const cleanup = () => {
      try {
        this.bus.disconnect();
        for (const n of this.nodes) n.disconnect();
      } catch {
        // ignore
      }
    };
    for (const s of this.srcs) {
      s.onended = () => {
        if (--remaining === 0) cleanup();
      };
    }
  }

  handle(extra?: Partial<CueHandle>): CueHandle {
    this.disposeAfterEnd();
    return { duration: this.end, stop: (f) => this.stop(f), ...extra };
  }
}

/** 共振峰：带通滤波，用来做动物叫声的「嘴形」。 */
export function formant(ctx: BaseAudioContext, src: AudioNode, dest: AudioNode, f: number, q: number, gain: number): BiquadFilterNode {
  const bq = ctx.createBiquadFilter();
  bq.type = 'bandpass';
  bq.frequency.value = f;
  bq.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(bq);
  bq.connect(g);
  g.connect(dest);
  return bq;
}
