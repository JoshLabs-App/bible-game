/**
 * 「扛着拖」的重物（先挑标记）：第 13 章幕 3「让出」的手感，由旧 d.ts 原样搬来并泛化到任意位置（会动的东西或站点）。
 * 让出（mode: 'give'）与分步里的 carry 步骤共用这一份：手感数值在 ../dGive.ts（不改）。
 * 在原手感上多了一条「摸到边」：reach < 1 时标记拖到那个比例就被拉住，累计一会儿手指还往前，就缓缓退回（回弹），
 * 一次尝试用掉；reach 为 0 = 一点也拖不动。不弹提示、不扣分。
 */
import { drawGiven, drawMarker, drawTargetRing } from '../../../engine/shell/overlays';
import type { DrawLayer, Hotspot, ShellCtx, ShellPointer } from '../../shell/types';
import { BACK_SEC, DELIVER_R, FINGER_ON_LOT, GIVE_MIN_SEC, giveProgress, giveSpeedCap, giveTarget, stepToward } from '../dGive';
import { bodyUp, spotWorld, spotScreen, type Pt } from './spot';
import type { DSpot } from './types';

export const MARKER_HIT = 34;
/** 拖到边以后，手指还往前多久（秒）才回弹。 */
const EDGE_PUSH_SEC = 0.35;

type Mode = 'home' | 'drag' | 'back' | 'given';
export interface Marker {
  mode: Mode; x: number; y: number; fromX: number; fromY: number; t: number; strain: number;
  finger: Pt | null; held: number; gaveAfter: number; landT: number;
}
interface Ptr { id: number; kind: 'marker' | 'idle'; gx: number; gy: number; fx: number; fy: number; still: number }

export interface GiveSpec {
  from: DSpot;
  to: DSpot;
  homeUp: number;
  label: string;
  givenLabel: string;
  /** 每次尝试最多能拖到全程的几成；不写 = 能拖到。 */
  reach?: number[];
}
export interface GiveHooks {
  onGrab(): void;
  onDeliver(): void;
  /** 摸到边回弹了：第几次、是不是最后一次。 */
  onBounce(attempt: number, last: boolean): void;
}

export class GiveMachine {
  marker: Marker;
  ptr: Ptr | null = null;
  attempts = 0;
  private lastStrainBand = 0;
  private edgeT = 0;
  /** 本机器是否还接受输入（做完 / 用尽尝试以后关掉）。 */
  open = true;

  constructor(readonly spec: GiveSpec, private hooks: GiveHooks, ctx: ShellCtx) {
    const h = this.home(ctx);
    this.marker = { mode: 'home', x: h.x, y: h.y, fromX: 0, fromY: 0, t: 0, strain: 0, finger: null, held: 0, gaveAfter: 0, landT: -1 };
  }

  get delivered(): boolean { return this.marker.mode === 'given'; }
  private allowed(): number { const r = this.spec.reach; return r ? (r[Math.min(this.attempts, r.length - 1)] ?? 1) : 1; }

  home(ctx: ShellCtx): Pt { const g = spotWorld(ctx, this.spec.from); return { x: g.x, y: g.y - this.spec.homeUp }; }
  chest(ctx: ShellCtx): Pt { const p = spotScreen(ctx, this.spec.to); return { x: p.x, y: p.y - bodyUp(ctx, this.spec.to) }; }
  fingerOnTarget(ctx: ShellCtx): boolean {
    const p = this.ptr;
    if (!p || p.kind !== 'marker') return false;
    const L = this.chest(ctx);
    return Math.hypot(p.fx - L.x, p.fy - L.y) <= FINGER_ON_LOT * ctx.camera.viewScale;
  }

  private placeGiven(ctx: ShellCtx): void {
    const r = spotWorld(ctx, this.spec.to);
    this.marker.x = r.x;
    this.marker.y = r.y - (60 * ctx.camera.sprite) / ctx.camera.zoom;
  }

  private deliver(ctx: ShellCtx): void {
    const m = this.marker;
    m.mode = 'given'; m.gaveAfter = m.held; m.t = 0; m.strain = 0; m.finger = null; m.landT = 0;
    this.ptr = null;
    this.placeGiven(ctx);
    ctx.vibrate([30, 40, 14]); // 落地的触感：一记重的、一记轻的
    ctx.emit({ t: 'give' });
    this.hooks.onDeliver();
  }

