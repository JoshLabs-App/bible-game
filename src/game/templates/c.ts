/**
 * 模板 C「建造与立记」：把经文记明的东西一块块立起来（方舟、砖塔、坛、石柱、石堆、井、棚），立好后留在地图上（台账由章数据 ledger 写、叠层由 B0-6a 画）。
 * 玩家的手先做，做完（或做到章稿写的那一刻）经文才出现；「做不到」时画面静一下（quiet），不弹失败框、不扣分、不重来；
 * 「试着做」（try）走完几次后直接出经文原句。人和牲畜只经外壳 Mover（walk / crew / 驴背上的东西），朝向不在这里算；
 * 叠层只画亮区、路、标记和立起来的东西的示意块，颜色取令牌。配置见 ./c/config.ts，说明见 docs/templates/c.md。
 */
import type { CameraGoal } from '../../engine/shell/camera';
import { pointAlong, polyLen } from '../shell/path';
import type { Hotspot, ShellCtx, ShellHint, ShellPointer, Template } from '../shell/types';
import { validateConfig, type CConfig, type CarryStep, type FollowStep, type HoldStep, type RestStep, type ScrubStep, type Src, type Step, type TapStep, type TryStep, type WalkStep } from './c/config';
import { drawBuild, drawItem, drawLine, drawZone } from './c/draw';

export type { CConfig } from './c/config';

/** 点击区边长（屏幕 CSS 像素），不小于 44。 */
export const HIT = 56;
/** 「做不到」时画面静一下的秒数：这段时间里新的按下不理。 */
export const QUIET = 0.9;
/** 滑回去的速度是拖动速度的几倍。 */
const BACK_MUL = 2.5;
/** 试着拖一件东西，只能拖到全程的这个比例（再往前就弹回）。 */
const TRY_REACH = 0.85;
/** 试着做：拖动不到这么远（世界单位）松手不算一次。 */
const TRY_MIN_MOVE = 18;

interface P { x: number; y: number }
type ItemState = 'rest' | 'drag' | 'fly' | 'back';
interface Item { x: number; y: number; state: ItemState; offx: number; offy: number }
interface Base { done: boolean; p: number; revealed: boolean }
interface TapRt extends Base { k: 'tap'; hit: boolean[]; pts: P[] }
interface CarryRt extends Base { k: 'carry'; placed: number; item: Item | null; src: Src[]; to: P }
interface ScrubRt extends Base { k: 'scrub'; strokes: number; side: -1 | 0 | 1; a: P; b: P; ux: number; uy: number }
interface HoldRt extends Base { k: 'hold'; held: boolean; at: P; crewFrom: P | null; crewLeg: number[] }
interface FollowRt extends Base { k: 'follow'; pts: (readonly [number, number])[]; len: number; f: number; z0: number; held: boolean }
interface TryRt extends Base { k: 'try'; tries: number; item: Item; src: Src; to: P }
interface RestRt extends Base { k: 'rest' }
interface WalkRt extends Base { k: 'walk'; to: P; d0: number }
type Run = TapRt | CarryRt | ScrubRt | HoldRt | FollowRt | TryRt | RestRt | WalkRt;

interface Ptr { id: number; wx: number; wy: number; sx: number; sy: number; tap: number; moved: number }

export interface CState {
  cfg: CConfig;
  t: number;
  i: number;
  runs: Run[];
  buildAt: P;
  stood: { kind: CConfig['build']['kind']; at: P; parts: number; anoint: number }[];
  ptr: Ptr | null;
  quiet: number;
  endAt: number | null;
  finished: boolean;
}

const fin = (v: number): boolean => Number.isFinite(v);
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y);
const hitRect = (h: Hotspot, sx: number, sy: number): boolean => sx >= h.x && sx <= h.x + h.w && sy >= h.y && sy <= h.y + h.h;
const spot = (id: string, c: P): Hotspot => ({ id, x: Math.round(c.x - HIT / 2), y: Math.round(c.y - HIT / 2), w: HIT, h: HIT });

