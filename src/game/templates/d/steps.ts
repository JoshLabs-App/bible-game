/**
 * 模板 D 的「分步」写法：玩家按次序做几步（按住 / 带着走 / 点一下 / 扛着拖 / 等），做完最后一步，本幕做完。
 * 手永远先做、做完经文才出；做不到时（拖到墙边、拖出带子、摸了不该摸的、拖不动的重物）画面静一下，出经文原句，
 * 不弹失败框、不扣分、不重来，也不会开出另一条结局：另一条路只能「摸到边」。
 * 人与牲畜只经外壳的 Mover / Herd 走（chase），朝向由 Mover 自己从速度算；这里只画亮区、环、虚线、标记。
 */
import type { Mover } from '../../../engine/shell/mover';
import type { DrawLayer, Hotspot, ShellCtx, ShellHint, ShellPointer } from '../../shell/types';
import { Timers } from '../shared';
import { GiveMachine } from './give';
import { echoVerse, showVerse } from './reveal';
import { inRect, spotHotspot, spotScreen, spotWorld, type Pt } from './spot';
import type { DHoldStep, DLeadStep, DReveal, DSpot, DStep, DStepsConfig, DTapStep } from './types';

/** 手按下后移动超过多少屏幕像素就不算「点一下」（点 / 摸）。 */
const TAP_SLOP = 24;
/** 拖到墙边 / 带子边以后，手指还顶着多久（秒）才算「摸到边」。 */
const EDGE_PUSH_SEC = 0.6;
/** 松手后走回起点的速度（自然步速倍数）。 */
const BACK_SPEED = 0.6;

interface Walker { who: string; to: DSpot; speed: number; radius: number; done: boolean; step: number }
interface HoldRT { seg: number; prog: number; pressing: boolean; needRelease: boolean }
interface LeadRT { doneDist: number; sx: number; sy: number; mode: 'idle' | 'drag' | 'back' | 'go'; fx: number; fy: number; prog: number; edgeT: number; edgeSpent: boolean; strapT: number; outside: boolean[] }
interface StepRT {
  done: boolean; started: boolean; t: number; doneAt: number;
  grabbed: boolean;
  hold?: HoldRT; lead?: LeadRT; tapDown?: boolean; tapSent?: boolean; tapFails?: number; tapF?: Pt; carry?: GiveMachine;
}
interface Ptr { id: number; kind: 'hold' | 'lead' | 'tap' | 'carry' | 'decoy' | 'idle'; step: number; x0: number; y0: number; moved: boolean; pull: number }
interface PullRT { mode: 'idle' | 'drag' | 'back'; hx: number; hy: number; fx: number; fy: number; edgeT: number; spent: boolean }