  private bounce(ctx: ShellCtx): void {
    const m = this.marker;
    m.mode = 'back'; m.fromX = m.x; m.fromY = m.y; m.t = 0; m.finger = null; m.strain = 1;
    if (this.ptr) this.ptr.kind = 'idle';
    this.edgeT = 0;
    this.attempts++;
    ctx.vibrate(10);
    ctx.emit({ t: 'drop' });
    const r = this.spec.reach;
    this.hooks.onBounce(this.attempts, !!r && this.attempts >= r.length);
  }

  /** 每帧：标记朝「手指对应的落点」走，速度封顶、越近越沉；标记本身走到接收者身上、且按住够久才交出。 */
  private dragStep(dt: number, ctx: ShellCtx): void {
    const p = this.ptr;
    if (!p || p.kind !== 'marker') return;
    const m = this.marker, cam = ctx.camera;
    const hw = this.home(ctx), H = cam.toScreen(hw.x, hw.y);
    const L = this.chest(ctx);
    const f = { x: p.fx, y: p.fy };
    p.still += dt;
    const tg = giveTarget(H, L, f, p.still);
    const M0 = cam.toScreen(m.x, m.y);
    const prog = giveProgress(H, L, M0);
    let M = stepToward(M0, tg, giveSpeedCap(H, L, prog), dt);
    const allowed = this.allowed();
    let atEdge = false;
    if (allowed < 0.999) {
      const pr = giveProgress(H, L, M);
      if (pr > allowed) { const k = pr - allowed; M = { x: M.x - (L.x - H.x) * k, y: M.y - (L.y - H.y) * k }; }
      atEdge = giveProgress(H, L, M) >= allowed - 0.01 && giveProgress(H, L, f) > allowed + 0.08;
    }
    const w = cam.toWorld(M.x, M.y);
    m.x = w.x; m.y = w.y;
    m.held += dt;
    m.finger = f;
    const Ld = Math.max(60, Math.hypot(L.x - H.x, L.y - H.y));
    const tension = Math.min(1, Math.hypot(f.x - M.x, f.y - M.y) / (0.5 * Ld));
    m.strain = Math.min(1, Math.max(giveProgress(H, L, M), tension * 0.9));
    const band = Math.floor(m.strain * 4);
    if (band > this.lastStrainBand) ctx.vibrate(6 + band * 3);
    this.lastStrainBand = band;
    if (allowed < 0.999) {
      this.edgeT = atEdge ? this.edgeT + dt : 0;
      if (this.edgeT >= EDGE_PUSH_SEC) this.bounce(ctx);
      return;
    }
    if (Math.hypot(M.x - L.x, M.y - L.y) < DELIVER_R * cam.viewScale && m.held >= GIVE_MIN_SEC) this.deliver(ctx);
  }

  update(dt: number, ctx: ShellCtx): void {
    const m = this.marker;
    if (m.landT >= 0 && m.landT < 90) m.landT += dt;
    if (m.mode === 'drag') { this.dragStep(dt, ctx); return; }
    if (m.mode === 'back') {
      // 太早松手 / 摸到边：缓缓退回，不弹任何失败提示
      m.t = Math.min(1, m.t + dt / BACK_SEC);
      const e = m.t * m.t * (3 - 2 * m.t);
      const h = this.home(ctx);
      m.x = m.fromX + (h.x - m.fromX) * e;
      m.y = m.fromY + (h.y - m.fromY) * e;
      m.strain = Math.max(0, m.strain * (1 - m.t));
      if (m.t >= 1) { m.mode = 'home'; m.strain = 0; m.finger = null; }
    } else if (m.mode === 'given') this.placeGiven(ctx);
    else if (m.mode === 'home') { const h = this.home(ctx); m.x = h.x; m.y = h.y; }
  }

