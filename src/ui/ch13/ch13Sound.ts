/**
 * 第 13 章声音层：把引擎的离散事件（让出、经文卡、四向亮起……）和逐帧状态（拖拽张力、脚步、牲畜叫声、环境声）
 * 翻译成共用声音库 src/audio/game 的提示音。提示音的安排见 docs/audio/CUE_SHEET.md 第六节。
 * 引擎不碰声音；这里只读引擎状态、不改任何玩法数值。
 * 脚步 = 各 Mover 的步态相位（gait，位置差分驱动，和朝向检查同源），站着不动不响；牲畜声每头随机间隔、随屏幕距离与镜头远近衰减。
 */
import { toMainWorld } from '../../data/ch13/ch13Map';
import { GameAudio, type GroundKind, type HeldCue } from '../../audio/game';
import type { Ch13Compat } from './ch13Compat';
import { polyLen } from '../../game/shell/path';
import { CH13_WALK_LINES } from '../../data/ch13/ch13Map';
import type { Mover } from '../../engine/shell/mover';

/** 外壳发来的离散事件（第 13 章用到的几种）。 */
export type Ch13AudioEvent =
  | { t: 'act'; act: 3 | 4 | 5 }
  | { t: 'verse'; n: number }
  | { t: 'grab' }
  | { t: 'drop' }
  | { t: 'give' }
  | { t: 'dir'; dir: 0 | 1 | 2 | 3; all: boolean }
  | { t: 'leg'; i: number }
  | { t: 'line'; line: 0 | 1 };

type Biome = (wx: number, wy: number) => { water: number; grass: number; rock: number } | null;

/** 张力声强度 = 建议曲线 0.15 + 0.85 × d^1.6（d = 阻力 0–1）。 */
export function tensionStrength(d: number): number {
  return 0.15 + 0.85 * Math.pow(Math.min(1, Math.max(0, d)), 1.6);
}

const LEG_STRENGTH = [0.45, 0.35, 0.25];
const LEG_PITCH = [-1, -2, -3];
/** 幕 4 第 3 段路开始（到所多玛城边）的游戏时间，对应 ch13Engine 里 move(2) 的 17.6 秒。 */
const TOWN_AT = 17.6;
/** 一步 = 人物步态 3 帧（一个周期 6 帧、两步）。 */
const HUMAN_FRAMES_PER_STEP = 3;
const CATTLE_FRAMES_PER_STEP = 2;

export interface SoundTraceEntry { kind: 'tension' | 'release' | 'give'; strain: number; strength: number; t: number }
/** 阻力回落时张力声每秒最多松多少（0–1 的强度）。 */
export const TENSION_EASE = 0.3;

export class Ch13Sound {
  readonly audio: GameAudio;
  private held: HeldCue | null = null;
  private lastStrain = 0;
  private lastStrength = 0;
  private lastPush = 0;
  private trace: SoundTraceEntry[] = [];
  private timers: number[] = [];
  /** 交出时声音还没解锁（第一次触摸就是整个让出、手指没抬起）：解锁后补发一声落点。由状态驱动，不按真实时间过期（手指想按多久都行）；换幕 / 重玩 / 静音时清掉。 */
  private pendingGive = false;
  private ambKey = '';
  private ambSet = new Map<string, number>();
  private lastStep = '';
  private lastAct = 0;
  private lastLock = 0;
  private stepIdx = new Map<string, number>();
  private stepAt = new Map<string, number>();
  private callIn = new Map<string, number>();
  private lastCall = -9;
  private lastStepAny = -9;
  private quarters: [number, number] = [0, 0];
  private clock = 0;
  private biome: Biome = () => null;
  private view = { w: 390, h: 844 };

  constructor(qa: boolean, private engine: Ch13Compat) {
    this.audio = new GameAudio({ qa });
    this.audio.attach();
  }

  setBiome(fn: Biome): void { this.biome = fn; }
  setView(w: number, h: number): void { this.view = { w, h }; }
  getTrace(): SoundTraceEntry[] { return this.trace.map((e) => ({ ...e })); }
  clearTrace(): void { this.trace = []; }

  private btn: HTMLButtonElement | null = null;

  /** 绑定「声音」按钮：只负责画状态（点击由装配层监听，页面空闲前声音库还没加载）。 */
  bindButton(btn: HTMLButtonElement): void {
    this.btn = btn;
    this.paint();
  }

