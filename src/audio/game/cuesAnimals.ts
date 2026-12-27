/**
 * 牲畜叫声：滤波后的锯齿波加共振峰（嘴形），听着像即可，刻意压低高频、不刺耳。
 * 羊、牛、驼、驴。
 */
import { formant, type Resolved, type Voice } from './synth';

interface VocalOpts {
  at?: number;
  /** 基频曲线：起点、中点（位于 midAt 比例）、终点。 */
  f0: number;
  fMid?: number;
  midAt?: number;
  f1: number;
  dur: number;
  peak: number;
  attack?: number;
  vibHz?: number;
  vibDepth?: number;
  /** 幅度颤动（咩的抖音、驼的低吼）。 */
  amHz?: number;
  amDepth?: number;
  /** 共振峰 [频率, Q, 增益]。 */
  formants: [number, number, number][];
  /** 总低通，压住高频。 */
  lp: number;
}

function vocal(v: Voice, o: VocalOpts): void {
  const ctx = v.ctx;
  const t = v.t0 + (o.at ?? 0);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(o.f0, t);
  if (o.fMid) osc.frequency.linearRampToValueAtTime(o.fMid, t + o.dur * (o.midAt ?? 0.4));
  osc.frequency.linearRampToValueAtTime(o.f1, t + o.dur);

  const mix = ctx.createGain();
  mix.gain.value = 1;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = o.lp;
  lp.Q.value = 0.5;
  for (const [f, q, g] of o.formants) formant(ctx, osc, mix, f, q, g);
  mix.connect(lp);

  const am = ctx.createGain();
  const depth = o.amDepth ?? 0;
  am.gain.value = 1 - depth / 2;
  lp.connect(am);

  const env = ctx.createGain();
  const atk = o.attack ?? 0.04;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(o.peak, t + atk);
  env.gain.setValueAtTime(o.peak, t + Math.max(atk, o.dur * 0.55));
  env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  am.connect(env);
  env.connect(v.bus);

  const extra: AudioNode[] = [mix, lp, am, env];
  if (o.vibHz) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = o.vibHz;
    const lg = ctx.createGain();
    lg.gain.value = o.f0 * (o.vibDepth ?? 0.03);
    lfo.connect(lg);
    lg.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + o.dur + 0.05);
    v.track(lfo, lg);
  }
  if (depth > 0 && o.amHz) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = o.amHz;
    const lg = ctx.createGain();
    lg.gain.value = depth / 2;
    lfo.connect(lg);
    lg.connect(am.gain);
    lfo.start(t);
    lfo.stop(t + o.dur + 0.05);
    v.track(lfo, lg);
  }
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
  v.track(osc, ...extra);
  v.end = Math.max(v.end, (o.at ?? 0) + o.dur + 0.05);
}

/** 羊：「咩」，带抖音，两个音节。 */
export function sheep(v: Voice, r: Resolved): void {
  const k = 0.55 + 0.45 * r.s;
  const f = 380 * r.pf;
  const common = {
    vibHz: 28 + r.rng() * 6, vibDepth: 0.06, amHz: 34, amDepth: 0.5,
    formants: [[850, 6, 1], [1650, 7, 0.55], [2500, 8, 0.15]] as [number, number, number][], lp: 3200,
  };
  vocal(v, { ...common, f0: f, fMid: f * 1.04, f1: f * 0.8, dur: 0.55, peak: 0.24 * k, attack: 0.04 });
  if (r.rng() < 0.4 + 0.5 * r.vary) {
    vocal(v, { ...common, at: 0.5, f0: f * 0.88, f1: f * 0.68, dur: 0.4, peak: 0.17 * k, attack: 0.03 });
  }
}

/** 牛：低沉的「哞」，慢起、微升后下落。 */
export function cattle(v: Voice, r: Resolved): void {
  const k = 0.55 + 0.45 * r.s;
  const f = 105 * r.pf;
  vocal(v, {
    f0: f, fMid: f * 1.24, midAt: 0.4, f1: f * 0.88, dur: 1.2 + 0.3 * r.s, peak: 0.34 * k, attack: 0.14,
    vibHz: 5, vibDepth: 0.02,
    formants: [[380, 5, 1], [760, 6, 0.7], [1300, 6, 0.22]], lp: 1700,
  });
}

/** 骆驼：低沉的咕噜吼，带气息。 */
export function camel(v: Voice, r: Resolved): void {
  const k = 0.55 + 0.45 * r.s;
  const f = 75 * r.pf;
  const dur = 1.3 + 0.3 * r.s;
  vocal(v, {
    f0: f, fMid: f * 1.1, midAt: 0.3, f1: f * 0.78, dur, peak: 0.34 * k, attack: 0.1,
    amHz: 22, amDepth: 0.6,
    formants: [[320, 4, 1], [640, 5, 0.7], [1100, 5, 0.2]], lp: 1200,
  });
  v.noise({ color: 'pink', dur, peak: 0.07 * k, attack: 0.2, filters: [{ type: 'bandpass', f: 350, q: 1 }] });
}

/** 驴：「咿——啊」两段，压低亮度，比真实的叫声温和。 */
export function donkey(v: Voice, r: Resolved): void {
  const k = 0.55 + 0.45 * r.s;
  const f = 320 * r.pf;
  const fm: [number, number, number][] = [[650, 5, 1], [1250, 5, 0.5]];
  vocal(v, { f0: f, f1: f * 1.75, dur: 0.5, peak: 0.17 * k, attack: 0.08, vibHz: 6, vibDepth: 0.02, formants: fm, lp: 1800 });
  vocal(v, { at: 0.5, f0: f * 1.6, f1: f * 0.75, dur: 0.68, peak: 0.22 * k, attack: 0.04, amHz: 9, amDepth: 0.35, formants: fm, lp: 1800 });
  if (r.rng() < 0.3 + 0.6 * r.vary) {
    vocal(v, { at: 1.3, f0: f * 1.5, f1: f * 0.7, dur: 0.55, peak: 0.14 * k, attack: 0.04, amHz: 9, amDepth: 0.35, formants: fm, lp: 1700 });
  }
}
