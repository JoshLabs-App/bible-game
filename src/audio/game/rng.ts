/** 小随机数工具：可播种（QA 复现、测试稳定）。 */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp01(v: number): number {
  return Number.isFinite(v) ? clamp(v, 0, 1) : 0;
}

/** 在 [-1,1] 内的对称抖动。 */
export function jitter(rng: Rng, amount: number): number {
  return (rng() * 2 - 1) * amount;
}

export function semitones(n: number): number {
  return Math.pow(2, n / 12);
}
