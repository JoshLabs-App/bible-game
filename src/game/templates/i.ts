/**
 * 模板 I「梦与举目」：镜头与光是主角，玩家看，或者用手把眼睛转向四方。三种做法（config.mode）：
 *  - witness 看着：镜头锁定，一串按时间排的节拍（镜头滑动、经文出现、牧群换算、某个会动的东西沿站点一段一段走），罗得举目（创 13:10–13）；
 *  - quad    转向四方：先暗，玩家拖地图向东西南北各看一次，看过的方向亮起；四向齐了才出经文（创 13:14–15）；
 *  - dust    铺满：画面里的尘沙慢慢铺满，只看不数（创 13:16）。
 *  - vision  梦与异象（第 9、28、40、1 章等）：叠层往上划升起，一串步骤（往上划 / 按住 / 自己展开 / 静一下 / 逐个点 / 读完点一下 / 举目停留），经文挂在步骤上，做完才出；
 *    逻辑在 i/vision.ts、配置与检查在 i/visionConfig.ts、画法在 i/visionDraw.ts；配置字段见 docs/templates/i.md。只看不造：没有人形、使者、翅膀，也没有声音。
 * 节拍、镜头、雾与亮区、提示语都在章数据 config 里；画法在 engine/shell/overlays.ts / garden.ts。数值与第 13 章样板逐字相同。
 * 后面的章（创 15 的星、28 的梯子、37 的梦……）复用：witness 换节拍与路线，quad 换中心与方向，dust 换时长。
 */
import type { At } from '../../data/chapters/types';
import type { CameraGoal } from '../../engine/shell/camera';
import { drawGarden } from '../../engine/shell/garden';
import { drawGiven, drawTrails, type TrailDraw } from '../../engine/shell/overlays';
import { drawDust, Fog } from '../../engine/shell/overlaysFx';
import { regionGeo } from '../shell/regionGeo';
import type { ShellCtx, ShellHint, ShellPointer, Template } from '../shell/types';
import { moverHotspots, pointHotspot, Timers } from './shared';
import { hintVision, hotspotsVision, initVision, pointerVision, snapshotVision, updateVision, validateVision, type VState } from './i/vision';
import type { IVision } from './i/visionConfig';
import { drawVision } from './i/visionDraw';

export type { IVision, VItem, VMark, VScene, VStage } from './i/visionConfig';

interface CamBeat { at: At; zoom: number; sec: number }
export interface IBeat {
  at: number;
  verse?: number;
  glide?: CamBeat;
  /** 牧群偏移换算改成这个数（每精灵像素 = 多少世界单位）。 */
  herdUnit?: number;
  /** 从这一刻起雾慢慢加深 / 平原慢慢亮起。 */
  fogStart?: boolean;
  /** 开始走第几段路（trek.durs[leg] 秒）。 */
  leg?: number;
}
export interface IDir { id: string; label: string; from: number; to: number }

export interface IConfig {
  mode: 'witness' | 'quad' | 'dust' | 'vision';
  hint?: string;
  // ---- vision ----
  vision?: IVision;
  // ---- witness ----
  beats?: IBeat[];
  /** 沿站点一段一段走的会动的东西，与它走时镜头的跟法（镜头中心 = 它的位置往下 camDy，缩放 camZoom）。 */
  trek?: { mover: string; route: string[]; durs: number[]; camDy: number; camZoom: number };
  doneAt?: number;
  /** 平原亮起（雾 + 园子）。 */
  plainLight?: { darkMax: number; fadeSec: number; startFog: number };
  /** 上一幕交出的标记还停在这个人头上，到 fadeAt 秒开始淡出。 */
  carryGiven?: { mover: string; label: string; fadeAt: number; fadeSec: number };
  // ---- quad ----
  center?: At;
  dist?: number;
  glow?: At;
  glowR?: number;
  dirs?: IDir[];
  dark?: number;
  litSec?: number;
  /** 开场镜头滑向的落点（章数据 camera 给起点）。 */
  intro?: CamBeat;
  settle?: { glide: CamBeat; verses: { verse: number; after: number }[] };
  // ---- dust ----
  dustSec?: number;
  verse?: { verse: number; after: number };
  /** 拖动演示点（自动通关与 QA 用）：屏幕中心偏移。 */
  pan?: { c: [number, number]; dx: number; dy: number };
  next?: { at: At; zoom: number }[];
}