  private paint(): void {
    const btn = this.btn;
    if (!btn) return;
    const on = this.audio.getState().enabled;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '声音：开，点一下关闭' : '声音：关，点一下开启');
    btn.dataset.sound = on ? 'on' : 'off';
  }

  /** 点「声音」按钮：切换总开关（状态由声音库存进 localStorage）。 */
  toggle(): void {
    const next = !this.audio.getState().enabled;
    if (!next) this.dropAll();
    this.audio.setEnabled(next);
    this.ambSet.clear();
    if (next) this.ambKey = ''; // 重新开启：环境声按当前状态重新铺
    this.paint();
  }

  private later(ms: number, fn: () => void): void {
    const id = window.setTimeout(() => { this.timers = this.timers.filter((x) => x !== id); fn(); }, ms);
    this.timers.push(id);
  }

  /** 放开张力、清掉所有待发的声音（换幕、重玩、静音时调用）。 */
  private dropAll(): void {
    this.held?.release(0.1);
    this.held = null;
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    this.pendingGive = false;
  }

  // ---------- 离散事件 ----------
  onEvent(e: Ch13AudioEvent): void {
    const a = this.audio;
    switch (e.t) {
      case 'act': {
        this.dropAll();
        this.resetTracking();
        this.lastAct = e.act;
        if (e.act === 3) a.music.startPad('quiet', 6);
        else a.music.stop(4);
        if (e.act === 4) a.cue('wind_rise', { dur: 5, strength: 0.5 });
        if (e.act === 5) a.cue('wind_rise', { dur: 4, strength: 0.5 });
        break;
      }
      case 'grab':
        this.held?.release(0.05);
        this.lastStrain = 0;
        this.lastStrength = tensionStrength(0);
        this.held = a.hold('drag_tension', { strength: this.lastStrength });
        this.trace.push({ kind: 'tension', strain: 0, strength: this.lastStrength, t: this.clock });
        break;
      case 'drop': {
        // 松手没到罗得：张力声放开，同时落回一声（强度 = 松手前的张力）；每次都一样，不加惩罚音
        const s = this.lastStrength;
        this.held?.release(0.1);
        this.held = null;
        a.cue('drag_release', { strength: s });
        this.trace.push({ kind: 'release', strain: this.lastStrain, strength: s, t: this.clock });
        break;
      }
      case 'give':
        // 交出：张力放开，0.12 秒后恰好一声落点；第一次触摸还没抬起（声音没解锁）时，解锁后补发一次
        this.held?.release(0.25);
        this.held = null;
        this.trace.push({ kind: 'give', strain: 1, strength: 0.8, t: this.clock });
        this.later(120, () => { if (!a.cue('give_land', { strength: 0.8 }) && !a.isUnlocked()) this.pendingGive = true; });
        break;
      case 'verse':
        // 13:13「罪大恶极」与其余各节一样轻，不演绎罪行；幕 4 的经文卡都轻
        a.cue('verse_card', { strength: this.engine.state.act === 4 ? 0.3 : 0.5 });
        break;
      case 'dir':
        a.cue('direction_light', e.all ? { dir: e.dir, all: true, strength: 0.7 } : { dir: e.dir, strength: 0.7 });
        break;
      case 'leg': {
        const k = Math.min(2, e.i);
        a.cue('tent_pitch', { strength: LEG_STRENGTH[k], pitch: LEG_PITCH[k] });
        break;
      }
      case 'line':
        a.cue('mark_left', { kind: 'trail', strength: 0.8 });
        break;
    }
  }

  private resetTracking(): void {
    this.lastStep = ''; this.ambKey = ''; this.ambSet.clear();
    this.quarters = [0, 0];
    this.stepIdx.clear(); this.stepAt.clear(); this.callIn.clear();
  }

  // ---------- 环境声：(幕, 步骤) 的函数，幂等 ----------
  private ambience(): void {
    const s = this.engine.state, a = this.audio;
    const lit = (['e', 'w', 's', 'n'] as const).filter((d) => s.dirSeen[d]).length;
    const town = s.act === 4 && s.step === 'look' && s.time >= TOWN_AT;
    const key = `${s.act}|${s.step}|${lit}|${town ? 1 : 0}`;
    if (key === this.ambKey) return;
    this.ambKey = key;
    const set = (n: Parameters<GameAudio['ambience']['set']>[0], v: number, f: number) => {
      if (this.ambSet.get(n) === v) return; // 没变的不重复设（日志与节点都不抖）
      this.ambSet.set(n, v);
      a.ambience.set(n, v, f);
    };
    if (s.act === 3) {
      set('wilderness_wind', s.step === 'give' ? 0.3 : 0.2, 2);
      set('birds', 0.15, 4);
      set('river', 0, 1); set('town_far', 0, 1);
    } else if (s.act === 4) {
      // 经文 13:10「滋润如耶和华的园子」：水声与鸟声渐入，不是死寂
      set('wilderness_wind', 0.22, 3);
      set('river', s.step === 'look' ? 0.4 : 0.35, 5);
      set('birds', s.step === 'look' ? 0.25 : 0.12, 6);
      set('town_far', town || s.step === 'look_done' ? 0.3 : 0, 5);
    } else {
      set('river', 0, 2);
      set('birds', 0, 3);
      const wind = s.step === 'quad' ? 0.3 + 0.05 * lit : s.step === 'quad_done' ? 0.4
        : s.step === 'dust' || s.step === 'dust_done' ? 0.5 : s.step === 'walk' ? 0.35 : 0.2;
      set('wilderness_wind', wind, 3);
      set('town_far', s.step === 'quad' ? 0.3 : 0, 3);
    }
  }

  private onStep(step: string): void {
    const a = this.audio;
    if (step === 'dust') a.cue('wind_rise', { dur: 6, strength: 0.35, pitch: 3 });
    else if (step === 'end') this.later(1200, () => a.cue('chapter_end'));
  }

  // ---------- 逐帧 ----------
  /** 每个动画帧调一次；dt 为真实秒数。 */
  update(dt: number): void {
    dt = Math.min(Math.max(dt, 0), 0.1);
    this.clock = performance.now() / 1000; // 真实时间（限速、补发用）；dt 封顶只用于牲畜叫声的倒计时
    const e = this.engine, s = e.state, a = this.audio;
    if (!a.getState().enabled) return;
    if (s.act !== this.lastAct) return; // 幕还没通知到（不会发生；保险）
    if (this.pendingGive && a.isUnlocked()) { this.pendingGive = false; a.cue('give_land', { strength: 0.8 }); }
    this.ambience();
    if (s.step !== this.lastStep) { this.lastStep = s.step; this.onStep(s.step); }
    // 手被锁住时点按：轻轻一响（不是失败音），最多每 0.8 秒一次
    const tries = e.lockTries;
    if (tries !== this.lastLock) {
      if (tries > this.lastLock && this.clock - this.lastCallAt('lock') > 0.8) { a.cue('stone_place', { strength: 0.18, pitch: 4 }); this.stampCall('lock'); }
      this.lastLock = tries;
    }
    this.tension();
    this.steps(dt);
    this.animals(dt);
    this.trail();
  }

  private stamps = new Map<string, number>();
  private lastCallAt(k: string): number { return this.stamps.get(k) ?? -9; }
  private stampCall(k: string): void { this.stamps.set(k, this.clock); }

  private tension(): void {
    const m = this.engine.state.marker;
    if (m.mode === 'drag' && this.held?.active) {
      // 阻力升高，张力声立刻跟着升；阻力回落（标记追上了手指）时声音慢慢松，每秒最多松 TENSION_EASE，不抖
      const raw = tensionStrength(m.strain);
      const sinceLast = Math.max(0, this.clock - this.lastPush);
      const st = Math.max(raw, this.lastStrength - TENSION_EASE * Math.min(sinceLast, 0.25));
      this.lastStrain = m.strain;
      if (Math.abs(st - this.lastStrength) >= 0.01 && sinceLast >= 0.04) {
        this.lastPush = this.clock;
        this.lastStrength = st;
        this.held.update({ strength: st });
        this.trace.push({ kind: 'tension', strain: m.strain, strength: st, t: this.clock });
        if (this.trace.length > 600) this.trace.splice(0, 100);
      }
    } else if (m.mode !== 'drag' && this.held) {
      this.held.release(0.1); this.held = null; // 保险：任何原因离开拖拽都放开
    }
  }

  /** 这个东西离「耳朵」（屏幕中心）多远、镜头多远 → 0–1 的音量系数；在屏幕外 = 0。 */
  private attenuation(m: Mover): number {
    const c = this.engine.camera;
    const p = c.toScreen(m.x, m.y);
    const { w, h } = this.view;
    const dc = Math.hypot((p.x - w / 2) / w, (p.y - h / 2) / h);
    const edge = Math.min(1, Math.max(0, 1.25 - dc * 1.4));
    if (p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) return 0;
    const zoom = Math.pow(Math.min(1, Math.max(0.15, c.zoom / 0.5)), 0.7);
    return edge * zoom;
  }

  private groundAt(m: Mover): GroundKind {
    const w = toMainWorld(m.x, m.y);
    const b = this.biome(w.wx, w.wy);
    if (!b) return 'dirt';
    if (b.rock > 0.5) return 'stone';
    if (b.grass > 0.55) return 'grass';
    return 'dirt';
  }

  private steps(_dt: number): void {
    const s = this.engine.state;
    const walkers: Array<{ m: Mover; per: number; gain: number; pitch: number }> = [
      { m: s.abram, per: HUMAN_FRAMES_PER_STEP, gain: 0.7, pitch: 0 },
      { m: s.lot, per: HUMAN_FRAMES_PER_STEP, gain: 0.7, pitch: -1 },
    ];
    if (s.act >= 4) {
      // 牧群：一个牛的蹄声代表整群（不逐头出声），一名族人的脚步
      const cow = s.herd.find((h) => h.m.species === 'cattle');
      const man = s.herd.find((h) => h.m.species === 'clansman');
      if (cow) walkers.push({ m: cow.m, per: CATTLE_FRAMES_PER_STEP, gain: 0.5, pitch: -6 });
      if (man) walkers.push({ m: man.m, per: HUMAN_FRAMES_PER_STEP, gain: 0.4, pitch: -2 });
    }
    for (const w of walkers) {
      const idx = Math.floor(w.m.gait / w.per);
      const prev = this.stepIdx.get(w.m.id);
      this.stepIdx.set(w.m.id, idx);
      // 不动就不响；一帧最多一步（单帧大位移——切后台回来、测试里快进——不刷一串）；每个角色最短 0.1 秒一步
      if (prev === undefined || idx <= prev || !w.m.moving) continue;
      if (this.clock - (this.stepAt.get(w.m.id) ?? -9) < 0.1) continue;
      if (this.clock - this.lastStepAny < 0.12) continue; // 全场合起来也不连发（同一提示音 100 毫秒内最多一次）
      const att = this.attenuation(w.m);
      if (att < 0.06) continue;
      this.stepAt.set(w.m.id, this.clock);
      this.lastStepAny = this.clock;
      const far = s.act === 4 && w.m === s.lot ? 0.6 : 1; // 罗得一行比亚伯兰的脚步更远
      this.audio.cue('step', { ground: this.groundAt(w.m), foot: (idx & 1) as 0 | 1, strength: Math.min(1, 0.55 * w.gain * att * far + 0.1 * att), pitch: w.pitch });
    }
  }

  private animals(dt: number): void {
    const s = this.engine.state;
    const list: Mover[] = [...s.herd.map((h) => h.m).filter((m) => m.species !== 'clansman'), ...s.camp.filter((m) => m.species !== 'clansman')];
    for (const m of list) {
      let t = this.callIn.get(m.id);
      if (t === undefined) t = 4 + Math.random() * 14; // 各头错开
      t -= dt;
      if (t <= 0) {
        const att = this.attenuation(m);
        if (att >= 0.1 && this.clock - this.lastCall >= 2.2) {
          this.lastCall = this.clock;
          this.audio.cue(m.species === 'cattle' ? 'cattle' : 'sheep', { strength: Math.min(1, 0.7 * att + 0.1), pitch: (Math.random() - 0.5) * 2 });
          t = (m.species === 'cattle' ? 14 : 10) + Math.random() * 14;
        } else t = 1 + Math.random() * 3; // 太远 / 刚有别的叫了：晚点再试
      }
      this.callIn.set(m.id, t);
    }
  }

  /** 走遍：路迹每留下 1/4 一声轻响。 */
  private trail(): void {
    const s = this.engine.state;
    if (s.step !== 'walk') return;
    const i = s.walk.line;
    const frac = s.walked[i] / polyLen(CH13_WALK_LINES[i]);
    const q = Math.floor(Math.min(0.999, frac) * 4);
    if (q > this.quarters[i]) {
      this.quarters[i] = q;
      this.audio.cue('mark_left', { kind: 'trail', strength: 0.35 });
    }
  }
}
