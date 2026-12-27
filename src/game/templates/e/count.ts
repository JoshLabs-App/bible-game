/**
 * 做法 count「点数」：一堆里点出恰好 need 个（经文给的数）。点到数，其余的对点击不再有反应；
 * 再多点一个：画面静一下，直接出经文原句（不弹框、不扣分、不重来）。目标可以是会走的（羊羔：走进栏里才算一个，只经外壳 Mover），
 * 也可以是原地的东西（枝子、筐子、田、洞、树：点一下亮一下算一个）。可选「次序固定」（逐项点验，点错次序没有反应，该点的那个轻轻闪一下）。
 */
import type { DrawLayer, Hotspot, ShellCtx, ShellPointer } from '../../shell/types';
import { drawDot, drawPulse, drawRing, drawSlots, fin, hint, hot, inside, moverHot, moverScreen, safeReveal, screenOf, TAP_SLOP, type Ptr } from './common';
import type { CountCfg, CountTarget } from './config';

export interface CountState {
  k: 'count';
  cfg: CountCfg;
  t: number;
  claimed: string[];
  arrived: string[];
  walking: string[];
  flash: Record<string, number>;
  hush: number;
  nudge: { id: string; t: number } | null;
  settle: number;
  vNext: number;
  extraUsed: boolean;
  ptr: Ptr | null;
  downOn: string | null;
}

const tgt = (s: CountState, id: string): CountTarget => s.cfg.targets.find((x) => x.id === id)!;

function targetScreen(ctx: ShellCtx, t: CountTarget, arrived: boolean): { x: number; y: number } {
  if (t.mover) return moverScreen(ctx, t.mover);
  void arrived;
  return screenOf(ctx, t.at);
}
function arrive(s: CountState, ctx: ShellCtx, id: string): void {
  s.arrived.push(id);
  s.flash[id] = s.t;
  ctx.vibrate(10);
  ctx.emit({ t: 'count', n: s.arrived.length });
  while (s.vNext < s.cfg.verses.length && s.arrived.length >= s.cfg.verses[s.vNext]!.atCount) { safeReveal(ctx, s.cfg.verses[s.vNext]!.verse); s.vNext++; }
}

