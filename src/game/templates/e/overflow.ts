/**
 * 做法 overflow「数不过来」：点一颗星（或按住粮堆），天上又多出更多；手最快也追不上，所以数不完。
 * 这是体验，不是关卡：画面上没有任何数字、没有「已数几颗」；点过的圈 2 秒后淡去，累积不出总数。
 * 做够了进入「放开手」：手一直离开屏幕，累计安静够了才出经文（手放回屏幕，计时暂停）；出经文时画面上没有光、没有奖励。
 */
import type { DrawLayer, Hotspot, ShellCtx, ShellPointer } from '../../shell/types';
import { drawPulse, drawRing, drawStar, fin, hint, hot, inside, rng01, safeReveal, screenOf, TAP_SLOP, type Ptr } from './common';
import type { OverflowCfg } from './config';

interface Star { u: number; v: number; r: number; born: number; ph: number }
interface Mote { u: number; v: number; born: number }

export interface OverflowState {
  k: 'overflow';
  cfg: OverflowCfg;
  t: number;
  phase: 'work' | 'release' | 'end';
  stars: Star[];
  /** 累计出现过的个数（只给检查看，从不显示）。 */
  total: number;
  rings: { x: number; y: number; born: number }[];
  motes: Mote[];
  taps: number;
  lastTap: number;
  spawnAcc: number;
  held: number;
  down: boolean;
  ptr: Ptr | null;
  quiet: number;
  next: number;
}

const U0 = 0.07, U1 = 0.93, V0 = 0.15, V1 = 0.78;

function spawn(s: OverflowState, ctx: ShellCtx, u?: number, v?: number): void {
  const nu = u === undefined ? U0 + (U1 - U0) * ctx.rand() : Math.max(U0, Math.min(U1, u + (ctx.rand() - 0.5) * 0.18));
  const nv = v === undefined ? V0 + (V1 - V0) * ctx.rand() : Math.max(V0, Math.min(V1, v + (ctx.rand() - 0.5) * 0.12));
  s.stars.push({ u: nu, v: nv, r: 3 + ctx.rand() * 3.5, born: s.t, ph: ctx.rand() * 6.28 });
  s.total++;
  if (s.stars.length > s.cfg.cap) s.stars.shift();
}

