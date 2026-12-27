/**
 * 环境声：荒野风、鸟、夜晚虫鸣、河水、集市或城邑远声。
 * 用滤波噪声和少量振荡器合成；可叠加、渐入渐出；level 为 0 并淡出后立刻停掉全部节点（省电）。
 * 鸟与虫鸣是稀疏事件：用一个轻量定时器每隔约半秒往前排程，层停止时清掉定时器。
 */
import type { AmbienceName } from './cueTypes';
import { jitter, type Rng } from './rng';
import { noiseBuffer, type NoiseColor } from './synth';

export interface AmbLayer {
  /** 层总线：外部用它做渐入渐出。 */
  gain: GainNode;
  /** 停止全部声源与定时器。 */
  dispose(): void;
}

type Timers = {
  set: (fn: () => void, ms: number) => number;
  clear: (id: number) => void;
};

interface Built {
  srcs: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  timer: number | null;
}

function loopNoise(ctx: BaseAudioContext, color: NoiseColor, rng: Rng, b: Built): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx, color);
  s.loop = true;
  s.start(ctx.currentTime, rng() * 1.5);
  b.srcs.push(s);
  return s;
}

function lfo(ctx: BaseAudioContext, hz: number, amount: number, target: AudioParam, b: Built): void {
  const o = ctx.createOscillator();
  o.frequency.value = hz;
  const g = ctx.createGain();
  g.gain.value = amount;
  o.connect(g);
  g.connect(target);
  o.start(ctx.currentTime);
  b.srcs.push(o);
  b.nodes.push(g);
}

function band(ctx: BaseAudioContext, src: AudioNode, type: BiquadFilterType, f: number, q: number, dest: AudioNode, b: Built): BiquadFilterNode {
  const bq = ctx.createBiquadFilter();
  bq.type = type;
  bq.frequency.value = f;
  bq.Q.value = q;
  src.connect(bq);
  bq.connect(dest);
  b.nodes.push(bq);
  return bq;
}

function chirp(ctx: BaseAudioContext, dest: AudioNode, t: number, f: number, f2: number, dur: number, peak: number, b: Built): void {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + dur * 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
  o.onended = () => {
    try {
      g.disconnect();
    } catch {
      // ignore
    }
  };
  b.nodes.push(g);
}