export const count = {
  init(_ctx: ShellCtx, cfg: CountCfg): CountState {
    return { k: 'count', cfg, t: 0, claimed: [], arrived: [], walking: [], flash: {}, hush: 0, nudge: null, settle: 0, vNext: 0, extraUsed: false, ptr: null, downOn: null };
  },

  update(s: CountState, dt: number, ctx: ShellCtx): void {
    s.t += dt;
    if (s.hush > 0) s.hush = Math.max(0, s.hush - dt);
    if (s.nudge && s.t - s.nudge.t > 1) s.nudge = null;
    for (const id of [...s.walking]) {
      const t = tgt(s, id), m = ctx.mover(t.mover!), to = ctx.site(t.to!);
      const nat = m.naturalSpeed({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
      if (m.chase(to.x, to.y, dt, nat, 6) < 1.5) { m.snapTo(to.x, to.y); s.walking = s.walking.filter((x) => x !== id); arrive(s, ctx, id); }
    }
    if (s.arrived.length >= s.cfg.need) s.settle += dt;
  },

  pointer(s: CountState, ev: ShellPointer, ctx: ShellCtx): void {
    if (ev.kind === 'down') {
      s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy, ox: ev.sx, oy: ev.sy, moved: 0 };
      s.downOn = count.hotspots(s, ctx).find((h) => inside(h, ev.sx, ev.sy))?.id ?? null;
      return;
    }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind === 'move') { p.moved += Math.hypot(ev.sx - p.sx, ev.sy - p.sy); p.sx = ev.sx; p.sy = ev.sy; return; }
    const on = s.downOn;
    s.ptr = null; s.downOn = null;
    if (ev.kind !== 'up' || !on || p.moved > TAP_SLOP) return;
    const h = count.hotspots(s, ctx).find((x) => x.id === on);
    if (!h || !inside(h, ev.sx, ev.sy)) return;
    tap(s, ctx, on);
  },

  done: (s: CountState): boolean => s.arrived.length >= s.cfg.need && s.walking.length === 0 && s.settle >= s.cfg.settleSec && s.vNext >= s.cfg.verses.length,

  hotspots(s: CountState, ctx: ShellCtx): Hotspot[] {
    return s.cfg.targets.filter((t) => !s.claimed.includes(t.id)).map((t) => { if (t.mover) return moverHot(ctx, t.id, t.mover, t.size); const p = targetScreen(ctx, t, false); return hot(ctx, t.id, p.x, p.y, t.size); });
  },

  hint(s: CountState) {
    if (s.arrived.length >= s.cfg.need) return hint(s.cfg.hints.full);
    return hint(s.cfg.hints.work);
  },

  draw(s: CountState, layer: DrawLayer, ctx: ShellCtx): void {
    const c = layer.ctx, gold = layer.token('--ch33-gold-bright'), line = layer.token('--ch33-gold-line');
    for (const t of s.cfg.targets) {
      const p = targetScreen(ctx, t, s.arrived.includes(t.id));
      if (s.arrived.includes(t.id)) {
        const f = s.flash[t.id] !== undefined ? Math.max(0, 1 - (s.t - s.flash[t.id]!) / 0.6) : 0;
        drawRing(c, p.x, p.y, 18 + 10 * f, gold, 0.9, 2.5);
        drawDot(c, p.x, p.y, 4, gold, 0.9);
      } else if (!s.claimed.includes(t.id)) {
        const full = s.arrived.length >= s.cfg.need;
        drawRing(c, p.x, p.y, 20, line, full ? 0.25 : 0.7, 1.5);
      } else drawRing(c, p.x, p.y, 20, gold, 0.5, 1.5);
    }
    if (s.cfg.ordered && s.claimed.length < s.cfg.need) {
      const nx = s.cfg.targets[s.claimed.length]!, p = targetScreen(ctx, nx, false);
      drawPulse(layer, p.x, p.y, 26, s.nudge && s.nudge.id === nx.id ? 1 : 0);
    }
    drawSlots(layer, s.cfg.need, s.arrived.length, s.cfg.slots);
  },

  validate(s: CountState, ctx: ShellCtx): string[] {
    const bad: string[] = [];
    fin(bad, 'time', s.t); fin(bad, 'settle', s.settle); fin(bad, 'hush', s.hush);
    const ids = new Set(s.cfg.targets.map((t) => t.id));
    for (const [n, list] of [['claimed', s.claimed], ['arrived', s.arrived], ['walking', s.walking]] as const) {
      if (new Set(list).size !== list.length) bad.push(`${n} 里有重复的目标`);
      for (const id of list) if (!ids.has(id)) bad.push(`${n} 里有不认识的目标 ${id}`);
    }
    if (s.claimed.length > s.cfg.need) bad.push(`点中的 ${s.claimed.length} 个超过了经文的数 ${s.cfg.need}`);
    if (s.arrived.length > s.claimed.length) bad.push('到位的比点中的还多');
    for (const id of s.arrived) if (!s.claimed.includes(id)) bad.push(`${id} 到位了却没被点中过`);
    for (const id of s.walking) { if (!s.claimed.includes(id)) bad.push(`${id} 在走却没被点中过`); if (s.arrived.includes(id)) bad.push(`${id} 已到位却还在走`); }
    if (s.walking.length > s.cfg.maxWalking) bad.push(`同时在走的 ${s.walking.length} 个超过上限 ${s.cfg.maxWalking}`);
    if (s.claimed.length !== s.arrived.length + s.walking.length) bad.push('点中的数目 ≠ 到位 + 在走');
    if (s.cfg.ordered) s.claimed.forEach((id, i) => { if (id !== s.cfg.targets[i]!.id) bad.push(`次序固定，第 ${i + 1} 个应是 ${s.cfg.targets[i]!.id}，实际是 ${id}`); });
    // 经文：只有到了该出的数目才能出（额外句除外）
    for (const v of s.cfg.verses) if (ctx.verses.includes(v.verse) && s.arrived.length < v.atCount && !(s.extraUsed && v.verse === s.cfg.extra?.verse)) bad.push(`才数到 ${s.arrived.length} 个，第 ${v.verse} 节（要数到 ${v.atCount} 个）就出现了`);
    if (s.vNext > s.cfg.verses.length) bad.push('已出经文序号超出');
    if (s.hush < 0) bad.push('静的时间为负');
    if (!s.ptr && s.downOn) bad.push('手指已抬起却还记着按在谁身上');
    return bad;
  },

  snapshot: (s: CountState) => ({ kind: s.k, t: s.t, claimed: [...s.claimed], arrived: [...s.arrived], walking: [...s.walking], settle: s.settle, hush: s.hush, extraUsed: s.extraUsed }),
};

function tap(s: CountState, ctx: ShellCtx, id: string): void {
  if (s.hush > 0) return;
  if (s.claimed.includes(id)) return;
  const t = tgt(s, id);
  if (s.claimed.length >= s.cfg.need) {
    // 数已满，再点：画面静一下，出经文原句（能出才出；出过的外壳没有回顾卡，只静一下）
    const ex = s.cfg.extra;
    if (ex) { s.hush = ex.hushSec; s.extraUsed = true; if (ex.verse !== undefined) safeReveal(ctx, ex.verse); }
    return;
  }
  if (s.cfg.ordered && id !== s.cfg.targets[s.claimed.length]!.id) { s.nudge = { id: s.cfg.targets[s.claimed.length]!.id, t: s.t }; return; }
  if (t.mover && s.walking.length >= s.cfg.maxWalking) return;
  s.claimed.push(id);
  if (t.mover) s.walking.push(id); else arrive(s, ctx, id);
}
