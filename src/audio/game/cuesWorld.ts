/** 场景物件类提示音：脚步、铃、石、水、火、帐棚。全部合成。 */
import type { GroundKind } from './cueTypes';
import { jitter } from './rng';
import type { Resolved, Voice } from './synth';

/** 脚步：按地面（泥土、草、石、沙）。strength 随速度（步频由 StrideAccumulator 按距离驱动）。 */
export function step(v: Voice, r: Resolved): void {
  const ground: GroundKind = r.p.ground ?? 'dirt';
  const gm = ground === 'grass' || ground === 'sand' ? 2 : ground === 'stone' ? 1.5 : 1; // 地面之间响度对齐
  const k = (0.3 + 0.7 * r.s) * gm;
  const f = r.pf * (r.p.foot === 1 ? 1.045 : 0.975);
  const t = r.mul(0.12); // 每步的时长与力度略有不同
  switch (ground) {
    case 'grass':
      v.noise({ color: 'pink', dur: 0.15 * t, peak: 0.17 * k, attack: 0.025, filters: [{ type: 'bandpass', f: 2500 * f, q: 0.6 }] });
      v.tone({ type: 'sine', f: 80 * f, f2: 55, dur: 0.1, peak: 0.1 * k, attack: 0.004 });
      break;
    case 'stone':
      v.noise({ color: 'white', dur: 0.04, peak: 0.2 * k, attack: 0.001, filters: [{ type: 'bandpass', f: 2200 * f, q: 2.5 }] });
      v.tone({ type: 'sine', f: 240 * f, f2: 150, dur: 0.07, peak: 0.14 * k, attack: 0.002 });
      v.noise({ color: 'pink', dur: 0.08, peak: 0.09 * k, attack: 0.003, filters: [{ type: 'bandpass', f: 700, q: 1 }] });
      break;
    case 'sand':
      v.noise({ color: 'pink', dur: 0.19 * t, peak: 0.16 * k, attack: 0.022, filters: [{ type: 'bandpass', f: 1100 * f, q: 0.5 }] });
      v.noise({ color: 'white', dur: 0.09, peak: 0.04 * k, attack: 0.01, filters: [{ type: 'bandpass', f: 3000, q: 0.8 }] });
      v.tone({ type: 'sine', f: 70 * f, f2: 50, dur: 0.09, peak: 0.07 * k, attack: 0.004 });
      break;
    default: // dirt
      v.noise({ color: 'brown', dur: 0.1 * (t / 0.12), peak: 0.34 * k, attack: 0.004, filters: [{ type: 'lowpass', f: 650 * f, q: 0.7 }] });
      v.tone({ type: 'sine', f: 95 * f, f2: 60, dur: 0.11, peak: 0.22 * k, attack: 0.003 });
      v.noise({ color: 'white', dur: 0.035, peak: 0.05 * k, attack: 0.002, filters: [{ type: 'bandpass', f: 1800, q: 1 }] });
  }
}

const BELL_PARTIALS: [number, number, number][] = [
  [1, 1, 1.1],
  [2.32, 0.42, 0.7],
  [3.78, 0.18, 0.4],
  [5.43, 0.07, 0.22],
]; // [倍频, 相对音量, 衰减秒]

/** 铜牧铃：非整数倍泛音，晃一到三下。 */
export function bell(v: Voice, r: Resolved): void {
  const swings = Math.max(1, Math.min(3, Math.round(r.p.swings ?? 1)));
  const k = 0.5 + 0.5 * r.s;
  for (let i = 0; i < swings; i++) {
    const at = i * 0.17 * r.mul(0.25);
    const amp = Math.pow(0.72, i) * k;
    const f = 760 * r.pf * (1 + jitter(r.rng, 0.012) * r.vary + i * 0.004);
    for (const [ratio, a, d] of BELL_PARTIALS) {
      v.tone({ type: 'sine', f: f * ratio, dur: d, peak: 0.12 * a * amp, attack: 0.002, at });
    }
    v.noise({ color: 'white', at, dur: 0.012, peak: 0.05 * amp, attack: 0.001, filters: [{ type: 'bandpass', f: 3200, q: 2 }] });
  }
}

/** 石头放置：一声闷响。 */
export function stonePlace(v: Voice, r: Resolved): void {
  const k = 0.5 + 0.5 * r.s;
  const f = r.pf;
  v.tone({ type: 'sine', f: 130 * f, f2: 55, dur: 0.18, peak: 0.32 * k, attack: 0.003 });
  v.noise({ color: 'brown', dur: 0.06, peak: 0.26 * k, attack: 0.002, filters: [{ type: 'lowpass', f: 800, q: 0.7 }] });
  v.noise({ color: 'white', dur: 0.02, peak: 0.08 * k, attack: 0.001, filters: [{ type: 'bandpass', f: 2500, q: 1.5 }] });
}

/** 垒石：落一块，石头相碰再一声轻响。count 越大（垒得越高）音越高、越短。 */
export function stoneStack(v: Voice, r: Resolved): void {
  const n = Math.max(1, r.p.count ?? 1);
  const up = 1 + 0.035 * Math.min(n, 8);
  const k = 0.5 + 0.5 * r.s;
  stonePlace(v, { ...r, pf: r.pf * up });
  v.noise({ color: 'pink', at: 0.04, dur: 0.09, peak: 0.07 * k, attack: 0.02, filters: [{ type: 'bandpass', f: 1000, q: 0.8 }] });
  v.tone({ type: 'triangle', f: 420 * up * r.pf, f2: 300, dur: 0.07, peak: 0.1 * k, attack: 0.002, at: 0.1 });
  v.noise({ color: 'white', at: 0.1, dur: 0.02, peak: 0.07 * k, attack: 0.001, filters: [{ type: 'bandpass', f: 2800, q: 2 }] });
}