function site(ctx: ShellCtx, at: { site: string; dx?: number; dy?: number }): P {
  try { return ctx.site(at); } catch { throw new Error(`模板 C 配置有误（幕 ${ctx.act.id}）：位置「${at.site}」不是本章声明的站点`); }
}
const srcPos = (ctx: ShellCtx, s: Src, pre: P | null): P => ('mover' in s ? (() => { const m = ctx.mover(s.mover); return { x: m.x, y: m.y }; })() : pre ?? site(ctx, s));
const srcs = (st: CarryStep): Src[] => (Array.isArray(st.from) ? st.from : Array.from({ length: st.count }, () => st.from as Src));
const newItem = (p: P): Item => ({ x: p.x, y: p.y, state: 'rest', offx: 0, offy: 0 });

function makeRun(ctx: ShellCtx, st: Step): Run {
  const base = { done: false, p: 0, revealed: false };
  switch (st.kind) {
    case 'tap': return { ...base, k: 'tap', hit: st.targets.map(() => false), pts: st.targets.map((a) => site(ctx, a)) };
    case 'carry': {
      const src = srcs(st);
      for (const f of src) if (!('mover' in f)) site(ctx, f);
      return { ...base, k: 'carry', placed: 0, item: null, src, to: site(ctx, st.to) };
    }
    case 'scrub': {
      const c = site(ctx, st.at), ang = ((st.angle ?? 0) * Math.PI) / 180, ux = Math.cos(ang), uy = Math.sin(ang);
      return { ...base, k: 'scrub', strokes: 0, side: 0, a: { x: c.x - ux * st.span * 0.8, y: c.y - uy * st.span * 0.8 }, b: { x: c.x + ux * st.span * 0.8, y: c.y + uy * st.span * 0.8 }, ux, uy };
    }
    case 'hold': return { ...base, k: 'hold', held: false, at: site(ctx, st.at), crewFrom: st.crew ? site(ctx, st.crew.from) : null, crewLeg: (st.crew?.movers ?? []).map(() => 0) };
    case 'follow': {
      const pts = st.path.map((a) => { const p = site(ctx, a); return [p.x, p.y] as const; });
      return { ...base, k: 'follow', pts, len: polyLen(pts), f: 0, z0: ctx.camera.zoom, held: false };
    }
    case 'try': return { ...base, k: 'try', tries: 0, src: st.from, to: site(ctx, st.to), item: newItem({ x: 0, y: 0 }) };
    case 'rest': return { ...base, k: 'rest' };
    case 'walk': return { ...base, k: 'walk', to: site(ctx, st.to), d0: 1 };
  }
}

/** 本步目前的进度 0..1。 */
function progressOf(st: Step, r: Run): number {
  switch (r.k) {
    case 'tap': return r.hit.filter(Boolean).length / r.hit.length;
    case 'carry': return r.placed / (st as CarryStep).count;
    case 'scrub': return Math.min(1, r.strokes / (st as ScrubStep).strokes);
    case 'follow': return r.len > 0 ? Math.min(1, r.f / r.len) : 1;
    case 'try': return Math.min(1, r.tries / (st as TryStep).tries);
    default: return r.p;
  }
}

/** 已立起几块、已浇几次：全部由各步进度算出（单一来源，不单独存，也就不会和各步对不上）。 */
export function partsOf(s: CState): number {
  let n = 0;
  s.cfg.steps.forEach((st, i) => {
    const r = s.runs[i]!;
    if (r.k === 'tap') n += (st as TapStep).adds === false ? 0 : r.hit.filter(Boolean).length;
    else if (r.k === 'carry') n += (st as CarryStep).adds === false ? 0 : r.placed;
    else if (r.k === 'scrub' || r.k === 'hold' || r.k === 'follow' || r.k === 'rest') {
      const g = (st as ScrubStep | HoldStep | FollowStep | RestStep).grow ?? 0;
      n += r.done ? g : Math.floor(progressOf(st, r) * g + 1e-9);
    }
  });
  return n;
}
export function anointOf(s: CState): number {
  let n = 0;
  s.cfg.steps.forEach((st, i) => {
    const r = s.runs[i]!;
    if (r.k === 'tap' && (st as TapStep).pour) n += r.hit.filter(Boolean).length;
    else if (r.k === 'hold' && (st as HoldStep).pour && r.done) n += 1;
  });
  return n;
}

