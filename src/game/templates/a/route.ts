/**
 * 模板 A 的「路线」变体（mode: 'route'）：点选队伍，沿经文记下的路一站一站带到目的地，地名按经文次序亮起，走完才出经文；
 * 走过的路留在地图上（路迹画在叠层里，做完由外壳按章数据 ledger 写台账）。
 *
 * 一条路 = stops（按经文次序的站点），队伍每次只能走到「下一站」：
 *   how 决定怎么带：along 沿路拖（手指沿路方向划一下，队伍就往前走一段）/ hold 按住就走、松手就停 / tap 点亮着的下一站 / auto 自己走；
 *   到站：地名亮起、出该站的经文、停一停（dwell）、可以天色暗一下（dusk，一日的尽头）；
 *   做不到（往回拖、点远处的站、站点还没到就想走）：队伍站住，静一下（pause），出经文原句（refuse）——不弹失败、不扣分、不重来；
 *   迟延（resist）：先使不上力，手一直按着或试几次以后才被「拉着走」；blocked：最后一站去不了，试一下就出经文原句。
 * 人和牲畜只经外壳的 Mover / Herd（章数据 movers、herds 声明），这里只给领头的人下目标点，朝向由外壳算；叠层只画路、亮区、地名、标记，颜色取令牌。
 */
import type { Pt } from '../../../data/ch13/ch13Map';
import type { At } from '../../../data/chapters/types';
import type { CameraGoal } from '../../../engine/shell/camera';
import { drawLabel, withWorld } from '../../../engine/shell/overlays';
import { drawHighlight } from '../../../engine/shell/overlaysFx';
import { pointAlong } from '../../shell/path';
import type { Hotspot, ShellCtx, ShellHint, ShellPointer, Template } from '../../shell/types';
import { moverHotspots } from '../shared';

export type AHow = 'along' | 'hold' | 'tap' | 'auto';

/** 路上的一站（也可以只是「路过的点」）。去这一站的那一段路用这一站上的 how / minSec / zoom / refuse / resist / hint。 */
export interface AStop {
  /** 站点 id，或站点 + 偏移。 */
  at: string | At;
  /** 路过的点：只决定路的形状，不停、不亮、不出经文（不能再写别的字段）。 */
  pass?: boolean;
  /** 经文写的地名；到站才亮（names: 'ahead' 时先暗着标出来）。 */
  name?: string;
  /** 到站时出现的节（升序；整条路上也必须升序）。起点那一站的节一进幕就出现。 */
  verses?: number[];
  /** 去这一站的路一开始走（第一步迈出去、点了出发、自己起行）时出现的节，早于这一站的 verses。 */
  onGo?: number[];
  /** 到站后最短停留秒数（队伍站住、牲畜低头）；停够了下一站才开始。 */
  dwell?: number;
  /** 一日的尽头：到站后天色暗下来再亮起，持续这么多秒（同时也是停留）。 */
  dusk?: number;
  /** 去这一站的带法；不写 = cfg.how。 */
  how?: AHow;
  /** 去这一站最少要走多少秒（路再短、手指再快也不会更快）。 */
  minSec?: number;
  /** 去这一站时镜头缩放；不写 = cfg.zoom。 */
  zoom?: number;
  /** 去这一站时镜头：follow 跟着领头的人（默认）/ stay 留在原处只改缩放。 */
  camera?: 'follow' | 'stay';
  /** 做不到时出现的节（往回拖、点更远的站、去不了的站）；不写 = 只静一下。 */
  refuse?: number;
  /** 迟延：先使不上力；按住累计够 sec 秒，或松手试够 tries 次，才被拉着走（之后按 how: hold、cfg.pullSpeed 的速度）。 */
  resist?: { sec: number; tries: number };
  /** 去不了的站（只能是最后一站）：队伍一步也不动，一试就静一下、出 refuse 的经文，本幕做完。 */
  blocked?: boolean;
  /** 去这一站时提示条的话（界面短语，不是经文）；不写 = 章数据 hint.start。 */
  hint?: string;
}

