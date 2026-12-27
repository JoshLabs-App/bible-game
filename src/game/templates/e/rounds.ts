/**
 * 做法 rounds「按住分轮」：一轮一轮来，每一轮的规则完全一样、不会越来越容易。
 * 按住（累计，抬手暂停、不退、没有倒计时、没有失败）→ 到位（可再点验一下、再拖送过去，拖不到就弹回）→ 这一轮出一节经文 → 可停一会儿（等回答）→ 下一轮。
 * 不能少一轮、不能多一轮、不能跳过中间的数；数字只在配置写了 count 才显示，并且只来自经文。
 */
import type { DrawLayer, Hotspot, ShellCtx, ShellPointer } from '../../shell/types';
import { drawArc, drawDot, drawPulse, drawRing, drawSlots, drawText, fin, hint, hot, inside, moverHot, rng01, safeReveal, screenOf, TAP_SLOP, type Ptr } from './common';
import type { RoundsCfg } from './config';

export interface RoundsState {
  k: 'rounds';
  cfg: RoundsCfg;
  t: number;
  /** 当前第几轮（0 起）；全做完 = rounds.length。 */
  r: number;
  step: 'hold' | 'verify' | 'deliver' | 'pause' | 'end';
  held: number;
  down: boolean;
  ptr: Ptr | null;
  /** 点验后亮一下的计时、拖送中的指针位置、等待计时。 */
  mark: number;
  drag: { x: number; y: number } | null;
  pause: number;
  /** 已完成的轮数（底部槽亮几格）。 */
  slots: number;
  /** 光点现在亮着几个。 */
  lit: number;
}

const round = (s: RoundsState) => s.cfg.rounds[s.r]!;

function holdSpot(s: RoundsState, ctx: ShellCtx): Hotspot {
  const rd = s.cfg.rounds[Math.min(s.r, s.cfg.rounds.length - 1)]!;
  if (!rd.at && s.cfg.hold.mover) return moverHot(ctx, 'hold', s.cfg.hold.mover, s.cfg.hold.size);
  const c = screenOf(ctx, rd.at ?? s.cfg.hold.at);
  return hot(ctx, 'hold', c.x, c.y, s.cfg.hold.size);
}
function spotAt(ctx: ShellCtx, id: string, at: Parameters<ShellCtx['site']>[0]): Hotspot { const c = screenOf(ctx, at); return hot(ctx, id, c.x, c.y); }

/** 本轮做完：出经文、亮一槽、光点按这一轮的 lit。 */
function completeRound(s: RoundsState, ctx: ShellCtx): void {
  const rd = round(s);
  s.slots++;
  if (s.cfg.dots && rd.lit !== undefined) s.lit = rd.lit;
  if (rd.verse !== undefined) safeReveal(ctx, rd.verse);
  ctx.vibrate(20);
  ctx.emit({ t: 'round', n: s.slots });
  s.r++; s.held = 0; s.down = false; s.ptr = null; s.drag = null;
  if (s.r >= s.cfg.rounds.length) s.step = 'end';
  else if ((rd.pauseSec ?? 0) > 0) { s.step = 'pause'; s.pause = rd.pauseSec!; }
  else s.step = 'hold';
}
function afterHold(s: RoundsState, ctx: ShellCtx): void {
  const rd = round(s);
  s.down = false; s.ptr = null;
  if (rd.verify) s.step = 'verify';
  else if (rd.deliver) s.step = 'deliver';
  else completeRound(s, ctx);
}