interface Ptr { id: number; kind: 'pan' | 'lock'; sx: number; sy: number }

export interface IState {
  cfg: IConfig;
  step: 'look' | 'quad' | 'quad_done' | 'dust' | 'vision';
  t: number;
  timers: Timers;
  fog: number;
  plainLit: number;
  dirLit: Record<string, number>;
  dirSeen: Record<string, boolean>;
  dust: number;
  finished: boolean;
  panTouched: boolean;
  lastLockTry: number;
  ptr: Ptr | null;
  trail: TrailDraw | null;
  route: (readonly [number, number])[];
  cum: number[];
  fogLayer: Fog | null;
  goals: CameraGoal[] | null;
  /** vision 做法的状态（其余做法为 null）。 */
  vis: VState | null;
}

const lineLen = (a: readonly [number, number], b: readonly [number, number]): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const goal = (ctx: ShellCtx, b: CamBeat): CameraGoal => { const p = ctx.site(b.at); return { x: p.x, y: p.y, zoom: b.zoom }; };

/** 一段路的进度曲线：起步和收步各有 0.55 秒的缓动，中间匀速（脚步按走过的距离迈，不滑步）。 */
function frac(t: number, T: number): number {
  const RAMP = 0.55;
  const v = 1 / (T - RAMP);
  if (t < RAMP) return (0.5 * v * t * t) / RAMP;
  if (t < T - RAMP) return v * (t - RAMP / 2);
  const r = T - t;
  return 1 - (0.5 * v * r * r) / RAMP;
}

function startLeg(s: IState, i: number, dur: number, ctx: ShellCtx): void {
  const trek = s.cfg.trek!;
  const m = ctx.mover(trek.mover);
  const a = s.route[i]!, b = s.route[i + 1]!;
  const start = s.t;
  const base = s.cum[i]!;
  const seg = lineLen(a, b);
  s.trail ??= { pts: s.route, len: 0, kind: 'lot' };
  ctx.emit({ t: 'leg', i });
  const follow = () => ctx.camera.glideTo({ x: m.x, y: m.y + trek.camDy, zoom: trek.camZoom }, 1.4);
  const tick = (): void => {
    const k = Math.min(1, Math.max(0, (s.t - start) / dur));
    const e = k >= 1 ? 1 : frac(s.t - start, dur);
    m.x = a[0] + (b[0] - a[0]) * e;
    m.y = a[1] + (b[1] - a[1]) * e;
    s.trail!.len = Math.max(s.trail!.len, base + seg * e);
    follow();
    if (k < 1) s.timers.list.push({ at: s.t + 0.016, fn: tick });
    // 走完以后镜头尽快停稳（路程是公里级，慢慢收尾会拖到演完还在动）
    else ctx.camera.glideTo({ x: m.x, y: m.y + trek.camDy, zoom: trek.camZoom }, 3.5);
  };
  tick();
}

function runBeat(s: IState, b: IBeat, ctx: ShellCtx): void {
  if (b.glide) ctx.camera.glideTo(goal(ctx, b.glide), b.glide.sec);
  if (b.fogStart) s.fog = s.cfg.plainLight?.startFog ?? 0.01;
  if (b.herdUnit !== undefined) { for (const id of ctx.act.herds?.map((h) => h.id) ?? []) ctx.herd(id).unit = b.herdUnit; }
  if (b.verse !== undefined) ctx.reveal(b.verse);
  if (b.leg !== undefined) startLeg(s, b.leg, s.cfg.trek!.durs[b.leg]!, ctx);
}