function enter(s: CState, ctx: ShellCtx): void {
  const st = s.cfg.steps[s.i];
  if (!st) return;
  s.ptr = null;
  if (st.cam) { const c = site(ctx, st.cam.at); ctx.camera.glideTo({ x: c.x, y: c.y, zoom: st.cam.zoom } as CameraGoal, 1.6); }
  const r = s.runs[s.i]!;
  if (r.k === 'follow') r.z0 = ctx.camera.zoom;
  if (r.k === 'walk') { const m = ctx.mover((st as WalkStep).mover); r.d0 = Math.max(1, Math.hypot(r.to.x - m.x, r.to.y - m.y)); }
  if (r.k === 'carry') r.item = newItem(srcPos(ctx, r.src[0]!, null));
  if (r.k === 'try') { const p = srcPos(ctx, r.src, null); r.item = newItem(p); }
}

function advance(s: CState, ctx: ShellCtx): void {
  while (s.i < s.cfg.steps.length && s.runs[s.i]!.done) { s.i++; if (s.i < s.cfg.steps.length) enter(s, ctx); }
  if (s.i >= s.cfg.steps.length) s.ptr = null;
  // 经文：玩家的手做到了才出（at = 本步进度；1 = 做完）
  for (let j = 0; j <= Math.min(s.i, s.cfg.steps.length - 1); j++) {
    const st = s.cfg.steps[j]!, r = s.runs[j]!;
    if (!st.reveal || r.revealed) continue;
    const at = st.reveal.at ?? 1, p = progressOf(st, r);
    if (at >= 1 ? r.done : p > 0 && p >= at) { r.revealed = true; ctx.reveal(st.reveal.verse); }
  }
}

function stepToward(it: Item, tx: number, ty: number, cap: number, dt: number): number {
  const dx = tx - it.x, dy = ty - it.y, d = Math.hypot(dx, dy);
  if (d < 0.01) { it.x = tx; it.y = ty; return 0; }
  const sp = Math.min(cap, d * 10), step = Math.min(d, sp * dt);
  it.x += (dx / d) * step; it.y += (dy / d) * step;
  return d - step;
}