export interface StepsState {
  cfg: DStepsConfig;
  t: number;
  timers: Timers;
  rt: StepRT[];
  ptr: Ptr | null;
  walkers: Walker[];
  /** 摸到边以后画面静到什么时候（剩余秒）；步骤做完以后静几秒再轮下一步（剩余秒）。 */
  freeze: number;
  quiet: number;
  finished: boolean;
  /** 摸到边的次数（只记，不扣分）。 */
  edges: number;
  /** 每面墙最近一次被摸到边的时刻（画一下亮）。 */
  wallFlash: number[];
  decoyDone: boolean[];
  pulls: (PullRT | null)[];
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
const view = (ctx: ShellCtx) => ({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
const natural = (m: Mover, ctx: ShellCtx): number => m.naturalSpeed(view(ctx));

export function initSteps(cfg: DStepsConfig): StepsState {
  return {
    cfg, t: 0, timers: new Timers(), ptr: null, walkers: [], freeze: 0, quiet: 0, finished: false, edges: 0,
    rt: cfg.steps.map((): StepRT => ({ done: false, started: false, t: 0, doneAt: -1, grabbed: false })),
    wallFlash: (cfg.walls ?? []).map(() => -99),
    decoyDone: (cfg.decoys ?? []).map(() => false),
    pulls: (cfg.decoys ?? []).map((d) => (d.pull ? { mode: 'idle', hx: 0, hy: 0, fx: 0, fy: 0, edgeT: 0, spent: false } as PullRT : null)),
  };
}

// ---------- 步骤的进退 ----------
const stepAt = (s: StepsState, i: number): DStep => s.cfg.steps[i]!;

/** 现在轮到的步骤（同一组里没做完的都算）；静着（quiet）的时候没有。 */
export function activeSteps(s: StepsState): number[] {
  if (s.quiet > 0) return [];
  const n = s.cfg.steps.length;
  const first = s.rt.findIndex((r) => !r.done);
  if (first < 0) return [];
  const g = stepAt(s, first).group;
  if (!g) return [first];
  const out: number[] = [];
  for (let j = first; j < n && stepAt(s, j).group === g; j++) if (!s.rt[j]!.done) out.push(j);
  return out;
}

function fire(s: StepsState, ctx: ShellCtx, rs: DReveal[] | undefined): void {
  for (const r of rs ?? []) {
    if (r.after && r.after > 0) s.timers.after(s.t, r.after, () => showVerse(ctx, r.verse));
    else showVerse(ctx, r.verse);
  }
}

function edge(s: StepsState, ctx: ShellCtx, verse?: number): void {
  s.edges++;
  s.freeze = Math.max(s.freeze, s.cfg.settle ?? 1);
  ctx.vibrate(6);
  ctx.emit({ t: 'edge', verse: verse ?? null });
  if (verse !== undefined) s.timers.after(s.t, s.freeze, () => echoVerse(ctx, verse));
}

function complete(s: StepsState, ctx: ShellCtx, i: number): void {
  const r = s.rt[i]!, st = stepAt(s, i);
  if (r.done) return;
  r.done = true; r.doneAt = s.t;
  if (r.hold) r.hold.pressing = false;
  if (r.lead) { r.lead.mode = 'idle'; r.lead.edgeT = 0; }
  if (r.carry) r.carry.open = false;
  if (s.ptr && s.ptr.step === i && s.ptr.kind !== 'idle') s.ptr.kind = 'idle';
  fire(s, ctx, st.close);
  s.quiet = Math.max(s.quiet, st.pause ?? 0);
  if (s.rt.every((x) => x.done)) s.timers.after(s.t, (st.pause ?? 0) + s.cfg.doneAfter, () => { s.finished = true; });
}

function start(s: StepsState, ctx: ShellCtx, i: number): void {
  const r = s.rt[i]!, st = stepAt(s, i);
  r.started = true; r.t = 0;
  switch (st.kind) {
    case 'hold': r.hold = { seg: 0, prog: 0, pressing: false, needRelease: false }; break;
    case 'lead': {
      const m = ctx.mover(st.who);
      r.lead = { doneDist: -1, sx: m.x, sy: m.y, mode: 'idle', fx: m.x, fy: m.y, prog: 0, edgeT: 0, edgeSpent: false, strapT: -1,
        outside: (s.cfg.walls ?? []).map((w) => { const c = spotWorld(ctx, w.at); return Math.hypot(m.x - c.x, m.y - c.y) >= w.r; }) };
      break;
    }
    case 'carry': {
      r.carry = new GiveMachine({ from: st.from, to: st.to, homeUp: st.homeUp ?? 100, label: st.label, givenLabel: st.givenLabel ?? '', ...(st.reach ? { reach: st.reach } : {}) }, {
        onGrab: () => { if (!r.grabbed) { r.grabbed = true; fire(s, ctx, st.onGrab); } },
        onDeliver: () => complete(s, ctx, i),
        onBounce: (_n, last) => { edge(s, ctx, last ? st.edgeVerse : undefined); if (last) complete(s, ctx, i); },
      }, ctx);
      break;
    }
    default: break;
  }
  fire(s, ctx, st.open);
}

// ---------- 墙与带子 ----------
/** 线段 M→T 若穿过圆（M 在圆外），返回圆边上的第一个交点；否则 null。 */
function wallEntry(M: Pt, T: Pt, C: Pt, R: number): Pt | null {
  const dx = T.x - M.x, dy = T.y - M.y, fx = M.x - C.x, fy = M.y - C.y;
  const a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - R * R;
  // 已经贴在墙边（追的时候冲过一点点）：留在边上，不让它往里走
  if (c <= 0) { const d = Math.max(1e-6, Math.hypot(fx, fy)); return { x: C.x + (fx / d) * R, y: C.y + (fy / d) * R }; }
  if (a < 1e-9) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0 || t > 1) return null;
  return { x: M.x + dx * t, y: M.y + dy * t };
}

function leadTarget(s: StepsState, ctx: ShellCtx, st: DLeadStep, r: LeadRT, m: Mover): { t: Pt; edge: boolean; verse: number | undefined; wall: number } {
  let T: Pt = { x: r.fx, y: r.fy };
  let edge = false, verse = st.edgeVerse, wall = -1;
  if (st.corridor) {
    const E = spotWorld(ctx, st.to), L = Math.max(1, Math.hypot(E.x - r.sx, E.y - r.sy));
    const ax = (E.x - r.sx) / L, ay = (E.y - r.sy) / L;
    const rx = T.x - r.sx, ry = T.y - r.sy;
    const u = rx * ax + ry * ay, v = -rx * ay + ry * ax;
    const u2 = Math.max(0, Math.min(L, u)), v2 = Math.max(-st.corridor, Math.min(st.corridor, v));
    if (Math.abs(v) > st.corridor + 1 || u < -0.05 * L) edge = true;
    T = { x: r.sx + ax * u2 - ay * v2, y: r.sy + ay * u2 + ax * v2 };
  }
  if (st.stopAt !== undefined) {
    const E = spotWorld(ctx, st.to), L = Math.max(1, Math.hypot(E.x - r.sx, E.y - r.sy));
    const ax = (E.x - r.sx) / L, ay = (E.y - r.sy) / L, rx = T.x - r.sx, ry = T.y - r.sy;
    const u = rx * ax + ry * ay, cap = st.stopAt * L;
    if (u > cap) { const v = -rx * ay + ry * ax; T = { x: r.sx + ax * cap - ay * v, y: r.sy + ay * cap + ax * v }; edge = true; }
  }
  (s.cfg.walls ?? []).forEach((w, k) => {
    if (wall >= 0 || !r.outside[k] || (w.for && !w.for.includes(st.who))) return;
    const hit = wallEntry({ x: m.x, y: m.y }, T, spotWorld(ctx, w.at), w.r);
    if (hit) { T = hit; edge = true; wall = k; if (w.verse !== undefined) verse = w.verse; }
  });
  return { t: T, edge, verse, wall };
}

const paceAt = (pace: [number, number][] | undefined, p: number): number => {
  if (!pace || !pace.length) return 0.8;
  if (p <= pace[0]![0]) return pace[0]![1];
  for (let i = 1; i < pace.length; i++) {
    const a = pace[i - 1]!, b = pace[i]!;
    if (p <= b[0]) return b[0] - a[0] < 1e-9 ? b[1] : a[1] + ((b[1] - a[1]) * (p - a[0])) / (b[0] - a[0]);
  }
  return pace[pace.length - 1]![1];
};

function updateLead(s: StepsState, ctx: ShellCtx, i: number, dt: number, frozen: boolean): void {
  const st = stepAt(s, i) as DLeadStep, r = s.rt[i]!.lead!;
  const m = ctx.mover(st.who), dest = spotWorld(ctx, st.to);
  const D = { x: dest.x - r.sx, y: dest.y - r.sy }, dd = Math.max(1, D.x * D.x + D.y * D.y);
  r.prog = clamp01(((m.x - r.sx) * D.x + (m.y - r.sy) * D.y) / dd);
  const sp = natural(m, ctx) * paceAt(st.pace, r.prog);
  if (r.strapT >= 0) r.strapT += dt;
  else if (st.strap && r.prog >= st.strap.snapAt) r.strapT = 0;
  if (!frozen) {
    if (r.mode === 'drag') {
      const g = leadTarget(s, ctx, st, r, m);
      m.chase(g.t.x, g.t.y, dt, sp);
      if (g.edge && !r.edgeSpent) {
        r.edgeT += dt;
        if (r.edgeT >= EDGE_PUSH_SEC) {
          r.edgeSpent = true; r.edgeT = 0;
          if (g.wall >= 0) s.wallFlash[g.wall] = s.t;
          edge(s, ctx, g.verse);
          if (st.stopAt !== undefined && g.wall < 0) { m.snapTo(m.x, m.y); r.doneDist = 0; complete(s, ctx, i); return; }
        }
      } else if (!g.edge) { r.edgeT = 0; r.edgeSpent = false; }
    } else if (r.mode === 'back') {
      if (m.chase(r.sx, r.sy, dt, natural(m, ctx) * BACK_SPEED) < 0.6) { m.snapTo(m.x, m.y); r.mode = 'idle'; }
    } else if (r.mode === 'go') m.chase(dest.x, dest.y, dt, sp);
  }
  const dist = Math.hypot(m.x - dest.x, m.y - dest.y);
  if (dist <= st.radius) { m.snapTo(m.x, m.y); r.doneDist = dist; complete(s, ctx, i); }
}

function updateHold(s: StepsState, ctx: ShellCtx, i: number, dt: number, frozen: boolean): void {
  const st = stepAt(s, i) as DHoldStep, h = s.rt[i]!.hold!;
  const seg = st.segments[h.seg];
  if (!seg) return;
  // 手永远先做：要「派人出去」的按住，没按过之前不走进度（否则 drive 的松手速率会让它自己做完，派的人一步没走）；
  // 派出去的人没到之前，这一步不算做完
  const sent = !st.send || s.rt[i]!.tapSent;
  const arrived = !st.send || s.walkers.every((w) => w.step !== i || w.done);
  const rate = !sent ? 0 : st.drive ? (h.pressing ? st.drive.pressing : st.drive.released) : h.pressing && !h.needRelease ? 1 : 0;
  if (rate > 0 && !frozen) {
    h.prog += dt * rate;
    if (h.prog >= seg.sec && !arrived) h.prog = seg.sec;
    else if (h.prog >= seg.sec) {
      h.prog = 0; h.seg++;
      fire(s, ctx, seg.reveal);
      if (st.separate) h.needRelease = true;
      ctx.vibrate(10);
      if (h.seg >= st.segments.length) complete(s, ctx, i);
    }
  } else if (!st.drive && !h.pressing && (st.decay ?? 0) > 0) h.prog = Math.max(0, h.prog - (st.decay ?? 0) * dt);
}

function updateWalkers(s: StepsState, ctx: ShellCtx, dt: number): void {
  for (const w of s.walkers) {
    if (w.done) continue;
    const m = ctx.mover(w.who), d = spotWorld(ctx, w.to);
    m.chase(d.x, d.y, dt, natural(m, ctx) * w.speed);
    if (Math.hypot(m.x - d.x, m.y - d.y) <= w.radius) { m.snapTo(m.x, m.y); w.done = true; }
  }
}

/** 摸到边的「拖得动但拖不远」：被按住拖的人跟着手指走，最多离原位 stop；松手走回去。 */
function updatePulls(s: StepsState, ctx: ShellCtx, dt: number, frozen: boolean): void {
  (s.cfg.decoys ?? []).forEach((d, k) => {
    const r = s.pulls[k];
    if (!r || !d.pull || !('mover' in d.at) || r.mode === 'idle') return;
    const m = ctx.mover(d.at.mover);
    if (r.mode === 'back') { if (!frozen && m.chase(r.hx, r.hy, dt, natural(m, ctx) * BACK_SPEED) < 0.6) { m.snapTo(m.x, m.y); r.mode = 'idle'; } return; }
    if (frozen) return;
    let dx = r.fx - r.hx, dy = r.fy - r.hy;
    const dd = Math.hypot(dx, dy), beyond = dd > d.pull.stop;
    if (beyond && dd > 1e-6) { dx = (dx / dd) * d.pull.stop; dy = (dy / dd) * d.pull.stop; }
    m.chase(r.hx + dx, r.hy + dy, dt, natural(m, ctx) * 0.8);
    if (beyond && !r.spent) { r.edgeT += dt; if (r.edgeT >= EDGE_PUSH_SEC) { r.spent = true; edge(s, ctx, d.verse); } }
    else if (!beyond) { r.edgeT = 0; r.spent = false; }
  });
}

export function updateSteps(s: StepsState, dt: number, ctx: ShellCtx): void {
  s.t += dt;
  s.timers.run(s.t);
  if (s.quiet > 0) s.quiet = Math.max(0, s.quiet - dt);
  const frozen = s.freeze > 0;
  if (frozen) s.freeze = Math.max(0, s.freeze - dt);
  for (const r of s.rt) r.carry?.update(dt, ctx);
  updateWalkers(s, ctx, dt);
  updatePulls(s, ctx, dt, frozen);
  // 点一下的步骤：派出去的人都到了才算完（可能在「静」的时候到）
  s.rt.forEach((r, i) => {
    const st = stepAt(s, i);
    if (st.kind === 'tap' && r.tapSent && !r.done && s.walkers.filter((w) => w.step === i).every((w) => w.done)) complete(s, ctx, i);
  });
  for (const i of activeSteps(s)) {
    const r = s.rt[i]!, st = stepAt(s, i);
    if (!r.started) start(s, ctx, i);
    r.t += dt;
    if (st.kind === 'hold') updateHold(s, ctx, i, dt, frozen);
    else if (st.kind === 'lead') updateLead(s, ctx, i, dt, frozen);
    else if (st.kind === 'wait') { if (r.t >= st.sec) complete(s, ctx, i); }
    else if (st.kind === 'carry' && st.idleDone !== undefined && r.carry && r.carry.marker.mode === 'home' && r.t >= st.idleDone && !r.done) {
      edge(s, ctx, st.edgeVerse);
      complete(s, ctx, i);
    }
  }
}

// ---------- 输入 ----------
function hitHotspot(ctx: ShellCtx, id: string, spot: DSpot, ev: ShellPointer): boolean {
  return inRect(spotHotspot(ctx, id, spot), ev.sx, ev.sy);
}

function grab(s: StepsState, ctx: ShellCtx, i: number): void {
  const r = s.rt[i]!, st = stepAt(s, i);
  if (!r.grabbed) {
    r.grabbed = true;
    if (st.kind === 'hold' || st.kind === 'lead') fire(s, ctx, st.onGrab);
    if (st.kind === 'hold' && st.send && !r.tapSent) {
      r.tapSent = true;
      for (const sd of st.send) s.walkers.push({ who: sd.who, to: sd.to, speed: sd.speed ?? 0.8, radius: sd.radius ?? 12, done: false, step: i });
    }
  }
}

function sendTap(s: StepsState, ctx: ShellCtx, i: number): void {
  const r = s.rt[i]!, st = stepAt(s, i) as DTapStep;
  r.tapSent = true; r.tapDown = false;
  ctx.vibrate(8); ctx.emit({ t: 'tap', id: st.id });
  for (const sd of st.send ?? []) s.walkers.push({ who: sd.who, to: sd.to, speed: sd.speed ?? 0.8, radius: sd.radius ?? 12, done: false, step: i });
  if (!st.send?.length) complete(s, ctx, i);
}

export function pointerSteps(s: StepsState, ev: ShellPointer, ctx: ShellCtx): void {
  if (ev.kind === 'down') {
    const p: Ptr = { id: ev.id, kind: 'idle', step: -1, x0: ev.sx, y0: ev.sy, moved: false, pull: -1 };
    s.ptr = p;
    if (s.freeze > 0 || s.quiet > 0) return;
    (s.cfg.decoys ?? []).forEach((d, k) => { if (d.pull && p.pull < 0 && hitHotspot(ctx, `decoy-${d.id}`, d.at, ev)) p.pull = k; });
    for (const i of activeSteps(s)) {
      const r = s.rt[i]!, st = stepAt(s, i);
      if (!r.started) start(s, ctx, i);
      if (st.kind === 'hold' && r.hold && hitHotspot(ctx, st.id, st.at, ev)) {
        r.hold.pressing = true; p.kind = 'hold'; p.step = i; grab(s, ctx, i); ctx.vibrate(8); return;
      }
      if (st.kind === 'lead' && r.lead && hitHotspot(ctx, st.id, { mover: st.who }, ev)) {
        r.lead.mode = 'drag'; r.lead.fx = ev.wx; r.lead.fy = ev.wy; r.lead.edgeT = 0; r.lead.edgeSpent = false;
        p.kind = 'lead'; p.step = i; grab(s, ctx, i); ctx.vibrate(8); return;
      }
      if (st.kind === 'tap' && !r.tapSent && hitHotspot(ctx, st.id, st.at, ev)) { r.tapDown = true; r.tapF = { x: ev.wx, y: ev.wy }; p.kind = 'tap'; p.step = i; return; }
      if (st.kind === 'carry' && r.carry) {
        r.carry.pointer(ev, ctx);
        if (r.carry.ptr?.kind === 'marker') { p.kind = 'carry'; p.step = i; return; }
      }
    }
    (s.cfg.decoys ?? []).forEach((d, k) => {
      if (p.kind === 'idle' && !s.decoyDone[k] && hitHotspot(ctx, `decoy-${d.id}`, d.at, ev)) { p.kind = 'decoy'; p.step = k; }
    });
    return;
  }
  const p = s.ptr;
  if (!p || p.id !== ev.id) return;
  if (ev.kind === 'move') {
    if (!p.moved && Math.hypot(ev.sx - p.x0, ev.sy - p.y0) > TAP_SLOP) p.moved = true;
    // 按在一个能「拖得动但拖不远」的东西上又拖开了：不算按住 / 点，改成拉它（摸到边）
    if (p.moved && p.pull >= 0 && p.kind !== 'lead' && p.kind !== 'carry' && s.pulls[p.pull]?.mode !== 'drag' && s.freeze <= 0) {
      if (p.kind === 'hold') { const h = s.rt[p.step]!.hold; if (h) { h.pressing = false; h.needRelease = false; } }
      if (p.kind === 'tap') s.rt[p.step]!.tapDown = false;
      const r = s.pulls[p.pull]!, d = s.cfg.decoys![p.pull]!, m = ctx.mover((d.at as { mover: string }).mover);
      if (r.mode === 'idle') { r.hx = m.x; r.hy = m.y; }
      r.mode = 'drag'; r.edgeT = 0; r.spent = false;
      p.kind = 'decoy'; p.step = p.pull;
    }
    if (p.kind === 'decoy' && p.pull >= 0 && s.pulls[p.pull]) { const r = s.pulls[p.pull]!; r.fx = ev.wx; r.fy = ev.wy; return; }
    if (p.kind === 'tap') {
      const r = s.rt[p.step]!, st = stepAt(s, p.step) as DTapStep;
      r.tapF = { x: ev.wx, y: ev.wy };
      if (st.drag && !r.tapSent && !r.done && Math.hypot(ev.wx - spotWorld(ctx, st.drag.to).x, ev.wy - spotWorld(ctx, st.drag.to).y) <= st.drag.radius) { sendTap(s, ctx, p.step); p.kind = 'idle'; return; }
    }
    if (p.kind === 'lead') { const r = s.rt[p.step]!.lead!; r.fx = ev.wx; r.fy = ev.wy; }
    else if (p.kind === 'carry') s.rt[p.step]!.carry!.pointer(ev, ctx);
    else if (p.kind === 'decoy' && p.moved && s.freeze <= 0) { const k = p.step; s.decoyDone[k] = true; edge(s, ctx, s.cfg.decoys![k]!.verse); p.kind = 'idle'; }
    return;
  }
  // up / cancel
  const up = ev.kind === 'up';
  s.ptr = null;
  if (p.kind === 'hold') { const h = s.rt[p.step]!.hold; if (h) { h.pressing = false; h.needRelease = false; } }
  else if (p.kind === 'lead') {
    const r = s.rt[p.step]!.lead!, st = stepAt(s, p.step) as DLeadStep, m = ctx.mover(st.who);
    if (r.mode === 'drag') {
      const rel = st.onRelease ?? 'stay';
      if (rel === 'back') r.mode = 'back';
      else if (rel === 'go' && r.prog >= (st.commit ?? 1)) r.mode = 'go';
      else { r.mode = 'idle'; m.snapTo(m.x, m.y); }
      r.edgeT = 0;
      ctx.emit({ t: 'drop' });
    }
  } else if (p.kind === 'carry') s.rt[p.step]!.carry!.pointer(ev, ctx);
  else if (p.kind === 'tap') {
    const i = p.step, r = s.rt[i]!, st = stepAt(s, i) as DTapStep;
    r.tapDown = false; r.tapF = undefined;
    if (st.drag) {
      if (up && !r.tapSent && !r.done && p.moved) {
        r.tapFails = (r.tapFails ?? 0) + 1;
        if (st.drag.stuck && r.tapFails >= st.drag.stuck.tries) { r.tapFails = 0; edge(s, ctx, st.drag.stuck.verse); }
      }
    } else if (up && !p.moved && !r.tapSent && !r.done && hitHotspot(ctx, st.id, st.at, ev)) sendTap(s, ctx, i);
  } else if (p.kind === 'decoy') {
    const k = p.step, pr = s.pulls[k];
    if (pr) { if (pr.mode === 'drag') pr.mode = 'back'; }
    else if (up && !s.decoyDone[k]) { s.decoyDone[k] = true; edge(s, ctx, s.cfg.decoys![k]!.verse); }
  }
}

// ---------- 热点、提示、画 ----------
export function hotspotsSteps(s: StepsState, ctx: ShellCtx): Hotspot[] {
  const out: Hotspot[] = [];
  for (const i of activeSteps(s)) {
    const r = s.rt[i]!, st = stepAt(s, i);
    if (st.kind === 'hold' || (st.kind === 'tap' && !r.tapSent)) out.push(spotHotspot(ctx, st.id, st.at));
    if (st.kind === 'tap' && st.drag && !r.tapSent) out.push(spotHotspot(ctx, `${st.id}.to`, st.drag.to));
    else if (st.kind === 'lead') { out.push(spotHotspot(ctx, st.id, { mover: st.who })); out.push(spotHotspot(ctx, `${st.id}.to`, st.to)); }
    else if (st.kind === 'carry' && r.carry && r.started) { out.push(r.carry.hotspot(ctx, st.id)); out.push(spotHotspot(ctx, `${st.id}.to`, st.to)); }
  }
  // 已做完的按住 / 点 / 带着走：热点留着（点了没有反应）。章数据的自动通关手势是整串重放的，乱点打断后从中间接着玩时，
  // 前面已做完那几步的目标若凭空消失，手势就找不到目标而卡死（浏览器 chaos-all / full-all 实测抓到过）。
  const act = new Set(activeSteps(s));
  s.rt.forEach((r, i) => {
    if (!r.done || act.has(i)) return;
    const st = stepAt(s, i);
    if (st.kind === 'hold' || st.kind === 'tap') out.push(spotHotspot(ctx, st.id, st.at));
    if (st.kind === 'tap' && st.drag) out.push(spotHotspot(ctx, `${st.id}.to`, st.drag.to));
    else if (st.kind === 'lead') { out.push(spotHotspot(ctx, st.id, { mover: st.who })); out.push(spotHotspot(ctx, `${st.id}.to`, st.to)); }
  });
  (s.cfg.decoys ?? []).forEach((d, k) => { if (!s.decoyDone[k]) out.push(spotHotspot(ctx, `decoy-${d.id}`, d.at)); });
  return out;
}

export function hintSteps(s: StepsState): ShellHint | null {
  const H = (text: string, tone: ShellHint['tone'] = 'normal'): ShellHint => ({ text, button: null, chips: null, tone });
  if (s.finished || s.rt.every((r) => r.done)) return null;
  const act = activeSteps(s)[0] ?? s.rt.findIndex((r) => !r.done);
  const st = stepAt(s, act), r = s.rt[act]!;
  if (st.kind === 'carry' && r.carry && st.hints && r.carry.marker.mode === 'drag') return H(r.carry.marker.strain > 0.35 ? st.hints.heavy : st.hint ?? s.cfg.hints.idle, 'strain');
  return H(st.hint ?? s.cfg.hints.idle);
}

const ring = (c: CanvasRenderingContext2D, p: Pt, rx: number, ry: number, from = 0, to = Math.PI * 2): void => { c.beginPath(); c.ellipse(p.x, p.y, rx, ry, 0, from, to); c.stroke(); };

export function drawSteps(s: StepsState, layer: DrawLayer, ctx: ShellCtx): void {
  const c = layer.ctx, cam = layer.cam, time = layer.time;
  c.save();
  // 墙：只在 show 时画一圈虚线；刚摸到边的那一下亮一些
  (s.cfg.walls ?? []).forEach((w, k) => {
    if (!w.show) return;
    const p = spotScreen(ctx, w.at), ago = s.t - s.wallFlash[k]!;
    c.globalAlpha = ago < 1.2 ? 0.95 : 0.4;
    c.strokeStyle = layer.token('--gold-soft'); c.lineWidth = 2; c.setLineDash([6, 6]);
    ring(c, p, w.r * cam.zoom, w.r * cam.zoom * 0.5);
  });
  c.setLineDash([]);
  for (const i of activeSteps(s)) {
    const r = s.rt[i]!, st = stepAt(s, i);
    if (!r.started) continue;
    const k = 0.5 + 0.5 * Math.sin(time * 3);
    c.lineWidth = 2.4;
    if (st.kind === 'hold' && r.hold) {
      const p = spotScreen(ctx, st.at), y = p.y - ('mover' in st.at ? 40 * cam.sprite : 0), R = 30 * Math.max(1, cam.viewScale);
      const total = st.segments.reduce((a, x) => a + x.sec, 0), seg = st.segments.slice(0, r.hold.seg).reduce((a, x) => a + x.sec, 0) + r.hold.prog;
      c.globalAlpha = 0.45; c.strokeStyle = layer.token('--gold-soft');
      c.beginPath(); c.arc(p.x, y, R, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 0.5 + 0.4 * k * (r.hold.pressing ? 0 : 1) + (r.hold.pressing ? 0.3 : 0); c.strokeStyle = layer.token('--gold-bright'); c.lineWidth = 4;
      c.beginPath(); c.arc(p.x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(seg / total)); c.stroke();
    } else if (st.kind === 'tap' && !r.tapSent) {
      const p = spotScreen(ctx, st.at), y = p.y - ('mover' in st.at ? 40 * cam.sprite : 0);
      c.globalAlpha = 0.35 + 0.4 * k; c.strokeStyle = layer.token('--gold-bright');
      c.beginPath(); c.arc(p.x, y, 26 + 3 * k, 0, Math.PI * 2); c.stroke();
      if (st.drag) {
        const d = spotScreen(ctx, st.drag.to);
        c.setLineDash([4, 5]); ring(c, d, st.drag.radius * cam.zoom, st.drag.radius * cam.zoom * 0.5);
        if (r.tapF) { const f = cam.toScreen(r.tapF.x, r.tapF.y); c.globalAlpha = 0.7; c.beginPath(); c.moveTo(p.x, y); c.lineTo(f.x, f.y); c.stroke(); }
        c.setLineDash([]);
      }
    } else if (st.kind === 'lead' && r.lead) {
      const m = ctx.mover(st.who), a = cam.toScreen(m.x, m.y), d = spotScreen(ctx, st.to);
      c.globalAlpha = 0.5; c.strokeStyle = layer.token('--gold-soft'); c.setLineDash([5, 6]);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(d.x, d.y); c.stroke(); c.setLineDash([]);
      c.globalAlpha = 0.45 + 0.4 * k; c.strokeStyle = layer.token('--gold-bright');
      ring(c, d, st.radius * cam.zoom, st.radius * cam.zoom * 0.5);
      if (r.lead.mode === 'drag') {
        const f = cam.toScreen(r.lead.fx, r.lead.fy);
        c.globalAlpha = 0.6; c.strokeStyle = layer.token('--gold-soft'); c.setLineDash([4, 5]);
        c.beginPath(); c.moveTo(a.x, a.y - 40 * cam.sprite); c.lineTo(f.x, f.y); c.stroke(); c.setLineDash([]);
      }
      if (st.strap && r.lead.strapT < 1) {
        const f = spotScreen(ctx, st.strap.toward), t = r.lead.strapT < 0 ? 0 : r.lead.strapT, a2 = a.y - 60 * cam.sprite;
        c.globalAlpha = r.lead.strapT < 0 ? 0.9 : 0.9 * (1 - t); c.strokeStyle = layer.token('--gold-soft'); c.lineWidth = 3 + 3 * r.lead.prog / st.strap.snapAt;
        c.beginPath(); c.moveTo(a.x, a2); c.lineTo(a.x + (f.x - a.x) * (1 + 2 * t), a2 + (f.y - a2) * (1 + 2 * t)); c.stroke();
      }
    } else if (st.kind === 'carry' && r.carry) r.carry.draw(layer, ctx, true);
  }
  c.restore();
  // 已交出的标记（扛着拖做完留在接收者身上）
  s.rt.forEach((r, i) => { if (r.carry && r.carry.delivered && !activeSteps(s).includes(i)) r.carry.draw(layer, ctx, false); });
}

// ---------- 不变量 ----------
export function validateSteps(s: StepsState, ctx: ShellCtx): string[] {
  const bad: string[] = [];
  const cfg = s.cfg, n = cfg.steps.length;
  const fin = (name: string, v: number) => { if (!Number.isFinite(v)) bad.push(`${name} 不是有限数字：${v}`); };
  fin('time', s.t); fin('freeze', s.freeze); fin('quiet', s.quiet);
  if (s.t < 0) bad.push(`游戏时间为负：${s.t}`);
  if (s.freeze < -1e-9 || s.freeze > 10) bad.push(`静一下的剩余时间 ${s.freeze} 不合理`);
  if (s.quiet < -1e-9 || s.quiet > 60) bad.push(`步骤间的静默剩余时间 ${s.quiet} 不合理`);
  if (s.rt.length !== n) { bad.push(`步骤状态数 ${s.rt.length} 不等于步骤数 ${n}`); return bad; }
  // 次序：不同组的步骤不能越过前一步先做完（必须经过的点不能跳过）
  for (let j = 0; j < n; j++) {
    const rj = s.rt[j]!;
    if (!rj.done) continue;
    if (!rj.started) bad.push(`步骤 ${stepAt(s, j).id} 没开始就做完了`);
    for (let i = 0; i < j; i++) {
      if (s.rt[i]!.done) continue;
      const gi = stepAt(s, i).group, gj = stepAt(s, j).group;
      if (!gi || gi !== gj) bad.push(`步骤 ${stepAt(s, j).id} 先于前面的 ${stepAt(s, i).id} 做完了（必须经过的一步被跳过）`);
    }
  }
  if (s.finished && s.rt.some((r) => !r.done)) bad.push('本幕标记为做完，可是还有步骤没做完');
  // 手指：不在按着的时候，任何步骤里都不能有「按着」的残留
  const ptr = s.ptr;
  if (ptr && ptr.kind !== 'idle' && (ptr.step < 0 || ptr.step >= (ptr.kind === 'decoy' ? (cfg.decoys ?? []).length : n))) bad.push(`手指指向不存在的步骤 ${ptr.step}`);
  s.rt.forEach((r, i) => {
    const st = stepAt(s, i), id = st.id;
    const held = (k: Ptr['kind']) => !!ptr && ptr.kind === k && ptr.step === i;
    if (r.hold) {
      const h = r.hold, seg = st.kind === 'hold' ? st.segments : [];
      if (!Number.isInteger(h.seg) || h.seg < 0 || h.seg > seg.length) bad.push(`${id}：段序号 ${h.seg} 越界`);
      fin(`${id}.prog`, h.prog);
      if (h.prog < -1e-6 || (seg[h.seg] && h.prog > seg[h.seg]!.sec + 1e-6)) bad.push(`${id}：进度 ${h.prog} 超出本段 [0, ${seg[h.seg]?.sec}]`);
      if (h.pressing && !held('hold')) bad.push(`${id}：手已经抬起 / 取消了，按住的状态还残留着`);
      if (r.done && h.seg !== seg.length) bad.push(`${id}：按住没按满（${h.seg}/${seg.length} 段）就做完了`);
      if (h.pressing && r.done) bad.push(`${id}：做完了还在按住`);
    }
    if (r.lead && st.kind === 'lead') {
      const l = r.lead, m = ctx.mover(st.who), dest = spotWorld(ctx, st.to);
      fin(`${id}.prog`, l.prog);
      if (l.prog < -1e-6 || l.prog > 1 + 1e-6) bad.push(`${id}：进度 ${l.prog} 超出 [0, 1]`);
      if (st.stopAt !== undefined && l.prog > st.stopAt + 0.08) bad.push(`${id}：${st.who} 走到了全程的 ${(l.prog * 100).toFixed(0)}%，超过只能走到的 ${(st.stopAt * 100).toFixed(0)}%（摸到边）`);
      if (l.mode === 'drag' && !held('lead')) bad.push(`${id}：手已经抬起 / 取消了，「在被拖」的状态还残留着`);
      if (held('lead') && l.mode !== 'drag' && !r.done) bad.push(`${id}：手还按着，状态却是 ${l.mode}`);
      if (r.done && st.stopAt === undefined && !(l.doneDist >= 0 && l.doneDist <= st.radius + 1)) bad.push(`${id}：${st.who} 没走到终点圈内（做完时离终点 ${l.doneDist.toFixed(0)}，圈半径 ${st.radius}）就做完了`);
      if (r.started && !r.done && st.corridor) {
        const E = dest, L = Math.max(1, Math.hypot(E.x - l.sx, E.y - l.sy)), ax = (E.x - l.sx) / L, ay = (E.y - l.sy) / L;
        const v = -(m.x - l.sx) * ay + (m.y - l.sy) * ax;
        if (Math.abs(v) > st.corridor + 3) bad.push(`${id}：${st.who} 偏出了路带（偏 ${Math.abs(v).toFixed(0)}，带宽 ${st.corridor}）`);
      }
      if (r.started && !r.done) (cfg.walls ?? []).forEach((w, k) => {
        if (!l.outside[k] || (w.for && !w.for.includes(st.who))) return;
        const c = spotWorld(ctx, w.at);
        if (Math.hypot(m.x - c.x, m.y - c.y) < w.r - 3) bad.push(`${id}：${st.who} 走进了墙 ${k + 1} 里面（摸到边应当停在墙边）`);
      });
    }
    if (st.kind === 'tap') {
      if (r.done && !r.tapSent) bad.push(`${id}：没点就做完了`);
      if (r.done && s.walkers.some((w) => w.step === i && !w.done)) bad.push(`${id}：派出去的人还没到就做完了`);
      if (r.tapDown && !held('tap')) bad.push(`${id}：手已经抬起 / 取消了，「按在上面」的状态还残留着`);
    }
    if (st.kind === 'wait' && r.done && r.t < st.sec - 0.06) bad.push(`${id}：只等了 ${r.t.toFixed(2)} 秒（要 ${st.sec} 秒）就做完了`);
    if (r.carry && st.kind === 'carry') {
      for (const m of r.carry.validate(ctx)) bad.push(`${id}：${m}`);
      const kk = r.carry.marker.mode === 'drag';
      if (kk && !held('carry')) bad.push(`${id}：手已经抬起 / 取消了，标记还在被拖`);
      if (r.done && !r.carry.delivered && !(st.reach && (r.carry.attempts >= st.reach.length || st.idleDone !== undefined))) bad.push(`${id}：没交出也没用尽尝试就做完了`);
    }
    // 经文：做完以后，close 里不带等待的节必须已经出现
    if (r.done) for (const v of st.close ?? []) { if (!(v.after && v.after > 0) && !ctx.verses.includes(v.verse)) bad.push(`${id} 做完了，第 ${v.verse} 节经文却没有出现`); }
    if (r.done && r.doneAt < 0) bad.push(`${id}：做完了却没有记下时刻`);
  });
  (cfg.decoys ?? []).forEach((d, k) => {
    const pr = s.pulls[k];
    if (!pr || !d.pull || !('mover' in d.at)) return;
    if (pr.mode === 'drag' && !(ptr && ptr.kind === 'decoy' && ptr.step === k)) bad.push(`${d.id}：手已经抬起 / 取消了，「被拉」的状态还残留着`);
    if (pr.mode !== 'idle') { const m = ctx.mover(d.at.mover); if (Math.hypot(m.x - pr.hx, m.y - pr.hy) > d.pull.stop + 3) bad.push(`${d.id}：${d.at.mover} 被拉出了边界（离原位 ${Math.hypot(m.x - pr.hx, m.y - pr.hy).toFixed(0)}，最多 ${d.pull.stop}）`); }
  });
  for (const w of s.walkers) {
    if (w.step < 0 || w.step >= n) bad.push(`派出去的 ${w.who} 属于不存在的步骤 ${w.step}`);
    else if (!s.rt[w.step]!.tapSent) bad.push(`${w.who} 已派出，可是它的步骤没有记「已点」`);
  }
  for (const t of s.timers.list) { if (!Number.isFinite(t.at)) bad.push(`计时器时间不是有限数字：${t.at}`); else if (t.at > s.t + 120) bad.push(`计时器排在 ${(t.at - s.t).toFixed(0)} 秒以后（异常远）`); }
  return bad;
}

export function snapshotSteps(s: StepsState): unknown {
  return {
    mode: 'steps', t: s.t, freeze: s.freeze, quiet: s.quiet, edges: s.edges, finished: s.finished,
    pointer: s.ptr ? { id: s.ptr.id, kind: s.ptr.kind, step: s.ptr.step } : null,
    steps: s.cfg.steps.map((st, i) => ({ id: st.id, kind: st.kind, done: s.rt[i]!.done, started: s.rt[i]!.started })),
    timers: s.timers.list.map((x) => x.at),
  };
}