export const overflow = {
  init(ctx: ShellCtx, cfg: OverflowCfg): OverflowState {
    const s: OverflowState = { k: 'overflow', cfg, t: 0, phase: 'work', stars: [], total: 0, rings: [], motes: [], taps: 0, lastTap: -9, spawnAcc: 0, held: 0, down: false, ptr: null, quiet: 0, next: 0 };
    for (let i = 0; i < cfg.initial; i++) spawn(s, ctx);
    for (const st of s.stars) st.born = -3;
    return s;
  },

  update(s: OverflowState, dt: number, ctx: ShellCtx): void {
    s.t += dt;
    // 天空自己一直在添：每秒新添的数大于玩家最快能点的数
    s.spawnAcc += dt * s.cfg.spawnPerSec;
    while (s.spawnAcc >= 1) { s.spawnAcc -= 1; spawn(s, ctx); }
    s.rings = s.rings.filter((r) => s.t - r.born < 2);
    s.motes = s.motes.filter((m) => s.t - m.born < 8);
    if (s.phase === 'work') {
      if (s.cfg.input === 'hold') {
        if (s.down) {
          s.held += dt;
          // 按住：粮粒一粒一粒升起，越来越快
          const rate = 3 + (s.held / s.cfg.holdSec!) * 26;
          s.spawnAcc += dt * rate;
          s.motes.push(...Array.from({ length: Math.min(3, Math.floor(dt * rate + ctx.rand())) }, () => ({ u: 0.5 + (ctx.rand() - 0.5) * 0.12, v: 0.55, born: s.t })));
        }
        if (s.held >= s.cfg.holdSec!) { s.phase = 'release'; s.down = false; s.ptr = null; }
      } else if ((s.t >= s.cfg.minSec! && s.taps >= s.cfg.minTaps!) || (s.t >= s.cfg.maxSec! && s.taps >= 1)) s.phase = 'release';
    }
    if (s.phase === 'release') {
      if (!s.down) s.quiet += dt;
      while (s.next < s.cfg.verses.length && s.quiet >= s.cfg.verses[s.next]!.at) { safeReveal(ctx, s.cfg.verses[s.next]!.verse); s.next++; }
      if (s.next >= s.cfg.verses.length) s.phase = 'end';
    }
  },

  pointer(s: OverflowState, ev: ShellPointer, ctx: ShellCtx): void {
    if (ev.kind === 'down') {
      s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy, ox: ev.sx, oy: ev.sy, moved: 0 };
      s.down = true;
      if (s.cfg.input === 'hold') {
        const heap = overflow.hotspots(s, ctx).find((h) => h.id === 'heap');
        if (!heap || !inside(heap, ev.sx, ev.sy)) s.down = false;
      }
      return;
    }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind === 'move') { p.moved += Math.hypot(ev.sx - p.sx, ev.sy - p.sy); p.sx = ev.sx; p.sy = ev.sy; return; }
    // up / cancel：手离开，什么都不残留
    s.ptr = null; s.down = false;
    if (ev.kind !== 'up' || s.phase !== 'work' || s.cfg.input !== 'tap' || p.moved > TAP_SLOP) return;
    if (s.t - s.lastTap < 1 / s.cfg.maxTapsPerSec!) return;
    const cam = ctx.camera;
    let best = -1, bd = 32;
    s.stars.forEach((st, i) => { const d = Math.hypot(st.u * cam.vw - ev.sx, st.v * cam.vh - ev.sy); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return;
    const st = s.stars[best]!;
    s.lastTap = s.t; s.taps++;
    s.rings.push({ x: st.u * cam.vw, y: st.v * cam.vh, born: s.t });
    if (s.rings.length > 12) s.rings.shift();
    for (let i = 0; i < s.cfg.spawnPerTap!; i++) spawn(s, ctx, st.u, st.v);
    ctx.vibrate(8);
  },

  done: (s: OverflowState): boolean => s.phase === 'end',

  hotspots(s: OverflowState, ctx: ShellCtx): Hotspot[] {
    // 热点一直留到做完：放开手阶段点了也没反应，但自动通关与乱点打断后接着玩时，目标不能凭空消失
    if (s.phase === 'end') return [];
    if (s.cfg.input === 'hold') {
      const c = screenOf(ctx, s.cfg.heapAt!);
      return [hot(ctx, 'heap', c.x, c.y, 120)];
    }
    // 最老的几颗（给自动通关与 QA）；真正的点击在 pointer 里按距离找
    const cam = ctx.camera;
    return s.stars.slice(0, 8).map((st, i) => hot(ctx, `star-${i}`, st.u * cam.vw, st.v * cam.vh, 56));
  },

  hint(s: OverflowState, _ctx: ShellCtx) {
    if (s.phase === 'end') return null;
    return hint(s.phase === 'work' ? s.cfg.hints.work : s.cfg.hints.release);
  },

  drawUnder(s: OverflowState, layer: DrawLayer, _ctx: ShellCtx): void {
    if (!s.cfg.sky) return;
    const c = layer.ctx, cam = layer.cam;
    c.save();
    c.fillStyle = layer.token('--ch33-night-bg');
    c.fillRect(0, 0, cam.vw, cam.vh);
    c.restore();
  },

  draw(s: OverflowState, layer: DrawLayer, ctx: ShellCtx): void {
    const c = layer.ctx, cam = layer.cam, gold = layer.token('--ch33-gold-bright'), ink = layer.token('--ch33-ink');
    for (const st of s.stars) {
      const age = Math.min(1, (s.t - st.born) / 1.2);
      drawStar(c, st.u * cam.vw, st.v * cam.vh, st.r * (0.6 + 0.4 * age), ink, (0.55 + 0.3 * Math.sin(layer.time * 1.7 + st.ph)) * age);
    }
    for (const r of s.rings) drawRing(c, r.x, r.y, 14 + (s.t - r.born) * 4, gold, 1 - (s.t - r.born) / 2);
    for (const m of s.motes) {
      const k = (s.t - m.born) / 8;
      drawStar(c, m.u * cam.vw, (m.v - k * 0.45) * cam.vh, 2.2, gold, 0.9 * (1 - k));
    }
    if (s.phase === 'work' && s.cfg.input === 'hold') { const h = screenOf(ctx, s.cfg.heapAt!); drawPulse(layer, h.x, h.y, 46, s.down ? 1 : 0); }
  },

  validate(s: OverflowState, ctx: ShellCtx): string[] {
    const bad: string[] = [];
    fin(bad, 'time', s.t); fin(bad, 'quiet', s.quiet); fin(bad, 'held', s.held);
    if (!['work', 'release', 'end'].includes(s.phase)) bad.push(`不该出现的阶段 ${s.phase}`);
    if (s.stars.length > s.cfg.cap) bad.push(`画面上的点 ${s.stars.length} 超过上限 ${s.cfg.cap}`);
    if (s.total < s.stars.length) bad.push('累计个数比画面上的还少');
    for (const st of s.stars) { rng01(bad, 'star.u', st.u, 0, 1); rng01(bad, 'star.v', st.v, 0, 1); if (bad.length > 6) break; }
    if (s.taps < 0 || !Number.isInteger(s.taps)) bad.push(`点数 ${s.taps} 不合法`);
    if (s.cfg.input === 'tap' && s.taps > s.t * s.cfg.maxTapsPerSec! + 1) bad.push(`点得比每秒 ${s.cfg.maxTapsPerSec!} 次的上限还快（${s.taps} 次 / ${s.t.toFixed(1)} 秒）`);
    if (s.next < 0 || s.next > s.cfg.verses.length) bad.push(`已出经文序号 ${s.next} 不合法`);
    if (s.phase === 'work') {
      for (const v of s.cfg.verses) if (ctx.verses.includes(v.verse)) bad.push(`手还没放开，第 ${v.verse} 节就出现了`);
      if (s.next !== 0) bad.push('手还没放开，经文序号就往前走了');
    }
    if (s.phase === 'release' && s.cfg.input === 'tap' && s.t < s.cfg.minSec! && !(s.t >= s.cfg.maxSec! && s.taps >= 1)) bad.push('没到最短时间就进入了放开手');
    if (s.phase === 'end' && s.next !== s.cfg.verses.length) bad.push('做完了，经文却没出齐');
    if (!s.ptr && s.down) bad.push('手指已抬起却还记着按住');
    return bad;
  },

  snapshot: (s: OverflowState) => ({ kind: s.k, phase: s.phase, t: s.t, taps: s.taps, held: s.held, quiet: s.quiet, next: s.next, shown: s.stars.length, total: s.total }),
};