export const templateC: Template<CConfig, CState> = {
  id: 'C',

  init(ctx, cfg) {
    const bad = validateConfig(cfg, ctx.act);
    if (bad.length) throw new Error(`模板 C 配置有误（幕 ${ctx.act.id}）：\n  ${bad.join('\n  ')}`);
    const s: CState = {
      cfg, t: 0, i: 0, ptr: null, quiet: 0, endAt: null, finished: false,
      buildAt: site(ctx, cfg.build.at),
      stood: (cfg.stood ?? []).map((o) => ({ kind: o.kind, at: site(ctx, o.at), parts: o.parts ?? 99, anoint: o.anoint ?? 0 })),
      runs: cfg.steps.map((st) => makeRun(ctx, st)),
    };
    ctx.camera.locked = cfg.lockCamera !== false;
    enter(s, ctx);
    return s;
  },

  update(s, dt, ctx) {
    s.t += dt;
    if (s.quiet > 0) s.quiet = Math.max(0, s.quiet - dt);
    if (s.finished) return;
    const st = s.cfg.steps[s.i], r = s.runs[s.i];
    if (st && r) stepUpdate(s, st, r, dt, ctx);
    advance(s, ctx);
    if (s.i >= s.cfg.steps.length) {
      s.endAt ??= s.t + (s.cfg.endSec ?? 0.6);
      if (s.t >= s.endAt) s.finished = true;
    }
  },

  pointer(s, ev: ShellPointer, ctx) {
    if (s.finished || s.i >= s.cfg.steps.length) { if (ev.kind === 'up' || ev.kind === 'cancel') s.ptr = null; return; }
    const st = s.cfg.steps[s.i]!, r = s.runs[s.i]!;
    if (ev.kind === 'down') {
      if (s.ptr || s.quiet > 0) return;
      s.ptr = { id: ev.id, wx: ev.wx, wy: ev.wy, sx: ev.sx, sy: ev.sy, tap: -1, moved: 0 };
      onDown(s, st, r, ev, ctx);
    } else {
      const p = s.ptr;
      if (!p || p.id !== ev.id) return;
      p.moved += Math.hypot(ev.wx - p.wx, ev.wy - p.wy);
      p.wx = ev.wx; p.wy = ev.wy; p.sx = ev.sx; p.sy = ev.sy;
      if (ev.kind === 'move') onMove(s, st, r);
      else { onUp(s, st, r, ev, ctx); s.ptr = null; }
    }
    advance(s, ctx);
  },

  done: (s) => s.finished,

  hotspots(s, ctx) {
    if (s.finished || s.i >= s.cfg.steps.length) return [];
    const st = s.cfg.steps[s.i]!, r = s.runs[s.i]!, cam = ctx.camera, scr = (p: P): P => cam.toScreen(p.x, p.y);
    switch (r.k) {
      case 'tap': return r.pts.flatMap((p, k) => (r.hit[k] ? [] : [spot(`t${k}`, scr(p))]));
      case 'carry': return [...(r.item && r.item.state !== 'fly' ? [spot('item', scr(r.item))] : []), spot('zone', scr(r.to))];
      case 'scrub': return [spot('scrub-a', scr(r.a)), spot('scrub-b', scr(r.b))];
      case 'hold': return [spot('hold', scr(r.at))];
      case 'follow': { const q = pointAlong(r.pts, r.f); return [spot('front', scr(q))]; }
      case 'try': return [spot('item', scr(r.item)), spot('spot', scr(r.to))];
      default: void st; return [];
    }
  },

  drawUnder(s, layer, ctx) {
    for (const o of s.stood) drawBuild(layer, o.kind, o.at.x, o.at.y, o.parts, o.parts, o.anoint, false);
    const b = s.cfg.build;
    drawBuild(layer, b.kind, s.buildAt.x, s.buildAt.y, partsOf(s), b.parts, anointOf(s), !s.finished);
    void ctx;
  },

  draw(s, layer, ctx) {
    if (s.finished || s.i >= s.cfg.steps.length) return;
    const st = s.cfg.steps[s.i]!, r = s.runs[s.i]!, dim = s.quiet > 0 ? 0.45 : 1;
    layer.ctx.save(); layer.ctx.globalAlpha = dim;
    switch (r.k) {
      case 'tap': r.pts.forEach((p, k) => { if (!r.hit[k]) drawZone(layer, p.x, p.y, 22); }); break;
      case 'carry': {
        const cs = st as CarryStep;
        drawZone(layer, r.to.x, r.to.y, cs.r ?? 36);
        if (r.item) drawItem(layer, cs.item, r.item.x, r.item.y, r.item.state === 'drag' || r.item.state === 'fly');
        break;
      }
      case 'scrub': drawLine(layer, r.a, r.b, 0.9); drawZone(layer, (r.a.x + r.b.x) / 2, (r.a.y + r.b.y) / 2, 16, r.p); break;
      case 'hold': drawZone(layer, r.at.x, r.at.y, (st as HoldStep).r ?? 36, r.p); break;
      case 'follow': {
        const q = pointAlong(r.pts, r.f);
        for (let k = 1; k < r.pts.length; k++) drawLine(layer, { x: r.pts[k - 1]![0], y: r.pts[k - 1]![1] }, { x: r.pts[k]![0], y: r.pts[k]![1] }, 0.5);
        drawZone(layer, q.x, q.y, 16 / Math.max(0.3, ctx.camera.zoom), r.p);
        break;
      }
      case 'try': drawZone(layer, r.to.x, r.to.y, 30); drawItem(layer, (st as TryStep).item, r.item.x, r.item.y, r.item.state === 'drag'); break;
      case 'walk': drawZone(layer, r.to.x, r.to.y, 26); break;
      default: break;
    }
    layer.ctx.restore();
  },

  hint(s): ShellHint | null {
    if (s.finished || s.i >= s.cfg.steps.length) return null;
    return { text: s.cfg.steps[s.i]!.hint, button: null, chips: null, tone: 'normal' };
  },

  validate(s, ctx) {
    const bad: string[] = [];
    for (const m of validateConfig(s.cfg, ctx.act)) bad.push(`配置：${m}`);
    const n = s.cfg.steps.length;
    if (!fin(s.t) || s.t < 0) bad.push(`模板时间不合法：${s.t}`);
    if (!Number.isInteger(s.i) || s.i < 0 || s.i > n) bad.push(`步号 ${s.i} 不在 0–${n}`);
    if (!fin(s.quiet) || s.quiet < 0 || s.quiet > QUIET + 1e-6) bad.push(`静一下的剩余时间 ${s.quiet} 不在 0–${QUIET}`);
    if (s.runs.length !== n) bad.push(`运行记录 ${s.runs.length} 条，步骤 ${n} 步`);
    if (bad.length && (s.runs.length !== n || !Number.isInteger(s.i))) return bad;
    s.cfg.steps.forEach((st, j) => {
      const r = s.runs[j]!, p = progressOf(st, r);
      if (!fin(p) || p < -1e-9 || p > 1 + 1e-9) bad.push(`第 ${j + 1} 步进度 ${p} 不在 0–1`);
      if (j < s.i && !r.done) bad.push(`第 ${j + 1} 步没做完就进了第 ${s.i + 1} 步（必须经过的一步被跳过了）`);
      if (j > s.i && (r.done || p > 0)) bad.push(`第 ${j + 1} 步还没轮到就有了进度 ${p}`);
      if (r.done && p < 1 - 1e-9 && r.k !== 'walk' && r.k !== 'hold' && r.k !== 'rest') bad.push(`第 ${j + 1} 步标了做完，进度却只有 ${p}`);
      if (!r.done && p >= 1 - 1e-9 && r.k !== 'walk') bad.push(`第 ${j + 1} 步进度满了却没做完`);
      // 经文：玩家的手先做，经文后出
      if (st.reveal && ctx.verses.includes(st.reveal.verse)) {
        const at = st.reveal.at ?? 1;
        if (!(at >= 1 ? r.done : p > 0 && p >= at)) bad.push(`第 ${j + 1} 步还没做到，经文第 ${st.reveal.verse} 节就出现了（玩家的手要先做）`);
      }
      const items = r.k === 'carry' ? [r.item] : r.k === 'try' ? [r.item] : [];
      for (const it of items) {
        if (!it) continue;
        if (!fin(it.x) || !fin(it.y)) bad.push(`第 ${j + 1} 步手上的东西位置不是有限数字`);
        if (j !== s.i && it.state !== 'rest') bad.push(`第 ${j + 1} 步已不是当前步，手上的东西却还是 ${it.state}`);
        if (it.state === 'drag' && !s.ptr) bad.push(`第 ${j + 1} 步手上的东西还在被拖着，可手指已经没有了（取消 / 抬起后残留）`);
      }
      if (r.k === 'carry' && (r.placed < 0 || r.placed > (st as CarryStep).count)) bad.push(`第 ${j + 1} 步放了 ${r.placed} 块，超出 ${(st as CarryStep).count}`);
      if (r.k === 'try' && r.tries > (st as TryStep).tries) bad.push(`第 ${j + 1} 步试了 ${r.tries} 次，超出 ${(st as TryStep).tries}`);
      if (r.k === 'hold' && r.held && !s.ptr) bad.push(`第 ${j + 1} 步显示正按着，可手指已经没有了（取消 / 抬起后残留）`);
      if (r.k === 'follow' && (r.f < 0 || r.f > r.len + 1e-6)) bad.push(`第 ${j + 1} 步前沿位置 ${r.f} 不在 0–${r.len}`);
    });
    const parts = partsOf(s);
    if (parts > s.cfg.build.parts) bad.push(`已立 ${parts} 块，超过 build.parts=${s.cfg.build.parts}`);
    if (s.finished && (s.i !== n || !s.runs.every((r) => r.done))) bad.push('标了做完，可还有一步没做完');
    if (s.ptr && (s.finished || s.i >= n)) bad.push('做完以后还留着手指记录');
    if (s.ptr && (!fin(s.ptr.wx) || !fin(s.ptr.wy))) bad.push('手指位置不是有限数字');
    if (s.i < n && s.runs[s.i]!.k !== 'tap' && s.ptr && s.ptr.tap >= 0) bad.push('不是「点」的一步却记着一个点按目标');
    // 点击区：每个热点 ≥ 44 像素
    for (const h of templateC.hotspots(s, ctx)) if (!(h.w >= 44 && h.h >= 44)) bad.push(`点击区 ${h.id} 只有 ${h.w}×${h.h}，小于 44 像素`);
    return bad;
  },

  snapshot: (s) => ({
    step: s.i, kind: s.cfg.steps[s.i]?.kind ?? null, id: s.cfg.steps[s.i]?.id ?? null, parts: partsOf(s), anoint: anointOf(s),
    p: s.cfg.steps.map((st, j) => Number(progressOf(st, s.runs[j]!).toFixed(3))), quiet: s.quiet, finished: s.finished,
    pointer: s.ptr ? s.ptr.id : null,
    items: s.runs.map((r) => (r.k === 'carry' || r.k === 'try' ? r.item && r.item.state : null)),
  }),
};