export interface ARouteConfig {
  mode: 'route';
  /** 领头的人（章数据 movers 里声明的 id）；牧群、队伍由章数据 herds 声明、外壳跟着走。 */
  lead: string;
  /** 按经文次序的站点；第一个是起点（领头的人一进幕就在这里）。 */
  stops: AStop[];
  /** 缺省带法：along。 */
  how?: AHow;
  /** 跟随镜头缩放。 */
  zoom: number;
  /** 手指带着走（along / hold）的步速上限与自动走（auto / tap）、被拉着走（resist 之后）的步速，都是自然步速的倍数。缺省 0.8 / 1.2 / 0.8。 */
  speed?: number;
  autoSpeed?: number;
  pullSpeed?: number;
  /** 开场要先点一下队伍（点选）才开始。 */
  select?: boolean;
  /** 点选队伍的那一下出现的节（只在 select 为真时能写；排在起点那一站的节之后、第一段路的 onGo 之前）。 */
  selectVerses?: number[];
  /** 「静一下」多少秒，缺省 1。 */
  pause?: number;
  /** 地名：onArrival 到站才亮（缺省）/ ahead 先暗着标出来。 */
  names?: 'onArrival' | 'ahead';
  /** 前面的路：leg 只画这一段的引导（缺省）/ all 整条 / none 不画。 */
  ahead?: 'leg' | 'all' | 'none';
  /** 走完：镜头拉回看整条路（fit）、停 holdSec 秒、再出这些节。不写 = 到最后一站停够就做完。 */
  end?: { fit?: boolean; holdSec?: number; verses?: number[] };
}

type Phase = 'select' | 'walk' | 'dwell' | 'refuse' | 'end';
export interface Station { i: number; s: number; stop: AStop }
interface PointerRec { id: number; sx: number; sy: number; at: number; back: number; refused: boolean }
export interface ARouteState {
  kind: 'route';
  cfg: ARouteConfig;
  t: number;
  pts: Pt[];
  cum: number[];
  len: number;
  st: Station[];
  leg: number;
  wp: number;
  tp: number;
  phase: Phase;
  until: number;
  pauseFrom: number;
  duskDur: number;
  dark: number;
  after: 'walk' | 'finish';
  /** 这一段路已经迈出第一步（onGo 的节已出）。 */
  started: boolean;
  lit: boolean[];
  selected: boolean;
  going: boolean;
  pulled: boolean;
  rT: number;
  tries: number;
  bump: number;
  ptr: PointerRec | null;
  endAt: number;
  finished: boolean;
}

/** 点击区边长（QA 要求 ≥ 44）。 */
export const HIT = 48;
const REFUSE_BACK_PX = 70;
const ARRIVE = 1.5;
const BUMP_PX = 34;
const HOWS: readonly string[] = ['along', 'hold', 'tap', 'auto'];

// ---------- 路的几何（纯函数） ----------
export function buildGeo(pts: Pt[]): { cum: number[]; len: number } {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { cum, len: cum[cum.length - 1]! };
}

/** 点 (x, y) 在折线上、弧长落在 [lo, hi] 里的最近投影（路线会折回来时不会认错段）。 */
export function projectWindow(pts: readonly Pt[], cum: readonly number[], x: number, y: number, lo: number, hi: number): number {
  let best = lo, bd = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const s0 = cum[i - 1]!, s1 = cum[i]!;
    if (s1 < lo || s0 > hi) continue;
    const a = pts[i - 1]!, b = pts[i]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], seg = Math.hypot(dx, dy);
    if (seg <= 0) continue;
    let s = s0 + seg * Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (seg * seg)));
    s = Math.max(lo, Math.min(hi, s));
    const k = (s - s0) / seg;
    const d = Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

function sub(s: ARouteState, a: number, b: number): Pt[] {
  const p = pointAlong(s.pts, a), q = pointAlong(s.pts, b);
  const out: Pt[] = [[p.x, p.y]];
  for (let i = 0; i < s.pts.length; i++) if (s.cum[i]! > a && s.cum[i]! < b) out.push(s.pts[i]!);
  out.push([q.x, q.y]);
  return out;
}

// ---------- 配置检查（纯函数；init 里不合法就抛出，一句一条中文） ----------
export interface RouteCheckEnv { actVerses: readonly number[]; moverIds: readonly string[]; site: (at: string | At) => { x: number; y: number } | null }

