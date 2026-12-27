/**
 * 操作与记号类提示音：拖拽张力、松手回落、交出落点、风起、四向亮起、记号、经文卡、章末。
 * 全部合成；没有「神的声音」「天使的声音」——风与低沉的音只是环境与后果。
 */
import type { CueHandle } from './cueTypes';
import { clamp01 } from './rng';
import { noiseBuffer, type Resolved, type Voice } from './synth';

/** 拖拽张力（持续型）：绳子绷紧的吱嘎。strength 0–1 随阻力连续变化，用 update 改。 */
export function dragTension(v: Voice, r: Resolved): CueHandle {
  const ctx = v.ctx;
  const t = v.t0;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuffer(ctx, 'brown');
  n.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 4;
  const ng = ctx.createGain();
  ng.gain.value = 0;
  n.connect(bp);
  bp.connect(ng);
  ng.connect(v.bus);

  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 380;
  const sg = ctx.createGain();
  sg.gain.value = 0;
  saw.connect(lp);
  lp.connect(sg);
  sg.connect(v.bus);

  // 吱嘎的断续：慢 LFO 叠加在噪声增益上
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  const depth = ctx.createGain();
  depth.gain.value = 0;
  lfo.connect(depth);
  depth.connect(ng.gain);

  const apply = (s: number, fast = false) => {
    const k = fast ? 0.03 : 0.05;
    const now = ctx.currentTime;
    const base = 0.02 + 0.2 * Math.pow(s, 1.4);
    ng.gain.setTargetAtTime(base, now, k);
    depth.gain.setTargetAtTime(base * 0.55, now, k);
    bp.frequency.setTargetAtTime((160 + 520 * s) * r.pf, now, k);
    saw.frequency.setTargetAtTime((46 + 72 * s) * r.pf, now, k);
    sg.gain.setTargetAtTime(0.1 * s * s, now, k);
    lfo.frequency.setTargetAtTime(5 + 13 * s, now, k);
  };
  apply(r.s, true);
  n.start(t, r.rng() * 1.5);
  saw.start(t);
  lfo.start(t);
  v.track(n, ng, bp);
  v.track(saw, lp, sg);
  v.track(lfo, depth);
  v.disposeAfterEnd();
  return {
    duration: Infinity,
    stop: (f) => v.stop(f ?? 0.12),
    update: (p) => apply(clamp01(p.strength ?? r.s)),
  };
}

/** 松手回落：绳松开，闷闷的一声下落。强度 = 松手前的张力，越紧越明显。 */
export function dragRelease(v: Voice, r: Resolved): void {
  const k = 0.35 + 0.65 * r.s;
  v.noise({ color: 'brown', dur: 0.42, peak: 0.28 * k, attack: 0.006, filters: [{ type: 'lowpass', f: 1400 * (0.5 + r.s) * r.pf, f2: 140, q: 0.8 }] });
  v.tone({ type: 'sine', f: 150 * r.pf, f2: 55, dur: 0.28, peak: 0.26 * k, attack: 0.004 });
}

/** 交出落点：沉稳的一声，不是欢呼。单音下沉半步，带一下落地的闷响。 */
export function giveLand(v: Voice, r: Resolved): void {
  const f = 196 * r.pf;
  const k = 0.55 + 0.45 * r.s;
  v.tone({ type: 'sine', f, f2: f * 0.985, dur: 2.2, peak: 0.34 * k, attack: 0.03 });
  v.tone({ type: 'sine', f: f / 2, dur: 2.6, peak: 0.26 * k, attack: 0.05 });
  v.tone({ type: 'triangle', f: f * 2, dur: 0.9, peak: 0.04 * k, attack: 0.02 });
  v.noise({ color: 'brown', dur: 0.14, peak: 0.2 * k, attack: 0.004, filters: [{ type: 'lowpass', f: 190, q: 0.7 }] });
}

/** 举目时的风起：缓慢上升，然后散去。dur 默认 4.5 秒。 */
export function windRise(v: Voice, r: Resolved): void {
  const dur = Math.min(12, Math.max(1.5, r.p.dur ?? 4.5));
  const k = 0.5 + 0.5 * r.s;
  v.noise({
    color: 'pink', dur, peak: 0.34 * k, attack: dur * 0.68,
    filters: [{ type: 'bandpass', f: 220 * r.pf, f2: 800 * r.pf, q: 0.9 }],
  });
  v.noise({
    color: 'pink', at: dur * 0.3, dur: dur * 0.7, peak: 0.07 * k, attack: dur * 0.4,
    filters: [{ type: 'highpass', f: 1500 }, { type: 'lowpass', f: 3200 }],
  });
  v.noise({ color: 'brown', dur, peak: 0.1 * k, attack: dur * 0.6, filters: [{ type: 'lowpass', f: 130, q: 0.6 }] });
}