  pointer(ev: ShellPointer, ctx: ShellCtx): void {
    const m = this.marker;
    if (ev.kind === 'down') {
      let p: Ptr = { id: ev.id, kind: 'idle', gx: 0, gy: 0, fx: 0, fy: 0, still: 0 };
      if (this.open && !this.delivered && (m.mode === 'home' || m.mode === 'back')) {
        const sc = ctx.camera.toScreen(m.x, m.y);
        if (Math.hypot(ev.sx - sc.x, ev.sy - sc.y) <= MARKER_HIT + 6) {
          p = { id: ev.id, kind: 'marker', gx: ev.sx - sc.x, gy: ev.sy - sc.y, fx: sc.x, fy: sc.y, still: 0 };
          m.mode = 'drag'; m.held = 0; m.gaveAfter = 0;
          this.lastStrainBand = 0; this.edgeT = 0;
          ctx.vibrate(8);
          ctx.emit({ t: 'grab' });
          this.hooks.onGrab();
        }
      }
      this.ptr = p;
    } else if (ev.kind === 'move') {
      const p = this.ptr;
      if (!p || p.id !== ev.id || p.kind !== 'marker') return;
      const nx = ev.sx - p.gx, ny = ev.sy - p.gy; // 手指（去掉按下时的偏移）；标记自己在 update 里慢慢走
      if (Math.hypot(nx - p.fx, ny - p.fy) >= 2) p.still = 0; // 手指真的动了：重新计「停住多久」
      p.fx = nx; p.fy = ny;
    } else {
      const p = this.ptr;
      if (!p || p.id !== ev.id) return;
      this.ptr = null;
      if (p.kind === 'marker' && m.mode === 'drag') {
        m.mode = 'back'; m.fromX = m.x; m.fromY = m.y; m.t = 0; m.finger = null;
        ctx.vibrate(4);
        ctx.emit({ t: 'drop' });
      }
    }
  }

  hotspot(ctx: ShellCtx, id = 'marker'): Hotspot {
    const p = ctx.camera.toScreen(this.marker.x, this.marker.y);
    return { id, x: Math.round(p.x - MARKER_HIT), y: Math.round(p.y - MARKER_HIT), w: MARKER_HIT * 2, h: MARKER_HIT * 2 };
  }

  draw(layer: DrawLayer, ctx: ShellCtx, visible: boolean): void {
    const cam = layer.cam, m = this.marker;
    if (m.mode === 'given') {
      const r = spotScreen(ctx, this.spec.to);
      drawGiven(layer.ctx, cam, r, m.landT, 1, this.spec.givenLabel);
      return;
    }
    if (!visible) return;
    const hand = spotScreen(ctx, this.spec.from); hand.y -= 70 * cam.sprite;
    drawMarker(layer.ctx, cam, m, hand, this.spec.label, layer.time);
    if (this.open) { const r = spotWorld(ctx, this.spec.to); drawTargetRing(layer.ctx, cam, r.x, r.y, layer.time); }
  }

  validate(ctx: ShellCtx): string[] {
    const bad: string[] = [];
    const m = this.marker;
    const fin = (n: string, v: number) => { if (!Number.isFinite(v)) bad.push(`${n} 不是有限数字：${v}`); };
    if (!['home', 'drag', 'back', 'given'].includes(m.mode)) bad.push(`标记状态 ${m.mode} 不合法`);
    fin('marker.x', m.x); fin('marker.y', m.y); fin('marker.strain', m.strain); fin('marker.held', m.held);
    if (m.strain < -1e-6 || m.strain > 1 + 1e-6) bad.push(`marker.strain=${m.strain} 超出 [0, 1]`);
    if (m.held < 0) bad.push(`marker.held 为负：${m.held}`);
    if (m.mode === 'drag' && !(this.ptr && this.ptr.kind === 'marker')) bad.push('标记在被拖，却没有手指按着');
    if (this.ptr && this.ptr.kind === 'marker' && m.mode !== 'drag') bad.push(`手指按着标记，标记却是 ${m.mode}`);
    if (!Number.isInteger(this.attempts) || this.attempts < 0) bad.push(`尝试次数 ${this.attempts} 不合法`);
    const allowed = this.allowed();
    if (allowed < 0.999 && m.mode === 'given') bad.push('这一步只能摸到边，标记却交出了');
    if (allowed < 0.999 && m.mode === 'drag') {
      const hw = this.home(ctx), H = ctx.camera.toScreen(hw.x, hw.y), L = this.chest(ctx);
      const pr = giveProgress(H, L, ctx.camera.toScreen(m.x, m.y));
      if (pr > allowed + 0.03) bad.push(`标记拖到了全程的 ${(pr * 100).toFixed(0)}%，超过这次能到的 ${(allowed * 100).toFixed(0)}%（摸到边）`);
    }
    return bad;
  }
}