export function checkRouteConfig(cfg: ARouteConfig, env: RouteCheckEnv): string[] {
  const bad: string[] = [];
  const num = (n: string, v: unknown, lo: number, hi: number, optional = true) => {
    if (v === undefined && optional) return;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) bad.push(`${n} 要在 ${lo}–${hi} 之间，现在是 ${String(v)}`);
  };
  if (cfg.mode !== 'route') bad.push('mode 必须是 route');
  if (!cfg.lead || !env.moverIds.includes(cfg.lead)) bad.push(`lead「${cfg.lead}」不是本幕 movers 里声明的会动的东西`);
  if (cfg.how !== undefined && !HOWS.includes(cfg.how)) bad.push(`how「${cfg.how}」不认识（along / hold / tap / auto）`);
  num('zoom', cfg.zoom, 0.01, 20, false);
  num('speed', cfg.speed, 0.05, 3); num('autoSpeed', cfg.autoSpeed, 0.05, 3); num('pullSpeed', cfg.pullSpeed, 0.05, 3); num('pause', cfg.pause, 0, 10);
  if (cfg.names !== undefined && !['onArrival', 'ahead'].includes(cfg.names)) bad.push(`names「${cfg.names}」不认识`);
  if (cfg.ahead !== undefined && !['leg', 'all', 'none'].includes(cfg.ahead)) bad.push(`ahead「${cfg.ahead}」不认识`);
  if (!Array.isArray(cfg.stops) || cfg.stops.length < 2) { bad.push('stops 至少要有起点和一个终点两站'); return bad; }
  const stations: { i: number; stop: AStop }[] = [];
  const seq: number[] = [];
  const isV = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;
  const pos: ({ x: number; y: number } | null)[] = [];
  cfg.stops.forEach((st, i) => {
    const w = `第 ${i + 1} 站`;
    const p = env.site(st.at);
    pos.push(p);
    if (!p) bad.push(`${w}的站点 ${typeof st.at === 'string' ? st.at : st.at?.site} 不存在`);
    if (st.pass) {
      for (const k of ['name', 'verses', 'onGo', 'dwell', 'dusk', 'how', 'minSec', 'zoom', 'camera', 'refuse', 'resist', 'blocked', 'hint'] as const) if (st[k] !== undefined) bad.push(`${w}是路过的点（pass），不能再写 ${k}`);
      if (i === 0 || i === cfg.stops.length - 1) bad.push(`${w}是${i === 0 ? '起点' : '终点'}，不能是路过的点`);
      return;
    }
    stations.push({ i, stop: st });
    if (st.name !== undefined && (typeof st.name !== 'string' || !st.name.trim())) bad.push(`${w}的 name 是空的`);
    if (st.how !== undefined && !HOWS.includes(st.how)) bad.push(`${w}的 how「${st.how}」不认识`);
    if (i === 0 && (st.how || st.minSec || st.zoom || st.refuse || st.resist || st.blocked || st.dwell || st.dusk)) bad.push('起点那一站不能写去这一站的带法（how / minSec / zoom / refuse / resist / blocked / dwell / dusk）；它只有 name 和 verses');
    num(`${w}的 dwell`, st.dwell, 0, 60); num(`${w}的 dusk`, st.dusk, 0, 60); num(`${w}的 minSec`, st.minSec, 0, 600); num(`${w}的 zoom`, st.zoom, 0.01, 20);
    if (st.camera !== undefined && !['follow', 'stay'].includes(st.camera)) bad.push(`${w}的 camera「${st.camera}」不认识`);
    for (const [k, list] of [['verses', st.verses], ['onGo', st.onGo]] as const) {
      for (const v of list ?? []) {
        if (!isV(v)) bad.push(`${w}的 ${k} 节号 ${String(v)} 不是正整数`);
        else if (!env.actVerses.includes(v)) bad.push(`${w}的 ${k} 节号 ${v} 不在本幕 verses（${env.actVerses.join(',')}）里`);
      }
    }
    if (i === 0 && st.onGo) bad.push('起点那一站没有「去这一站的路」，不能写 onGo');
    if (st.refuse !== undefined && (!isV(st.refuse) || !env.actVerses.includes(st.refuse))) bad.push(`${w}的 refuse 节号 ${String(st.refuse)} 不在本幕 verses 里`);
    if (st.resist) {
      if (!(st.resist.sec > 0) || !(st.resist.tries >= 1)) bad.push(`${w}的 resist 要 sec > 0、tries ≥ 1`);
      if (!['along', 'hold'].includes(st.how ?? cfg.how ?? 'along')) bad.push(`${w}的 resist 只能配 along / hold`);
    }
    if (st.blocked) {
      if (i !== cfg.stops.length - 1) bad.push(`${w}是去不了的站（blocked），只能是最后一站`);
      if (st.refuse === undefined) bad.push(`${w}是去不了的站，必须写 refuse（试的时候出哪一节）`);
      if ((st.how ?? cfg.how) === 'auto') bad.push(`${w}是去不了的站，不能是 auto`);
    }
  });
  if (stations.length < 2) bad.push('至少要有两个不是「路过」的站（起点和终点）');
  if (cfg.selectVerses && !cfg.select) bad.push('写了 selectVerses 却没有 select（没有点选队伍这一下）');
  for (const v of cfg.selectVerses ?? []) if (!isV(v) || !env.actVerses.includes(v)) bad.push(`selectVerses 的节号 ${String(v)} 不在本幕 verses 里`);
  for (const v of cfg.end?.verses ?? []) if (!isV(v) || !env.actVerses.includes(v)) bad.push(`end.verses 的节号 ${String(v)} 不在本幕 verses 里`);
  // 沿路的出现次序：起点的节 → 点选的节 → 每段先 onGo 再 verses → 走完的节
  cfg.stops.forEach((st, i) => { if (st.pass) return; if (i > 0) seq.push(...(st.onGo ?? [])); seq.push(...(st.verses ?? [])); if (i === 0) seq.push(...(cfg.selectVerses ?? [])); });
  seq.push(...(cfg.end?.verses ?? []));
  seq.forEach((v, i) => { if (i > 0 && !(v > seq[i - 1]!)) bad.push(`经文必须沿路严格升序、不重复，却是 ${seq.join(',')}`); });
  if (cfg.end) { num('end.holdSec', cfg.end.holdSec, 0, 60); }
  // 相邻两站不能重合（走不动的零长度段）
  for (let k = 1; k < stations.length; k++) {
    const a = pos[stations[k - 1]!.i], b = pos[stations[k]!.i];
    if (a && b && Math.hypot(a.x - b.x, a.y - b.y) < 2) bad.push(`第 ${stations[k]!.i + 1} 站与上一站重合（零长度的一段路走不了）`);
  }
  return bad;
}