const DIR_FREQ = [440, 293.66, 369.99, 246.94]; // 东 A4、西 D4、南 F#4、北 B3：同属一个调，任意次序都协和

/** 亚伯兰举目时某一方向亮起。四个方向音高不同，亮齐（all）再加一个低沉的收束。 */
export function directionLight(v: Voice, r: Resolved): void {
  const f = DIR_FREQ[r.p.dir ?? 0] * r.pf;
  const k = 0.6 + 0.4 * r.s;
  v.tone({ type: 'sine', f, dur: 1.2, peak: 0.26 * k, attack: 0.012 });
  v.tone({ type: 'sine', f: f * 2, dur: 0.6, peak: 0.05 * k, attack: 0.01 });
  v.noise({ color: 'pink', dur: 0.4, peak: 0.07 * k, attack: 0.06, filters: [{ type: 'bandpass', f: f * 2, q: 2 }] });
  if (r.p.all) {
    v.tone({ type: 'sine', f: 146.83 * r.pf, dur: 2.6, peak: 0.14, attack: 0.1, at: 0.14 });
    v.tone({ type: 'sine', f: 110 * r.pf, dur: 2.8, peak: 0.1, attack: 0.14, at: 0.2 });
  }
}

/** 记号留下（坛 / 石柱 / 路迹）的一声。 */
export function markLeft(v: Voice, r: Resolved): void {
  const k = 0.6 + 0.4 * r.s;
  const kind = r.p.kind ?? 'altar';
  if (kind === 'altar') {
    v.noise({ color: 'brown', dur: 0.16, peak: 0.34 * k, attack: 0.004, filters: [{ type: 'lowpass', f: 230, q: 0.7 }] });
    v.tone({ type: 'sine', f: 98 * r.pf, f2: 84 * r.pf, dur: 1.5, peak: 0.3 * k, attack: 0.012 });
    v.tone({ type: 'sine', f: 196 * r.pf, dur: 0.8, peak: 0.07 * k, attack: 0.012 });
  } else if (kind === 'pillar') {
    v.tone({ type: 'sine', f: 140 * r.pf, f2: 70, dur: 0.26, peak: 0.3 * k, attack: 0.003 });
    v.noise({ color: 'white', dur: 0.05, peak: 0.14 * k, attack: 0.002, filters: [{ type: 'bandpass', f: 900, q: 1 }] });
    v.tone({ type: 'triangle', f: 330 * r.pf, f2: 200, dur: 0.12, peak: 0.1 * k, attack: 0.002 });
    v.tone({ type: 'sine', f: 110 * r.pf, dur: 0.9, peak: 0.12 * k, attack: 0.01, at: 0.04 });
  } else {
    v.noise({ color: 'pink', dur: 0.3, peak: 0.14 * k, attack: 0.07, filters: [{ type: 'bandpass', f: 1400, q: 0.6 }] });
    v.tone({ type: 'sine', f: 110 * r.pf, f2: 88, dur: 0.22, peak: 0.13 * k, attack: 0.006 });
  }
}

/** 经文卡出现的轻响：一声软的木槌音加一点纸声，不用任何圣咏式的长音。 */
export function verseCard(v: Voice, r: Resolved): void {
  const f = 392 * r.pf;
  const k = 0.6 + 0.4 * r.s;
  v.tone({ type: 'triangle', f, dur: 0.6, peak: 0.16 * k, attack: 0.006 });
  v.tone({ type: 'sine', f: f * 2, dur: 0.3, peak: 0.04 * k, attack: 0.006 });
  v.noise({ color: 'white', dur: 0.08, peak: 0.05 * k, attack: 0.01, filters: [{ type: 'highpass', f: 3500 }, { type: 'lowpass', f: 8000 }] });
}

/** 章末收尾音：低沉的五度和弦慢慢散开，加一口风。不是凯旋。 */
export function chapterEnd(v: Voice, r: Resolved): void {
  const f = 146.83 * r.pf;
  v.tone({ type: 'sine', f, dur: 3.6, peak: 0.26, attack: 0.25 });
  v.tone({ type: 'sine', f: f * 1.5, dur: 3.2, peak: 0.18, attack: 0.3, at: 0.1 });
  v.tone({ type: 'sine', f: f * 2, dur: 2.8, peak: 0.08, attack: 0.35, at: 0.2 });
  v.noise({ color: 'pink', dur: 2.8, peak: 0.1, attack: 0.6, filters: [{ type: 'lowpass', f: 520, f2: 200, q: 0.6 }] });
}