export const rounds = {
  init(_ctx: ShellCtx, cfg: RoundsCfg): RoundsState {
    return { k: 'rounds', cfg, t: 0, r: 0, step: 'hold', held: 0, down: false, ptr: null, mark: 0, drag: null, pause: 0, slots: 0, lit: cfg.dots ? cfg.dots.total : 0 };
  },

  update(s: RoundsState, dt: number, ctx: ShellCtx): void {
    s.t += dt;
    if (s.mark > 0) s.mark = Math.max(0, s.mark - dt);
    if (s.step === 'pause') { s.pause -= dt; if (s.pause <= 0) { s.pause = 0; s.step = 'hold'; } }
    if (s.step === 'hold' && s.down) {
      s.held = Math.min(round(s).holdSec, s.held + dt);
      if (s.held >= round(s).holdSec) afterHold(s, ctx);
    }
  },

  pointer(s: RoundsState, ev: ShellPointer, ctx: ShellCtx): void {
    if (ev.kind === 'down') {
      s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy, ox: ev.sx, oy: ev.sy, moved: 0 };
      // 等回答（pause）时按下也记着：等候一过就接着按住算（慢机器上手比等候先到）
      if ((s.step === 'hold' || s.step === 'pause') && inside(holdSpot(s, ctx), ev.sx, ev.sy)) s.down = true;
      else if (s.step === 'deliver' && inside(spotAt(ctx, 'tray-from', s.cfg.trayFrom!), ev.sx, ev.sy)) s.drag = { x: ev.sx, y: ev.sy };
      return;
    }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind === 'move') { p.moved += Math.hypot(ev.sx - p.sx, ev.sy - p.sy); p.sx = ev.sx; p.sy = ev.sy; if (s.drag) s.drag = { x: ev.sx, y: ev.sy }; return; }
    // up / cancel：按住停、拖送收回（弹回起点），什么都不残留
    const wasDrag = s.drag, moved = p.moved;
    s.ptr = null; s.down = false; s.drag = null;
    if (ev.kind !== 'up') return;
    if (s.step === 'verify' && moved <= TAP_SLOP && inside(spotAt(ctx, 'verify', s.cfg.verifyAt!), ev.sx, ev.sy)) {
      s.mark = 0.5;
      if (round(s).deliver) s.step = 'deliver'; else completeRound(s, ctx);
    } else if (s.step === 'deliver' && wasDrag && inside(spotAt(ctx, 'tray-to', s.cfg.trayTo!), ev.sx, ev.sy)) completeRound(s, ctx);
  },

  done: (s: RoundsState): boolean => s.step === 'end',

  hotspots(s: RoundsState, ctx: ShellCtx): Hotspot[] {
    switch (s.step) {
      case 'hold': case 'pause': return [holdSpot(s, ctx)];
      case 'verify': return [spotAt(ctx, 'verify', s.cfg.verifyAt!)];
      case 'deliver': return [spotAt(ctx, 'tray-from', s.cfg.trayFrom!), spotAt(ctx, 'tray-to', s.cfg.trayTo!)];
      default: return [];
    }
  },

  hint(s: RoundsState) {
    switch (s.step) {
      case 'hold': return hint(s.cfg.hints.hold);
      case 'verify': return hint(s.cfg.hints.verify ?? s.cfg.hints.hold);
      case 'deliver': return hint(s.cfg.hints.deliver ?? s.cfg.hints.hold);
      case 'pause': return hint(s.cfg.hints.wait);
      default: return null;
    }
  },

  draw(s: RoundsState, layer: DrawLayer, ctx: ShellCtx): void {
    const c = layer.ctx, cam = layer.cam, gold = layer.token('--ch33-gold-bright'), line = layer.token('--ch33-gold-line');
    drawSlots(layer, s.cfg.rounds.length, s.slots, 'bottom');
    if (s.cfg.dots) {
      const o = screenOf(ctx, s.cfg.dots.at), cols = s.cfg.dots.cols, gap = 12;
      for (let i = 0; i < s.cfg.dots.total; i++) {
        const x = o.x + ((i % cols) - (cols - 1) / 2) * gap, y = o.y + Math.floor(i / cols) * gap;
        drawDot(c, x, y, 3.2, gold, i < s.lit ? 0.85 : 0.0);
      }
    }
    if (s.step === 'end') return;
    const hs = holdSpot(s, ctx), hx = hs.x + hs.w / 2, hy = hs.y + hs.h / 2;
    const rd = s.r < s.cfg.rounds.length ? round(s) : null;
    if (s.step === 'hold' && rd) {
      const p = s.held / rd.holdSec;
      // 一轮比一轮粗的环（数得越深越费力，只在画面上，不写字）
      const lw = 3 + (s.r * 5) / Math.max(1, s.cfg.rounds.length - 1);
      drawRing(c, hx, hy, 30, line, 0.8, lw);
      drawArc(c, hx, hy, 30, p, gold, lw);
      if (!s.down) drawPulse(layer, hx, hy, 34);
      if (rd.cells) for (let i = 0; i < rd.cells; i++) drawDot(c, hx + (i - (rd.cells - 1) / 2) * 14, hy + 50, 4, gold, i < Math.floor(p * rd.cells + 1e-9) ? 0.9 : 0.25);
      if (rd.count) {
        const dir = rd.count.to >= rd.count.from ? 1 : -1, n = Math.floor((p * Math.abs(rd.count.to - rd.count.from)) / rd.count.step + 1e-9);
        const v = rd.count.from + dir * Math.min(n * rd.count.step, Math.abs(rd.count.to - rd.count.from));
        drawText(layer, String(v), hx, hy - 52);
      }
    }
    if (s.step === 'verify') { const v = spotAt(ctx, 'verify', s.cfg.verifyAt!); drawPulse(layer, v.x + v.w / 2, v.y + v.h / 2, 28); }
    if (s.mark > 0 && s.cfg.verifyAt) { const v = screenOf(ctx, s.cfg.verifyAt); drawRing(c, v.x, v.y, 22, gold, s.mark / 0.5, 2.5); }
    if (s.step === 'deliver') {
      const a = spotAt(ctx, 'tray-from', s.cfg.trayFrom!), b = spotAt(ctx, 'tray-to', s.cfg.trayTo!);
      drawDot(c, s.drag ? s.drag.x : a.x + a.w / 2, s.drag ? s.drag.y : a.y + a.h / 2, 9, gold, 0.9);
      drawRing(c, b.x + b.w / 2, b.y + b.h / 2, 24, line, 0.9, 2);
      if (!s.drag) drawPulse(layer, a.x + a.w / 2, a.y + a.h / 2, 24);
    }
    void cam;
  },

  validate(s: RoundsState, ctx: ShellCtx): string[] {
    const bad: string[] = [];
    fin(bad, 'time', s.t); fin(bad, 'held', s.held);
    if (!['hold', 'verify', 'deliver', 'pause', 'end'].includes(s.step)) bad.push(`不该出现的步骤 ${s.step}`);
    const n = s.cfg.rounds.length;
    if (!Number.isInteger(s.r) || s.r < 0 || s.r > n) bad.push(`轮数 ${s.r} 不在 0..${n}`);
    if (s.slots !== s.r) bad.push(`已完成的槽 ${s.slots} ≠ 轮数 ${s.r}（不能多称、少称）`);
    if (s.r < n) rng01(bad, 'held', s.held, 0, round(s).holdSec);
    if (s.step === 'end' && s.r !== n) bad.push('做完了，轮数却不是全部');
    if (s.step !== 'end' && s.r >= n) bad.push('轮数已满，步骤却没结束');
    if (s.step === 'verify' && s.r < n && s.held < round(s).holdSec - 1e-6 && s.held !== 0) bad.push('没按够就进了点验');
    if (s.down && s.step !== 'hold' && s.step !== 'pause') bad.push('不在按住步骤却记着按住');
    if (!s.ptr && (s.down || s.drag)) bad.push('手指已抬起却还记着按住 / 拖送');
    if (s.drag && s.step !== 'deliver') bad.push('不在拖送步骤却有拖送状态');
    // 经文：第 i 轮的经文只在第 i 轮做完以后才能出
    s.cfg.rounds.forEach((rd, i) => { if (rd.verse !== undefined && ctx.verses.includes(rd.verse) && s.r <= i) bad.push(`第 ${i + 1} 轮还没做完，第 ${rd.verse} 节就出现了`); });
    if (s.cfg.dots) {
      const want = s.r === 0 ? s.cfg.dots.total : s.cfg.rounds[s.r - 1]!.lit!;
      if (s.lit !== want) bad.push(`光点亮着 ${s.lit} 个，按轮数应是 ${want} 个`);
    }
    if (s.pause < 0) bad.push('等待时间为负');
    return bad;
  },

  snapshot: (s: RoundsState) => ({ kind: s.k, t: s.t, round: s.r, step: s.step, held: s.held, slots: s.slots, lit: s.lit }),
};