/** 水倒入：越倒越高的水流声加气泡。dur 默认 1.6 秒。 */
export function waterPour(v: Voice, r: Resolved): void {
  const dur = Math.min(6, Math.max(0.5, r.p.dur ?? 1.6));
  const k = 0.6 + 0.4 * r.s;
  v.noise({
    color: 'pink', dur, peak: 0.22 * k, attack: 0.08, shape: 'hold',
    filters: [{ type: 'bandpass', f: 700 * r.pf, f2: 1500 * r.pf, q: 1.1 }],
  });
  v.noise({ color: 'white', dur, peak: 0.015 * k, attack: 0.15, shape: 'hold', filters: [{ type: 'highpass', f: 3500 }, { type: 'lowpass', f: 7000 }] });
  const bloops = Math.min(20, Math.round(dur * 4 * (0.6 + r.vary * 0.8)));
  for (let i = 0; i < bloops; i++) {
    const at = r.rng() * (dur - 0.1);
    const f = (500 + r.rng() * 900) * r.pf * (1 + at / dur * 0.4);
    v.tone({ type: 'sine', f, f2: f * 1.5, dur: 0.045 + r.rng() * 0.03, peak: 0.04 * k, attack: 0.004, at });
  }
}

/** 井水：吊桶落下的闷响，井里的回声与滴水。 */
export function wellWater(v: Voice, r: Resolved): void {
  const k = 0.6 + 0.4 * r.s;
  v.noise({ color: 'brown', dur: 0.4, peak: 0.3 * k, attack: 0.01, filters: [{ type: 'bandpass', f: 900 * r.pf, f2: 280, q: 0.8 }] });
  v.tone({ type: 'sine', f: 420 * r.pf, f2: 240, dur: 0.18, peak: 0.16 * k, attack: 0.004 });
  [0.2, 0.38, 0.58].forEach((at, i) => {
    const amp = 0.5 * Math.pow(0.6, i) * k;
    v.tone({ type: 'sine', f: 300 * r.pf, f2: 200, dur: 0.16, peak: 0.2 * amp, attack: 0.006, at });
    v.noise({ color: 'brown', at, dur: 0.1, peak: 0.12 * amp, attack: 0.005, filters: [{ type: 'lowpass', f: 600 }] });
  });
  [0.75, 1.12].forEach((at, i) => {
    v.tone({ type: 'sine', f: (900 + i * 220) * r.pf, f2: 1400 + i * 200, dur: 0.06, peak: 0.07 * k, attack: 0.003, at: at * r.mul(0.1) });
  });
}

/** 火苗噼啪：低沉的火焰底噪加随机爆裂点。dur 默认 2.5 秒（最长 10 秒）。 */
export function fireCrackle(v: Voice, r: Resolved): void {
  const dur = Math.min(10, Math.max(0.5, r.p.dur ?? 2.5));
  const k = 0.5 + 0.5 * r.s;
  v.noise({ color: 'brown', dur, peak: 0.14 * k, attack: 0.2, shape: 'hold', filters: [{ type: 'lowpass', f: 300, q: 0.7 }] });
  v.noise({ color: 'pink', dur, peak: 0.03 * k, attack: 0.3, shape: 'hold', filters: [{ type: 'bandpass', f: 1800, q: 0.7 }] });
  const pops = Math.min(60, Math.round(dur * (4 + 9 * r.s)));
  for (let i = 0; i < pops; i++) {
    const at = r.rng() * Math.max(0.05, dur - 0.08);
    const f = (1200 + r.rng() * 3300) * r.pf;
    const peak = (0.04 + r.rng() * 0.16) * (0.4 + 0.6 * k);
    v.noise({ color: 'white', at, dur: 0.006 + r.rng() * 0.02, peak, attack: 0.001, filters: [{ type: 'bandpass', f, q: 3 }] });
  }
}

/** 扎帐棚：帐布落下的一声，随后是木槌敲三下橛子。 */
export function tentPitch(v: Voice, r: Resolved): void {
  const k = 0.6 + 0.4 * r.s;
  v.noise({ color: 'pink', dur: 0.32, peak: 0.22 * k, attack: 0.05, filters: [{ type: 'bandpass', f: 700 * r.pf, f2: 300, q: 0.6 }] });
  v.tone({ type: 'sine', f: 120 * r.pf, f2: 70, dur: 0.18, peak: 0.12 * k, attack: 0.01, at: 0.05 });
  [0.3, 0.46, 0.6].forEach((base, i) => {
    const at = base + jitter(r.rng, 0.015) * r.vary;
    const amp = (1 - 0.15 * i) * k;
    v.tone({ type: 'sine', f: 190 * r.pf * (1 + i * 0.03), f2: 110, dur: 0.09, peak: 0.22 * amp, attack: 0.002, at });
    v.noise({ color: 'white', at, dur: 0.022, peak: 0.1 * amp, attack: 0.001, filters: [{ type: 'bandpass', f: 1500, q: 2 }] });
  });
}