// ---------- 逐种手势 ----------

function onDown(s: CState, st: Step, r: Run, ev: ShellPointer, ctx: ShellCtx): void {
  const hs = templateC.hotspots(s, ctx), ptr = s.ptr!;
  const hit = hs.find((h) => hitRect(h, ev.sx, ev.sy));
  if (r.k === 'tap') {
    if (!hit || !hit.id.startsWith('t')) return;
    const k = Number(hit.id.slice(1));
    if ((st as TapStep).order === 'seq' && k !== r.hit.indexOf(false)) { s.quiet = QUIET; return; }   // 次序不对：画面静一下，不回应
    ptr.tap = k;
  } else if (r.k === 'carry') {
    if (hit?.id === 'item' && r.item && (r.item.state === 'rest' || r.item.state === 'back')) { r.item.state = 'drag'; r.item.offx = r.item.x - ev.wx; r.item.offy = r.item.y - ev.wy; }
  } else if (r.k === 'try') {
    if (hit?.id !== 'item' || (r.item.state !== 'rest' && r.item.state !== 'back')) return;
    if ((st as TryStep).gesture === 'tap') ptr.tap = 0;
    else { r.item.state = 'drag'; r.item.offx = r.item.x - ev.wx; r.item.offy = r.item.y - ev.wy; }
  } else if (r.k === 'scrub') scrubTouch(r, st as ScrubStep, ev.wx, ev.wy, ctx);
}