// ---------- 状态与小工具 ----------
const view = (ctx: ShellCtx) => ({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
const legOf = (s: ARouteState): Station => s.st[s.leg]!;
const resisting = (s: ARouteState): boolean => s.phase === 'walk' && !!legOf(s).stop.resist && !s.pulled;
function effHow(s: ARouteState): AHow { return s.pulled ? 'hold' : legOf(s).stop.how ?? s.cfg.how ?? 'along'; }
function speedOf(s: ARouteState, how: AHow): number {
  if (s.pulled) return s.cfg.pullSpeed ?? 0.8;
  return how === 'auto' || how === 'tap' ? s.cfg.autoSpeed ?? 1.2 : s.cfg.speed ?? 0.8;
}

/** 让某一节出现：已出现的不重复；还有更早的节没出现时不能抢先（外壳要求升序）。 */
function showVerse(ctx: ShellCtx, v: number, replay: boolean): void {
  if (ctx.verses.includes(v)) { if (replay) ctx.emit({ t: 'replay', n: v }); return; }
  if (!ctx.act.verses.includes(v)) return;
  if (ctx.act.verses.some((x) => x < v && !ctx.verses.includes(x))) return;
  ctx.reveal(v);
}

function follow(s: ARouteState, ctx: ShellCtx, rate = 2.6): void {
  if (s.phase === 'end' && s.cfg.end?.fit) return;
  const st = s.leg < s.st.length ? legOf(s).stop : s.st[s.st.length - 1]!.stop;
  const zoom = st.zoom ?? s.cfg.zoom;
  if (st.camera === 'stay') { ctx.camera.glideTo({ x: ctx.camera.x, y: ctx.camera.y, zoom }, rate); return; }
  const m = ctx.mover(s.cfg.lead);
  ctx.camera.glideTo({ x: m.x, y: m.y, zoom }, rate);
}

function refuse(s: ARouteState, ctx: ShellCtx): void {
  const leg = legOf(s);
  s.phase = 'refuse';
  s.until = s.t + (s.cfg.pause ?? 1);
  s.ptr = null; s.going = false; s.tp = s.wp; s.bump = 0;
  s.after = leg.stop.blocked ? 'finish' : 'walk';
  ctx.emit({ t: 'refuse', leg: s.leg, verse: leg.stop.refuse ?? null });
  if (leg.stop.refuse !== undefined) showVerse(ctx, leg.stop.refuse, true);
}

function finishRoute(s: ARouteState, ctx: ShellCtx): void {
  const end = s.cfg.end;
  if (!end) { s.finished = true; return; }
  s.phase = 'end';
  if (end.fit) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of s.pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    ctx.camera.glideTo(ctx.camera.fitGoal(x0, y0, x1, y1) as CameraGoal, 1.1);
  }
  s.endAt = s.t + (end.holdSec ?? 0);
  if (s.endAt <= s.t) completeEnd(s, ctx);
}
function completeEnd(s: ARouteState, ctx: ShellCtx): void {
  for (const v of s.cfg.end?.verses ?? []) showVerse(ctx, v, false);
  s.finished = true;
}

function afterPause(s: ARouteState, ctx: ShellCtx): void {
  if (s.after === 'finish') {
    if (s.leg < s.st.length) { s.lit[s.leg] = true; s.leg = s.st.length; }
    finishRoute(s, ctx);
  } else if (s.leg >= s.st.length) finishRoute(s, ctx);
  else s.phase = 'walk';
}

function arrive(s: ARouteState, ctx: ShellCtx): void {
  const leg = legOf(s), lead = ctx.mover(s.cfg.lead);
  const p = pointAlong(s.pts, leg.s);
  lead.snapTo(p.x, p.y);
  s.wp = s.tp = leg.s;
  s.lit[s.leg] = true;
  s.ptr = null; s.going = false; s.pulled = false; s.rT = 0; s.tries = 0; s.bump = 0; s.started = false;
  for (const v of leg.stop.onGo ?? []) showVerse(ctx, v, false);
  for (const v of leg.stop.verses ?? []) showVerse(ctx, v, false);
  ctx.emit({ t: 'stop', i: s.leg, name: leg.stop.name ?? null });
  ctx.vibrate(15);
  s.duskDur = leg.stop.dusk ?? 0;
  s.pauseFrom = s.t;
  s.leg++;
  s.after = 'walk';
  const wait = Math.max(leg.stop.dwell ?? 0, s.duskDur);
  if (wait > 0) { s.phase = 'dwell'; s.until = s.t + wait; } else afterPause(s, ctx);
}

const inside = (h: Hotspot, x: number, y: number, slack = 6) => x >= h.x - slack && x <= h.x + h.w + slack && y >= h.y - slack && y <= h.y + h.h + slack;
function stopSpot(id: string, x: number, y: number): Hotspot { return { id, x: Math.round(x - HIT / 2), y: Math.round(y - HIT / 2), w: HIT, h: HIT }; }

// ---------- 模板 ----------
export const routeTemplate: Template<ARouteConfig, ARouteState> = {
  id: 'A',
  init(ctx, cfg) {
    const bad = checkRouteConfig(cfg, {
      actVerses: ctx.act.verses, moverIds: ctx.act.movers.map((m) => m.id),
      site: (at) => { try { return ctx.site(at); } catch { return null; } },
    });
    if (bad.length) throw new Error(`模板 A（第 ${ctx.def.id} 章幕 ${ctx.act.id}）配置不合法：\n  ` + bad.join('\n  '));
    const pts: Pt[] = cfg.stops.map((st) => { const p = ctx.site(st.at); return [p.x, p.y] as const; });
    const { cum, len } = buildGeo(pts);
    const st: Station[] = [];
    cfg.stops.forEach((stop, i) => { if (!stop.pass) st.push({ i, s: cum[i]!, stop }); });
    const s: ARouteState = {
      kind: 'route', cfg, t: 0, pts, cum, len, st, leg: 1, wp: 0, tp: 0, phase: cfg.select ? 'select' : 'walk', until: 0, pauseFrom: 0, duskDur: 0, dark: 0,
      after: 'walk', started: false, lit: st.map((_, i) => i === 0), selected: !cfg.select, going: false, pulled: false, rT: 0, tries: 0, bump: 0, ptr: null, endAt: 0, finished: false,
    };
    ctx.mover(cfg.lead).snapTo(pts[0]![0], pts[0]![1]);
    ctx.camera.locked = true;
    for (const v of st[0]!.stop.verses ?? []) showVerse(ctx, v, false);
    follow(s, ctx, 1.6);
    return s;
  },

  update(s, dt, ctx) {
    s.t += dt;
    const lead = ctx.mover(s.cfg.lead);
    if (s.phase === 'walk') {
      const leg = legOf(s), prev = s.st[s.leg - 1]!, gate = leg.s;
      const how = effHow(s);
      if (!leg.stop.blocked) {
        let cap = lead.naturalSpeed(view(ctx)) * speedOf(s, how);
        if (leg.stop.minSec) cap = Math.min(cap, (gate - prev.s) / leg.stop.minSec);
        const res = resisting(s);
        if (res) {
          // 迟延：使不上力。手按着就累计，被顶出去的一点点又慢慢退回来
          if (s.ptr) s.rT += dt;
          s.bump = Math.max(0, s.bump - (BUMP_PX * 0.5 / ctx.camera.zoom) * dt);
          const r = leg.stop.resist!;
          if (s.rT >= r.sec || s.tries >= r.tries) { s.pulled = true; s.bump = 0; s.tp = s.wp; ctx.emit({ t: 'pull', leg: s.leg }); ctx.vibrate([20, 40, 20]); }
        }
        if (!s.started && !res && (how === 'auto' || s.going || (how === 'hold' && s.ptr) || s.tp > s.wp + 0.5)) {
          s.started = true;
          for (const v of leg.stop.onGo ?? []) showVerse(ctx, v, false);
        }
        if (!res) {
          if (how === 'auto' || (how === 'tap' && s.going) || (how === 'hold' && s.ptr)) s.tp = Math.min(gate, s.tp + cap * dt);
          s.tp = Math.max(s.wp, Math.min(gate, s.tp));
        }
        const goal = res ? pointAlong(s.pts, Math.min(gate, s.wp + s.bump)) : pointAlong(s.pts, s.tp);
        lead.chase(goal.x, goal.y, dt, cap, 6);
        if (!res) s.wp = Math.max(s.wp, projectWindow(s.pts, s.cum, lead.x, lead.y, s.wp, Math.min(gate, s.wp + cap * dt * 4 + 6)));
        const g = pointAlong(s.pts, gate);
        if (!res && s.tp >= gate - 1e-6 && Math.hypot(lead.x - g.x, lead.y - g.y) < ARRIVE) arrive(s, ctx);
      }
    } else if (s.phase === 'dwell' || s.phase === 'refuse') {
      if (s.t >= s.until) afterPause(s, ctx);
    } else if (s.phase === 'end') {
      if (!s.finished && s.t >= s.endAt) completeEnd(s, ctx);
    }
    s.dark = s.phase === 'dwell' && s.duskDur > 0 ? 0.55 * Math.sin(Math.PI * Math.max(0, Math.min(1, (s.t - s.pauseFrom) / s.duskDur))) : 0;
    follow(s, ctx);
  },

  pointer(s, ev: ShellPointer, ctx) {
    if (ev.kind === 'down') {
      if (s.phase === 'select') {
        const h = moverHotspots(ctx, [s.cfg.lead])[0]!;
        if (inside(h, ev.sx, ev.sy)) { s.selected = true; s.phase = 'walk'; ctx.vibrate(10); ctx.emit({ t: 'select' }); for (const v of s.cfg.selectVerses ?? []) showVerse(ctx, v, false); }
        return;
      }
      if (s.phase !== 'walk' || s.leg >= s.st.length) return;
      const how = effHow(s);
      if (legOf(s).stop.blocked) { if (how !== 'tap') refuse(s, ctx); else tapStation(s, ctx, ev); return; }
      if (how === 'tap') { tapStation(s, ctx, ev); return; }
      if (how === 'auto') return;
      s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy, at: s.t, back: 0, refused: false };
      return;
    }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind !== 'move') {
      if (ev.kind === 'up' && resisting(s) && s.t - p.at > 0.25) s.tries++;
      s.ptr = null;
      return;
    }
    const dx = ev.sx - p.sx, dy = ev.sy - p.sy;
    p.sx = ev.sx; p.sy = ev.sy;
    if (s.phase !== 'walk') return;
    const leg = legOf(s);
    if (leg.stop.blocked) { if (Math.hypot(dx, dy) > 0) refuse(s, ctx); return; }
    const u = pointAlong(s.pts, s.tp);
    const alongPx = dx * u.ux + dy * u.uy;
    if (alongPx < 0) p.back += -alongPx; else p.back = Math.max(0, p.back - alongPx);
    if (p.back >= REFUSE_BACK_PX && !p.refused) { p.refused = true; refuse(s, ctx); return; }
    if (alongPx <= 0) return;
    if (resisting(s)) s.bump = Math.min(BUMP_PX / ctx.camera.zoom, s.bump + alongPx / ctx.camera.zoom);
    else if (effHow(s) === 'along') s.tp = Math.max(s.wp, Math.min(leg.s, s.tp + (alongPx * 1.15) / ctx.camera.zoom));
  },

  done: (s) => s.finished,

  hotspots(s, ctx) {
    // 自动通关与 QA 要找的热点（stop / walk-from / walk-to）在整个「玩」的阶段都在：停留、静一下、走完停一停的时候也在
    // （只是点了没用），否则手势刚要点时本幕恰好做到「站住」，目标就消失了
    const out = moverHotspots(ctx, [s.cfg.lead]);
    const n = s.st.length, cam = ctx.camera;
    const done = s.leg >= n;
    const how = done ? s.st[n - 1]!.stop.how ?? s.cfg.how ?? 'along' : effHow(s);
    const clampX = (x: number) => Math.max(HIT / 2, Math.min(cam.vw - HIT / 2, x));
    const clampY = (y: number) => Math.max(HIT / 2, Math.min(cam.vh - HIT / 2, y));
    if (how === 'tap') {
      for (let k = Math.min(s.leg, n - 1); k < n; k++) {
        const p = pointAlong(s.pts, s.st[k]!.s), c = cam.toScreen(p.x, p.y);
        const seen = c.x >= 0 && c.y >= 0 && c.x <= cam.vw && c.y <= cam.vh;
        if (seen && !done) out.push(stopSpot(`stop-${k}`, c.x, c.y));
        // 别名 stop = 下一站（走完以后 = 最后一站）；看不见时贴到屏幕边上，方向对就行
        if (k === Math.min(s.leg, n - 1)) out.push(stopSpot('stop', clampX(c.x), clampY(c.y)));
      }
    } else if (how !== 'auto') {
      // 拖动的起终点（自动通关用）：沿当前这一段的方向，领头的人前后各 60 像素
      const m = ctx.mover(s.cfg.lead), c = cam.toScreen(m.x, m.y), d = pointAlong(s.pts, Math.min(s.len, s.tp));
      out.push(stopSpot('walk-from', c.x - d.ux * 60, c.y - d.uy * 60), stopSpot('walk-to', c.x + d.ux * 60, c.y + d.uy * 60));
    }
    return out;
  },

  hint(s, ctx): ShellHint | null {
    const H = (text: string): ShellHint => ({ text, button: null, chips: null, tone: 'normal' });
    if (s.phase === 'select') return H(ctx.act.hint.start);
    if (s.phase === 'walk') return H((s.leg < s.st.length ? legOf(s).stop.hint : undefined) ?? ctx.act.hint.start);
    return H(ctx.act.hint.busy ?? '');
  },

  drawUnder(s, layer) {
    const c = layer.ctx, cam = layer.cam;
    const stroke = (a: number, b: number, color: string, alpha: number, width: number, dash: [number, number] | null) => {
      if (b - a < 0.5) return;
      const pts = sub(s, a, b);
      withWorld(c, cam, () => {
        c.save();
        c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width / cam.zoom; c.lineCap = 'round'; c.lineJoin = 'round';
        c.setLineDash(dash ? [dash[0] / cam.zoom, dash[1] / cam.zoom] : []);
        if (dash) c.lineDashOffset = -(layer.time * 20) / cam.zoom;
        c.beginPath();
        pts.forEach((q, i) => (i === 0 ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1])));
        c.stroke();
        c.restore();
      });
    };
    const gold = layer.token('--gold-bright');
    // 走过的路（实线加粗）留在地图上；前面的路只画引导
    stroke(0, s.wp, gold, 0.95, 4.2, [9, 7]);
    const mode = s.cfg.ahead ?? 'leg';
    if (s.leg < s.st.length && mode !== 'none') {
      if (mode === 'all') stroke(s.wp, s.len, gold, 0.3, 2.4, [4, 9]);
      else stroke(s.wp, legOf(s).s, gold, 0.6, 3, [4, 9]);
    }
  },

  draw(s, layer, ctx) {
    const c = layer.ctx, cam = layer.cam;
    const gold = layer.token('--gold-bright');
    const pulse = 0.5 + 0.5 * Math.sin(layer.time * 3);
    s.st.forEach((st, i) => {
      const p = pointAlong(s.pts, st.s), sp = cam.toScreen(p.x, p.y);
      if (sp.x < -40 || sp.y < -40 || sp.x > cam.vw + 40 || sp.y > cam.vh + 40) return;
      const lit = s.lit[i]!, next = i === s.leg && s.phase !== 'end';
      if (!lit && !next && (st.stop.pass || s.cfg.names !== 'ahead')) return;
      c.save();
      c.strokeStyle = gold;
      c.globalAlpha = lit ? 0.95 : next ? 0.35 + 0.4 * pulse : 0.3;
      c.lineWidth = 2.2;
      c.beginPath(); c.arc(sp.x, sp.y, lit ? 7 : 11, 0, Math.PI * 2); c.stroke();
      c.restore();
      if (st.stop.name && (lit || s.cfg.names === 'ahead')) drawLabel(c, cam, st.stop.name, p.x, p.y, -16, lit ? 1 : 0.4);
    });
    if (s.phase === 'select' || s.phase === 'walk') { const m = ctx.mover(s.cfg.lead); drawHighlight(c, cam, m.x, m.y); }
    if (s.dark > 0) { c.save(); c.globalAlpha = s.dark; c.fillStyle = layer.token('--ch33-night-bg'); c.fillRect(0, 0, cam.vw, cam.vh); c.restore(); }
  },

  validate(s, ctx) {
    const bad: string[] = [];
    const fin = (n: string, v: number) => { if (!Number.isFinite(v)) bad.push(`${n} 不是有限数字：${v}`); };
    const n = s.st.length;
    if (!['select', 'walk', 'dwell', 'refuse', 'end'].includes(s.phase)) bad.push(`本幕不该出现阶段 ${s.phase}`);
    fin('t', s.t); fin('wp', s.wp); fin('tp', s.tp); fin('bump', s.bump); fin('dark', s.dark);
    if (s.t < 0) bad.push(`游戏时间为负：${s.t}`);
    if (!Number.isInteger(s.leg) || s.leg < 1 || s.leg > n) bad.push(`正去的站序号 ${s.leg} 不在 1–${n}`);
    if (s.wp < -1e-6 || s.wp > s.len + 1e-6) bad.push(`已走路程 ${s.wp} 超出整条路 [0, ${s.len}]`);
    if (s.tp < s.wp - 1e-6) bad.push(`目标路程 ${s.tp} 落在已走路程 ${s.wp} 之后（队伍要往回走）`);
    // 必须经过的站不能跳过：已走路程不能越过下一站，已到的站（只有已到的站）亮着
    const gate = s.leg < n ? s.st[s.leg]!.s : s.len;
    if (s.wp > gate + ARRIVE) bad.push(`已走路程 ${s.wp.toFixed(1)} 越过了还没到的下一站（${gate.toFixed(1)}），中间的站被跳过`);
    if (s.tp > gate + 1e-6) bad.push(`目标路程 ${s.tp.toFixed(1)} 越过了下一站 ${gate.toFixed(1)}`);
    s.st.forEach((st, i) => {
      if (i < s.leg && !s.lit[i]) bad.push(`第 ${st.i + 1} 站已经走过，却没有亮`);
      if (i >= s.leg && s.lit[i]) bad.push(`第 ${st.i + 1} 站还没到，却已经亮了`);
    });
    if (s.wp < (s.st[Math.max(0, s.leg - 1)]?.s ?? 0) - ARRIVE) bad.push('已走路程落在上一站之前（队伍倒退了）');
    // 经文：还没到的站，它的节不能先出现（做不到时抢先出现的 refuse 节除外）
    const early = new Set(s.cfg.stops.map((x) => x.refuse).filter((v): v is number => v !== undefined));
    s.st.forEach((st, i) => {
      if (s.lit[i]) return;
      for (const v of st.stop.verses ?? []) if (ctx.verses.includes(v) && !early.has(v)) bad.push(`第 ${v} 节在第 ${st.i + 1} 站还没到时就出现了`);
      if (!(i === s.leg && s.started)) for (const v of st.stop.onGo ?? []) if (ctx.verses.includes(v) && !early.has(v)) bad.push(`第 ${v} 节在去第 ${st.i + 1} 站还没出发时就出现了`);
    });
    const endVs = s.cfg.end?.verses ?? [];
    if (!s.finished) for (const v of endVs) if (ctx.verses.includes(v) && !early.has(v)) bad.push(`第 ${v} 节在走完以前就出现了`);
    if (s.finished) {
      if (s.leg !== n) bad.push(`标记为做完，却还有 ${n - s.leg} 站没到`);
      if (!s.lit.every(Boolean)) bad.push('标记为做完，却有站没亮');
      for (const v of endVs) if (!ctx.verses.includes(v)) bad.push(`做完了，结尾的第 ${v} 节还没出现`);
    }
    if (s.phase === 'end' && s.leg !== n) bad.push('进了「走完」阶段，却还有站没到');
    if (s.phase === 'select' && s.selected) bad.push('还在等点选队伍，却记着已选');
    if (s.phase !== 'walk' && s.phase !== 'select' && s.ptr) bad.push(`阶段 ${s.phase} 不该还有手指记录（指针 ${s.ptr.id}）`);
    if (s.phase !== 'walk' && s.going) bad.push(`阶段 ${s.phase} 不该还在自己往前走`);
    if (s.dark < -1e-6 || s.dark > 1 + 1e-6) bad.push(`天色暗度 ${s.dark} 不在 [0, 1]`);
    if ((s.phase === 'dwell' || s.phase === 'refuse') && s.until > s.t + 70) bad.push(`计时排在 ${(s.until - s.t).toFixed(0)} 秒以后（异常远）`);
    if (s.phase === 'walk' && s.leg < n && s.st[s.leg]!.stop.blocked && Math.abs(s.wp - s.st[s.leg - 1]!.s) > 1) bad.push('去不了的站前，队伍不该有位移');
    return bad;
  },

  snapshot: (s) => ({
    kind: 'route', phase: s.phase, t: s.t, leg: s.leg, wp: s.wp, tp: s.tp, len: s.len, stations: s.st.map((x) => x.s), lit: [...s.lit],
    selected: s.selected, started: s.started, going: s.going, pulled: s.pulled, dark: s.dark, finished: s.finished, pointer: s.ptr ? s.ptr.id : null,
  }),
};

function tapStation(s: ARouteState, ctx: ShellCtx, ev: ShellPointer): void {
  for (const h of routeTemplate.hotspots(s, ctx)) {
    if (!(h.id.startsWith('stop-') || h.id === 'stop') || !inside(h, ev.sx, ev.sy)) continue;
    const k = h.id === 'stop' ? s.leg : Number(h.id.slice(5));
    if (k === s.leg) { if (!legOf(s).stop.blocked) { s.going = true; ctx.emit({ t: 'go', i: k }); } else refuse(s, ctx); }
    else if (k > s.leg) refuse(s, ctx);
    return;
  }
}