export function buildAmbience(
  name: AmbienceName,
  ctx: BaseAudioContext,
  out: AudioNode,
  rng: Rng,
  timers: Timers,
): AmbLayer {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(out);
  const b: Built = { srcs: [], nodes: [gain], timer: null };

  switch (name) {
    case 'wilderness_wind': {
      const n1 = loopNoise(ctx, 'pink', rng, b);
      const f1 = band(ctx, n1, 'bandpass', 380, 0.7, gain, b);
      lfo(ctx, 0.07, 140, f1.frequency, b);
      const n2 = loopNoise(ctx, 'pink', rng, b);
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      g2.connect(gain);
      b.nodes.push(g2);
      const f2 = band(ctx, n2, 'bandpass', 1300, 0.5, g2, b);
      lfo(ctx, 0.11, 400, f2.frequency, b);
      lfo(ctx, 0.13, 0.25, g2.gain, b);
      break;
    }
    case 'river': {
      const n1 = loopNoise(ctx, 'pink', rng, b);
      const f1 = band(ctx, n1, 'bandpass', 650, 0.5, gain, b);
      lfo(ctx, 0.31, 90, f1.frequency, b);
      const n2 = loopNoise(ctx, 'white', rng, b);
      const g2 = ctx.createGain();
      g2.gain.value = 0.1;
      g2.connect(gain);
      b.nodes.push(g2);
      const f2 = band(ctx, n2, 'bandpass', 2600, 0.6, g2, b);
      lfo(ctx, 0.47, 500, f2.frequency, b);
      lfo(ctx, 0.9, 0.08, g2.gain, b);
      break;
    }
    case 'town_far': {
      // 远处人声嗡嗡（噪声过共振峰，不是真人声）、偶尔一下远处的敲打
      const n1 = loopNoise(ctx, 'brown', rng, b);
      const g1 = ctx.createGain();
      g1.gain.value = 0.9;
      g1.connect(gain);
      b.nodes.push(g1);
      const f1 = band(ctx, n1, 'bandpass', 520, 1.4, g1, b);
      lfo(ctx, 0.19, 120, f1.frequency, b);
      lfo(ctx, 0.23, 0.35, g1.gain, b);
      const f2 = band(ctx, n1, 'bandpass', 1400, 1.2, g1, b);
      lfo(ctx, 0.29, 300, f2.frequency, b);
      const tick = () => {
        const now = ctx.currentTime;
        chirp(ctx, gain, now + 0.05, 780 * (1 + jitter(rng, 0.2)), 560, 0.05, 0.05, b);
        b.timer = timers.set(tick, 2200 + rng() * 3800);
      };
      b.timer = timers.set(tick, 1200 + rng() * 2000);
      break;
    }
    case 'birds': {
      const sched = () => {
        const now = ctx.currentTime;
        const n = 2 + Math.floor(rng() * 3);
        const base = 2300 + rng() * 1800;
        for (let i = 0; i < n; i++) {
          const t = now + 0.05 + i * (0.09 + rng() * 0.05);
          chirp(ctx, gain, t, base * (1 + jitter(rng, 0.08)), base * (1.25 + rng() * 0.3), 0.05 + rng() * 0.04, 0.05 + rng() * 0.04, b);
        }
        b.timer = timers.set(sched, 1500 + rng() * 4500);
      };
      b.timer = timers.set(sched, 400 + rng() * 1500);
      break;
    }
    case 'night_insects': {
      const sched = () => {
        const now = ctx.currentTime;
        const f = 4100 + rng() * 500;
        const trains = 1 + Math.floor(rng() * 2);
        for (let k = 0; k < trains; k++) {
          const t0 = now + 0.05 + k * 0.25;
          const pulses = 3 + Math.floor(rng() * 3);
          for (let i = 0; i < pulses; i++) {
            const t = t0 + i * 0.045;
            chirp(ctx, gain, t, f * (1 + 0.1 * k), f * (1 + 0.1 * k) * 0.99, 0.03, 0.04, b);
          }
        }
        b.timer = timers.set(sched, 350 + rng() * 900);
      };
      b.timer = timers.set(sched, 200);
      // 底噪：很轻的夜气
      const n = loopNoise(ctx, 'pink', rng, b);
      const g = ctx.createGain();
      g.gain.value = 0.12;
      g.connect(gain);
      b.nodes.push(g);
      band(ctx, n, 'lowpass', 500, 0.5, g, b);
      break;
    }
  }

  return {
    gain,
    dispose() {
      if (b.timer !== null) timers.clear(b.timer);
      b.timer = null;
      for (const s of b.srcs) {
        try {
          s.stop();
        } catch {
          // ignore
        }
      }
      for (const n of b.nodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    },
  };
}

/** 各层建议的基准增益（让五层在同一 level 下响度大致相当）。 */
export const AMBIENCE_BASE: Record<AmbienceName, number> = {
  wilderness_wind: 0.45,
  birds: 2.0,
  night_insects: 1.6,
  river: 0.4,
  town_far: 0.4,
};

/** 环境声混音器：每层一个总线，渐入渐出；淡出到 0 后销毁该层全部节点。 */
export class AmbienceMixer {
  private live = new Map<AmbienceName, { layer: AmbLayer; kill: number | null }>();

  constructor(
    private ctx: BaseAudioContext,
    private out: AudioNode,
    private rng: Rng,
    private timers: Timers,
  ) {}

  /** 把某层设到 level（0–1），fade 秒内到位。level 为 0 即淡出后销毁。 */
  set(name: AmbienceName, level: number, fade = 2): void {
    const target = Math.max(0, Math.min(1, level)) * AMBIENCE_BASE[name];
    let e = this.live.get(name);
    if (!e) {
      if (target <= 0) return;
      e = { layer: buildAmbience(name, this.ctx, this.out, this.rng, this.timers), kill: null };
      this.live.set(name, e);
    }
    if (e.kill !== null) {
      this.timers.clear(e.kill);
      e.kill = null;
    }
    const g = e.layer.gain.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(target, now + Math.max(0.05, fade));
    if (target <= 0) {
      const ent = e;
      e.kill = this.timers.set(() => {
        ent.layer.dispose();
        if (this.live.get(name) === ent) this.live.delete(name);
      }, (Math.max(0.05, fade) + 0.2) * 1000);
    }
  }

  stopAll(fade = 1): void {
    for (const name of [...this.live.keys()]) this.set(name, 0, fade);
  }

  /** 立刻销毁全部层（切后台 / 静音）。 */
  pause(): void {
    for (const e of this.live.values()) {
      if (e.kill !== null) this.timers.clear(e.kill);
      e.layer.dispose();
    }
    this.live.clear();
  }

  get active(): boolean {
    return this.live.size > 0;
  }

  get names(): AmbienceName[] {
    return [...this.live.keys()];
  }
}