export const templateI: Template<IConfig, IState> = {
  id: 'I',
  init(ctx, cfg) {
    const s: IState = {
      cfg, step: cfg.mode === 'witness' ? 'look' : cfg.mode === 'quad' ? 'quad' : cfg.mode === 'vision' ? 'vision' : 'dust', t: 0, timers: new Timers(),
      fog: 0, plainLit: 0, dirLit: {}, dirSeen: {}, dust: 0, finished: false, panTouched: false, lastLockTry: -9, ptr: null,
      trail: null, route: [], cum: [0], fogLayer: null, goals: null, vis: null,
    };
    if (cfg.mode === 'vision') { s.vis = initVision(ctx, cfg.vision!); return s; }
    for (const d of cfg.dirs ?? []) { s.dirLit[d.id] = 0; s.dirSeen[d.id] = false; }
    if (cfg.trek) {
      s.route = cfg.trek.route.map((id) => { const p = ctx.site(id); return [p.x, p.y] as const; });
      for (let i = 1; i < s.route.length; i++) s.cum.push(s.cum[i - 1]! + lineLen(s.route[i - 1]!, s.route[i]!));
    }
    if (cfg.mode === 'witness') {
      ctx.camera.locked = true;
      for (const b of cfg.beats ?? []) { if (b.at <= 0) runBeat(s, b, ctx); else s.timers.after(0, b.at, () => runBeat(s, b, ctx)); }
      s.timers.after(0, cfg.doneAt ?? 25.5, () => { s.finished = true; });
    } else if (cfg.mode === 'quad') {
      // 章数据的 camera 给起点（近一点），这里滑到立足点的远景
      if (cfg.intro) ctx.camera.glideTo(goal(ctx, cfg.intro), cfg.intro.sec);
    } else {
      ctx.camera.locked = true;
      if (cfg.verse) s.timers.after(0, cfg.verse.after, () => ctx.reveal(cfg.verse!.verse));
    }
    if (cfg.mode === 'witness' || cfg.mode === 'quad') s.fogLayer = new Fog();
    return s;
  },

  update(s, dt, ctx) {
    if (s.vis) { s.t += dt; updateVision(s.vis, dt, ctx); return; }
    s.t += dt;
    s.timers.run(s.t);
    const cfg = s.cfg;
    if (cfg.mode === 'witness') {
      if (s.fog > 0) s.fog = Math.min(1, s.fog + dt / (cfg.plainLight?.fadeSec ?? 5.5));
      s.plainLit = s.fog;
    } else if (cfg.mode === 'quad') updateQuad(s, dt, ctx);
    else {
      s.dust = Math.min(1, s.dust + dt / (cfg.dustSec ?? 4.2));
      if (s.dust >= 1) s.finished = true;
    }
  },

  pointer(s, ev: ShellPointer, ctx) {
    if (s.vis) { pointerVision(s.vis, ev, ctx); return; }
    if (ev.kind === 'down') {
      s.ptr = { id: ev.id, kind: s.cfg.mode === 'quad' && s.step === 'quad' ? 'pan' : 'lock', sx: ev.sx, sy: ev.sy };
      // 镜头锁着时想拖：计一次（界面提示条抖一下）
      if (s.cfg.mode === 'witness') ctx.lockTry();
      return;
    }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind !== 'move') { s.ptr = null; return; }
    const dx = ev.sx - p.sx, dy = ev.sy - p.sy;
    if (p.kind === 'pan') {
      if (Math.abs(dx) + Math.abs(dy) > 0) s.panTouched = true;
      ctx.camera.panByScreen(dx, dy);
    } else if (s.cfg.mode === 'witness' && Math.hypot(dx, dy) > 6) {
      // 想拖却拖不动：提示条抖一下（最多每半秒一次，免得一直抖）
      if (s.t - s.lastLockTry > 0.5) { ctx.lockTry(); s.lastLockTry = s.t; }
      p.sx = ev.sx; p.sy = ev.sy;
      return;
    }
    p.sx = ev.sx; p.sy = ev.sy;
  },

  done(s) {
    if (s.vis) return s.vis.finished;
    if (s.cfg.mode === 'quad') return s.step === 'quad_done' && s.finished;
    return s.finished;
  },

  hotspots(s, ctx) {
    if (s.vis) return hotspotsVision(s.vis, ctx);
    const ids = ctx.act.movers.filter((m) => m.species === 'patriarch' || m.species === 'lot').map((m) => m.id);
    const out = moverHotspots(ctx, ids);
    if (s.cfg.mode === 'quad' && s.step === 'quad' && s.cfg.pan) {
      // 拖动的起终点（自动通关用）：屏幕中心与东西南北四个落点
      const cam = ctx.camera, p = s.cfg.pan;
      const cx = cam.vw * p.c[0], cy = cam.vh * p.c[1];
      out.push(pointHotspot('pan-c', cx, cy), pointHotspot('pan-w', cx - p.dx, cy), pointHotspot('pan-e', cx + p.dx, cy), pointHotspot('pan-n', cx, cy - p.dy), pointHotspot('pan-s', cx, cy + p.dy));
    }
    return out;
  },

  hint(s): ShellHint | null {
    if (s.vis) return hintVision(s.vis);
    const cfg = s.cfg;
    if (cfg.mode === 'witness') return { text: cfg.hint ?? '', button: null, chips: null, tone: 'locked' };
    if (cfg.mode === 'quad') {
      if (s.step !== 'quad') return null;
      return { text: cfg.hint ?? '', button: null, tone: 'normal', chips: (cfg.dirs ?? []).map((d) => ({ label: d.label, on: !!s.dirSeen[d.id] })) };
    }
    return null;
  },

  drawUnder(s, layer, ctx) {
    if (s.vis) return;
    const cam = layer.cam;
    if (s.trail) drawTrails(layer.ctx, cam, [s.trail]);
    if (s.cfg.plainLight) drawGarden(layer.ctx, cam, s.plainLit, layer.time);
    void ctx;
  },

  drawMid(s, layer, ctx) {
    if (s.vis) return;
    const cam = layer.cam, cfg = s.cfg;
    if (!s.fogLayer) return;
    if (cfg.mode === 'witness' && cfg.plainLight) {
      s.fogLayer.draw(layer.ctx, cam, { dark: s.fog * cfg.plainLight.darkMax, plain: regionGeo(ctx.def.region).plain });
    } else if (cfg.mode === 'quad') {
      const lit = Object.values(s.dirLit).reduce((a, b) => a + b, 0);
      if (lit >= (cfg.dirs?.length ?? 4) - 0.001) return;
      const g = ctx.site(cfg.glow!);
      s.fogLayer.draw(layer.ctx, cam, { dark: cfg.dark ?? 0.6, quad: { cx: g.x, cy: g.y, glowR: cfg.glowR ?? 1080, sectors: cfg.dirs ?? [], lit: s.dirLit } });
    }
  },

  draw(s, layer, ctx) {
    if (s.vis) { drawVision(s.vis, layer, ctx); return; }
    const cfg = s.cfg;
    if (cfg.carryGiven) {
      const c = cfg.carryGiven;
      const m = ctx.mover(c.mover);
      const alpha = Math.max(0, Math.min(1, (c.fadeAt + c.fadeSec - s.t) / c.fadeSec));
      drawGiven(layer.ctx, layer.cam, layer.cam.toScreen(m.x, m.y), 99, alpha, c.label);
    }
    if (cfg.mode === 'dust') drawDust(layer.ctx, layer.cam, s.dust, layer.time);
  },

  prewarm(s, ctx) {
    if (!s.cfg.next) return [];
    return (s.goals ??= s.cfg.next.map((n) => { const p = ctx.site(n.at); return { x: p.x, y: p.y, zoom: n.zoom }; }));
  },

  validate(s, ctx) {
    if (s.vis) return validateVision(s.vis, ctx);
    const bad: string[] = [];
    const fin = (n: string, v: number) => { if (!Number.isFinite(v)) bad.push(`${n} 不是有限数字：${v}`); };
    const range = (n: string, v: number, lo: number, hi: number) => { fin(n, v); if (Number.isFinite(v) && (v < lo - 1e-6 || v > hi + 1e-6)) bad.push(`${n}=${v} 超出 [${lo}, ${hi}]`); };
    const okSteps = s.cfg.mode === 'witness' ? ['look'] : s.cfg.mode === 'quad' ? ['quad', 'quad_done'] : ['dust'];
    if (!okSteps.includes(s.step)) bad.push(`本幕不该出现步骤 ${s.step}`);
    fin('time', s.t); if (s.t < 0) bad.push(`游戏时间为负：${s.t}`);
    range('fog', s.fog, 0, 1); range('plainLit', s.plainLit, 0, 1); range('dust', s.dust, 0, 1);
    for (const d of s.cfg.dirs ?? []) {
      range(`dirLit.${d.id}`, s.dirLit[d.id] ?? 0, 0, 1);
      if ((s.dirLit[d.id] ?? 0) > 0 && !s.dirSeen[d.id]) bad.push(`方向 ${d.id} 亮了却没记看过`);
    }
    if (s.step === 'quad_done' && (s.cfg.dirs ?? []).some((d) => !s.dirSeen[d.id])) bad.push('四向没看完就进了 quad_done');
    if (s.cfg.mode === 'witness' && !ctx.camera.locked && !s.finished) bad.push('罗得举目期间镜头应锁定');
    if (s.trail) { fin('trail.len', s.trail.len); if (s.trail.len < 0) bad.push('路迹长度为负'); }
    for (const t of s.timers.list) { if (!Number.isFinite(t.at)) bad.push(`计时器时间不是有限数字：${t.at}`); else if (t.at > s.t + 120) bad.push(`计时器排在 ${(t.at - s.t).toFixed(0)} 秒以后（异常远）`); }
    return bad;
  },

  snapshot: (s) => s.vis ? snapshotVision(s.vis) : ({ step: s.step, t: s.t, fog: s.fog, plainLit: s.plainLit, dirLit: { ...s.dirLit }, dirSeen: { ...s.dirSeen }, dust: s.dust, pointer: s.ptr ? s.ptr.id : null, timers: s.timers.list.map((x) => x.at) }),
};