function onMove(s: CState, st: Step, r: Run): void {
  const p = s.ptr!;
  if (r.k === 'scrub') scrubTouch(r, st as ScrubStep, p.wx, p.wy, null);
}

function onUp(s: CState, st: Step, r: Run, ev: ShellPointer, ctx: ShellCtx): void {
  const cancel = ev.kind === 'cancel', p = s.ptr!;
  if (r.k === 'tap') {
    if (cancel || p.tap < 0) return;
    const h = templateC.hotspots(s, ctx).find((x) => x.id === `t${p.tap}`);
    if (!h || !hitRect(h, ev.sx, ev.sy)) return;
    r.hit[p.tap] = true;
    ctx.vibrate(10); ctx.emit({ t: 'place', kind: 'tap', id: st.id });
    r.done = r.hit.every(Boolean);
  } else if (r.k === 'carry') {
    const it = r.item;
    if (!it || it.state !== 'drag') return;
    const inside = !cancel && Math.hypot(ev.wx - r.to.x, ev.wy - r.to.y) <= ((st as CarryStep).r ?? 36);
    it.state = inside ? 'fly' : 'back';
  } else if (r.k === 'try') {
    if (r.item.state === 'drag') {
      const src = srcPos(ctx, r.src, null);
      const moved = Math.hypot(r.item.x - src.x, r.item.y - src.y);
      r.item.state = 'back';
      if (!cancel && moved >= TRY_MIN_MOVE) tried(r, st as TryStep, ctx);
    } else if (p.tap === 0 && !cancel && r.item.state === 'rest') {
      const h = templateC.hotspots(s, ctx).find((x) => x.id === 'item');
      if (h && hitRect(h, ev.sx, ev.sy)) { r.item.state = 'back'; tried(r, st as TryStep, ctx); }
    }
  } else if (r.k === 'scrub') r.side = 0;
  else if (r.k === 'hold' || r.k === 'follow') r.held = false;
}

function tried(r: TryRt, st: TryStep, ctx: ShellCtx): void {
  r.tries++;
  ctx.emit({ t: 'try', id: st.id, n: r.tries });
  if (r.tries >= st.tries) { r.done = true; r.item.state = 'rest'; }
}

/** 来回划：手指在划线的窄带里，到了线的一端算「到一边」，换边一次算一笔。 */
function scrubTouch(r: ScrubRt, st: ScrubStep, wx: number, wy: number, _ctx: ShellCtx | null): void {
  const cx = (r.a.x + r.b.x) / 2, cy = (r.a.y + r.b.y) / 2;
  const dx = wx - cx, dy = wy - cy;
  const u = dx * r.ux + dy * r.uy, perp = Math.abs(-dx * r.uy + dy * r.ux);
  if (perp > (st.width ?? 44)) return;
  const side = u <= -st.span * 0.5 ? -1 : u >= st.span * 0.5 ? 1 : 0;
  if (side === 0 || side === r.side) return;
  if (r.side !== 0) { r.strokes++; if (r.strokes >= st.strokes) r.done = true; }
  r.side = side;
}

// ---------- 每帧 ----------

function stepUpdate(s: CState, st: Step, r: Run, dt: number, ctx: ShellCtx): void {
  const ptr = s.ptr;
  switch (r.k) {
    case 'carry': {
      const cs = st as CarryStep;
      if (!r.item) return;
      const it = r.item, home = srcPos(ctx, r.src[r.placed]!, null);
      if (it.state === 'rest') { it.x = home.x; it.y = home.y; }
      else if (it.state === 'drag' && ptr) stepToward(it, ptr.wx + it.offx, ptr.wy + it.offy, cs.speed, dt);
      else if (it.state === 'fly') {
        if (stepToward(it, r.to.x, r.to.y, cs.speed, dt) < 1.2) {
          r.placed++; ctx.vibrate(12); ctx.emit({ t: 'place', kind: 'carry', id: st.id, n: r.placed });
          if (r.placed >= cs.count) { r.item = null; r.done = true; } else r.item = newItem(srcPos(ctx, r.src[r.placed]!, null));
        }
      } else if (it.state === 'back' && stepToward(it, home.x, home.y, cs.speed * BACK_MUL, dt) < 0.5) { it.state = 'rest'; it.x = home.x; it.y = home.y; }
      break;
    }
    case 'try': {
      const ts = st as TryStep, it = r.item, home = srcPos(ctx, r.src, null);
      if (it.state === 'rest') { it.x = home.x; it.y = home.y; }
      else if (it.state === 'drag' && ptr) {
        // 只能拖到全程的 TRY_REACH：再往前它自己停住（对方不接）
        const gx = ptr.wx + it.offx - home.x, gy = ptr.wy + it.offy - home.y, full = Math.max(1, dist(home, r.to));
        const k = Math.min(1, (TRY_REACH * full) / Math.max(1e-6, Math.hypot(gx, gy)));
        stepToward(it, home.x + gx * k, home.y + gy * k, 160, dt);
      } else if (it.state === 'back' && stepToward(it, home.x, home.y, 260, dt) < 0.5) { it.state = 'rest'; it.x = home.x; it.y = home.y; }
      void ts;
      break;
    }
    case 'hold': {
      const hs = st as HoldStep, rr = hs.r ?? 36;
      r.held = !!ptr && Math.hypot(ptr.wx - r.at.x, ptr.wy - r.at.y) <= rr;
      if (r.held) r.p = Math.min(1, r.p + dt / hs.sec);
      else if (hs.release === 'reset') r.p = Math.max(0, r.p - dt / 0.6);
      else if (hs.release === 'fade') r.p = Math.max(0, r.p - dt / (hs.sec * 3));
      if (hs.crew && r.crewFrom) hs.crew.movers.forEach((id, k) => {
        if (!r.held) return;
        const m = ctx.mover(id), nat = m.naturalSpeed({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
        const tx = r.crewLeg[k] === 0 ? r.crewFrom!.x : s.buildAt.x + (k - 1) * 14, ty = r.crewLeg[k] === 0 ? r.crewFrom!.y : s.buildAt.y + 12;
        if (m.chase(tx, ty, dt, nat, 6) < 6) r.crewLeg[k] = r.crewLeg[k] === 0 ? 1 : 0;
      });
      if (r.p >= 1 - 1e-9) { r.p = 1; r.done = true; r.held = false; }
      break;
    }
    case 'follow': {
      const fs = st as FollowStep, cam = ctx.camera, q = pointAlong(r.pts, r.f), sc = cam.toScreen(q.x, q.y);
      r.held = !!ptr && Math.hypot(ptr.sx - sc.x, ptr.sy - sc.y) <= (fs.lag ?? 90);
      if (r.held) r.f = Math.min(r.len, r.f + (r.len / fs.sec) * dt);
      const p = r.len > 0 ? r.f / r.len : 1, q2 = pointAlong(r.pts, r.f);
      cam.glideTo({ x: q2.x, y: q2.y, zoom: fs.zoomTo === undefined ? r.z0 : r.z0 + (fs.zoomTo - r.z0) * p } as CameraGoal, 2.4);
      if (r.f >= r.len - 1e-6) { r.done = true; r.held = false; }
      break;
    }
    case 'rest': {
      const rs = st as RestStep;
      if (!(ptr && rs.touch !== 'ignore')) r.p = Math.min(1, r.p + dt / rs.sec);
      if (r.p >= 1 - 1e-9) { r.p = 1; r.done = true; }
      break;
    }
    case 'walk': {
      const ws = st as WalkStep, m = ctx.mover(ws.mover), nat = m.naturalSpeed({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
      const d = m.chase(r.to.x, r.to.y, dt, nat * (ws.speed ?? 1), 6);
      r.p = Math.max(r.p, Math.min(1, 1 - d / r.d0));
      if (d < 1.5) { r.p = 1; r.done = true; }
      break;
    }
    default: break;
  }
}