function updateQuad(s: IState, dt: number, ctx: ShellCtx): void {
  const cfg = s.cfg;
  if (s.step === 'quad') {
    const c = ctx.camera;
    const b = ctx.site(cfg.center!);
    const dx = c.x - b.x, dy = c.y - b.y, D = cfg.dist ?? 750;
    // 超宽屏上镜头根本拖不到 25 公里外（屏幕比能走的范围还宽）：拖到镜头的尽头也算「看过」（玩家得真的拖过一次）
    const r = c.range(), T = s.panTouched ? 1.5 : -1;
    const hit: Record<string, boolean> = {
      e: dx > D || (T > 0 && c.x >= r.x1 - T), w: dx < -D || (T > 0 && c.x <= r.x0 + T),
      s: dy > D || (T > 0 && c.y >= r.y1 - T), n: dy < -D || (T > 0 && c.y <= r.y0 + T),
    };
    const dirs = cfg.dirs ?? [];
    dirs.forEach((d, i) => {
      if (hit[d.id] && !s.dirSeen[d.id]) {
        s.dirSeen[d.id] = true; ctx.vibrate(14);
        ctx.emit({ t: 'dir', dir: i, all: dirs.every((q) => s.dirSeen[q.id]) });
      }
    });
    let all = true;
    for (const d of dirs) {
      if (s.dirSeen[d.id]) s.dirLit[d.id] = Math.min(1, (s.dirLit[d.id] ?? 0) + dt / (cfg.litSec ?? 1.3));
      if ((s.dirLit[d.id] ?? 0) < 1) all = false;
    }
    if (all) {
      s.step = 'quad_done';
      c.locked = true;
      const st = cfg.settle!;
      c.glideTo(goal(ctx, st.glide), st.glide.sec);
      const last = st.verses[st.verses.length - 1]!.verse;
      for (const v of st.verses) {
        if (v.after <= 0) { ctx.reveal(v.verse); if (v.verse === last) s.finished = true; }
        else s.timers.after(s.t, v.after, () => { ctx.reveal(v.verse); if (v.verse === last) s.finished = true; });
      }
    }
  }
}
