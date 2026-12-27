/**
 * 做法 roll「点名册」：每个名字是一个会走路的人，玩家不「读」名字，玩家按住一户的头，这一户的人按名册次序一个一个走出来，
 * 到位时珠带亮一粒；松手他们就停住，再按接着走。空位（经文写了名字但人已不在）：名字浮出来、变灰、沉下去，没有人走出来，珠不亮。
 * 有一户要先点一处（人在天边）：点了，带上亮出空心珠，空心珠这一幕里不会变实心。户必须按名册次序做；珠带上不写数字。
 * 人只经外壳 Mover（本幕 movers 声明），走路与朝向由外壳和 facing.ts 管，模板只给目标点。
 */
import type { DrawLayer, Hotspot, ShellCtx, ShellPointer } from '../../shell/types';
import { drawDot, drawPulse, drawText, fin, hint, hot, inside, moverHot, safeReveal, screenOf, TAP_SLOP, type Ptr } from './common';
import type { RollCfg, RollHouse } from './config';

type MS = 'wait' | 'walk' | 'done';
export interface RollState {
  k: 'roll';
  cfg: RollCfg;
  t: number;
  /** 当前第几户（0 起）；全部走完 = houses.length。 */
  h: number;
  step: 'tap' | 'hold' | 'finish' | 'end';
  /** 这一户已累计按住的秒数；每个成员开始走的时刻 / 当前状态。 */
  p: number;
  offs: number[];
  ms: MS[];
  down: boolean;
  ptr: Ptr | null;
  /** 每段已亮的实心珠、已亮的空心珠。 */
  lit: number[];
  hollow: number[];
  /** 浮出来的名字：{name, x, y（世界单位）, born, ghost}。 */
  names: { text: string; wx: number; wy: number; born: number; ghost: boolean }[];
  quiet: number;
  next: number;
}

function offsets(h: RollHouse, cfg: RollCfg): number[] {
  const out: number[] = [];
  h.members.forEach((m, i) => out.push(i === 0 ? 0 : out[i - 1]! + (m.ghost ? cfg.ghostSec : cfg.stepSec)));
  return out;
}
/** 成员 k 的站位（世界坐标）：不算空位的顺序号 × gap。 */
function slotOf(ctx: ShellCtx, h: RollHouse, k: number): { x: number; y: number } {
  const base = ctx.site(h.at);
  const idx = h.members.slice(0, k).filter((m) => !m.ghost).length;
  return { x: base.x + h.gap.dx * idx, y: base.y + h.gap.dy * idx };
}
const totalHold = (h: RollHouse, cfg: RollCfg): number => { const o = offsets(h, cfg); return o[o.length - 1]! + (h.members[h.members.length - 1]!.ghost ? cfg.ghostSec : 0); };

function enterHouse(s: RollState): void {
  s.p = 0; s.down = false; s.ptr = null;
  if (s.h >= s.cfg.houses.length) { s.step = 'finish'; s.quiet = 0; s.next = 0; s.offs = []; s.ms = []; return; }
  const hs = s.cfg.houses[s.h]!;
  s.offs = offsets(hs, s.cfg); s.ms = hs.members.map(() => 'wait' as MS);
  s.step = hs.before ? 'tap' : 'hold';
}

export const roll = {
  init(_ctx: ShellCtx, cfg: RollCfg): RollState {
    const s: RollState = { k: 'roll', cfg, t: 0, h: 0, step: 'hold', p: 0, offs: [], ms: [], down: false, ptr: null, lit: cfg.belt.segments.map(() => 0), hollow: cfg.belt.segments.map(() => 0), names: [], quiet: 0, next: 0 };
    enterHouse(s);
    return s;
  },

  update(s: RollState, dt: number, ctx: ShellCtx): void {
    s.t += dt;
    s.names = s.names.filter((n) => s.t - n.born < (n.ghost ? 2.6 : 1.2));
    if (s.step === 'hold' && s.down) {
      const hs = s.cfg.houses[s.h]!;
      s.p += dt;
      hs.members.forEach((m, k) => {
        if (s.ms[k] !== 'wait' || s.p < s.offs[k]!) return;
        if (m.ghost) {
          s.ms[k] = 'done';
          const w = slotOf(ctx, hs, k);
          if (m.name) s.names.push({ text: m.name, wx: w.x, wy: w.y, born: s.t, ghost: true });
        } else {
          s.ms[k] = 'walk';
          if (m.name) { const mv = ctx.mover(m.mover!); s.names.push({ text: m.name, wx: mv.x, wy: mv.y, born: s.t, ghost: false }); }
        }
      });
      hs.members.forEach((m, k) => {
        if (s.ms[k] !== 'walk') return;
        const mv = ctx.mover(m.mover!), to = slotOf(ctx, hs, k);
        const nat = mv.naturalSpeed({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });
        if (mv.chase(to.x, to.y, dt, nat, 6) < 1.5) {
          mv.snapTo(to.x, to.y); s.ms[k] = 'done';
          if (m.bead !== false) { s.lit[hs.segment] = s.lit[hs.segment]! + 1; ctx.vibrate(8); ctx.emit({ t: 'bead', seg: hs.segment }); }
        }
      });
      if (s.ms.every((x) => x === 'done') && s.p >= totalHold(hs, s.cfg) - 1e-9) {
        if (hs.verse !== undefined) safeReveal(ctx, hs.verse);
        s.h++;
        enterHouse(s);
      }
    }
    if (s.step === 'finish') {
      s.quiet += dt;
      while (s.next < s.cfg.finish.verses.length && s.quiet >= s.cfg.finish.verses[s.next]!.at) { safeReveal(ctx, s.cfg.finish.verses[s.next]!.verse); s.next++; }
      if (s.next >= s.cfg.finish.verses.length) s.step = 'end';
    }
  },

  pointer(s: RollState, ev: ShellPointer, ctx: ShellCtx): void {
    if (ev.kind === 'down') {
      s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy, ox: ev.sx, oy: ev.sy, moved: 0 };
      const head = roll.hotspots(s, ctx).find((x) => x.id === 'head');
      if (s.step === 'hold' && head && inside(head, ev.sx, ev.sy)) s.down = true;
      return;
    }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind === 'move') { p.moved += Math.hypot(ev.sx - p.sx, ev.sy - p.sy); p.sx = ev.sx; p.sy = ev.sy; return; }
    s.ptr = null; s.down = false;
    if (ev.kind !== 'up' || s.step !== 'tap' || p.moved > TAP_SLOP) return;
    const hs = s.cfg.houses[s.h]!;
    const c = screenOf(ctx, hs.before!.tapAt);
    if (!inside(hot(ctx, 'earth', c.x, c.y), ev.sx, ev.sy)) return;
    s.hollow[hs.segment] = s.hollow[hs.segment]! + hs.before!.hollow;
    if (hs.before!.verse !== undefined) safeReveal(ctx, hs.before!.verse);
    ctx.vibrate(12);
    s.step = 'hold';
  },

  done: (s: RollState): boolean => s.step === 'end',

  hotspots(s: RollState, ctx: ShellCtx): Hotspot[] {
    if (s.h >= s.cfg.houses.length) return [];
    const hs = s.cfg.houses[s.h]!;
    if (s.step === 'tap') { const c = screenOf(ctx, hs.before!.tapAt); return [hot(ctx, 'earth', c.x, c.y)]; }
    if (s.step === 'hold') return [moverHot(ctx, 'head', hs.members[0]!.mover!)];
    return [];
  },

  hint(s: RollState) {
    if (s.step === 'tap') return hint(s.cfg.hints.tap);
    if (s.step === 'hold') return hint(s.cfg.hints.hold);
    if (s.step === 'finish') return hint(s.cfg.hints.wait);
    return null;
  },

  draw(s: RollState, layer: DrawLayer, ctx: ShellCtx): void {
    const c = layer.ctx, cam = layer.cam, gold = layer.token('--ch33-gold-bright'), line = layer.token('--ch33-gold-line'), faint = layer.token('--ch33-ink-faint');
    // 珠带：每段 hollow 个空心在前，solid 个实心在后
    const segs = s.cfg.belt.segments, total = segs.reduce((a, g) => a + g.solid + g.hollow, 0), gapSeg = 6;
    const avail = cam.vw - 32 - gapSeg * (segs.length - 1), pitch = Math.min(12, avail / total), r = Math.max(1.6, pitch * 0.36);
    let x = (cam.vw - (total * pitch + gapSeg * (segs.length - 1))) / 2 + pitch / 2;
    const y = cam.insetTop + 26;
    const flash = s.step === 'finish' && s.cfg.finish.hollowFlashAt !== undefined && Math.abs(s.quiet - s.cfg.finish.hollowFlashAt) < 0.6;
    segs.forEach((g, i) => {
      for (let j = 0; j < g.hollow; j++, x += pitch) drawDot(c, x, y, r, gold, j < s.hollow[i]! ? (flash ? 1 : 0.8) : 0.25, true);
      for (let j = 0; j < g.solid; j++, x += pitch) { drawDot(c, x, y, r, line, 1, true); if (j < s.lit[i]!) drawDot(c, x, y, r, gold, 0.95); }
      x += gapSeg;
    });
    for (const n of s.names) {
      const p = layer.cam.toScreen(n.wx, n.wy), age = s.t - n.born;
      if (n.ghost) drawText(layer, n.text, p.x, p.y - 30 + age * 9, Math.max(0, 1 - age / 2.6) * 0.8, '--ch33-ink-faint');
      else drawText(layer, n.text, p.x, p.y - 56 * cam.sprite, Math.max(0, 1 - age / 1.2));
    }
    void faint;
    if (s.step === 'hold' || s.step === 'tap') {
      const hs = roll.hotspots(s, ctx)[0];
      if (hs) drawPulse(layer, hs.x + hs.w / 2, hs.y + hs.h / 2, 28, s.down ? 1 : 0);
    }
  },

  validate(s: RollState, ctx: ShellCtx): string[] {
    const bad: string[] = [];
    fin(bad, 'time', s.t); fin(bad, 'p', s.p); fin(bad, 'quiet', s.quiet);
    const n = s.cfg.houses.length;
    if (!['tap', 'hold', 'finish', 'end'].includes(s.step)) bad.push(`不该出现的步骤 ${s.step}`);
    if (!Number.isInteger(s.h) || s.h < 0 || s.h > n) bad.push(`户序号 ${s.h} 不在 0..${n}`);
    if ((s.step === 'finish' || s.step === 'end') !== (s.h >= n)) bad.push('户没走完就进了收尾，或走完了没收尾');
    if (s.p < 0) bad.push('按住时间为负');
    if (s.down && s.step !== 'hold') bad.push('不在按住步骤却记着按住');
    if (!s.ptr && s.down) bad.push('手指已抬起却还记着按住');
    // 珠：已亮的实心 = 之前各户与这一户已到位的、算珠的真人
    const want = s.cfg.belt.segments.map(() => 0), wantHollow = s.cfg.belt.segments.map(() => 0);
    s.cfg.houses.forEach((hs, i) => {
      if (i < s.h) { want[hs.segment] += hs.members.filter((m) => !m.ghost && m.bead !== false).length; wantHollow[hs.segment] += hs.before?.hollow ?? 0; }
      else if (i === s.h) {
        hs.members.forEach((m, k) => { if (s.ms[k] === 'done' && !m.ghost && m.bead !== false) want[hs.segment]++; });
        if (hs.before && s.step !== 'tap') wantHollow[hs.segment] += hs.before.hollow;
      }
    });
    s.cfg.belt.segments.forEach((g, i) => {
      if (s.lit[i] !== want[i]) bad.push(`珠带第 ${i + 1} 段亮了 ${s.lit[i]} 粒实心，按名册应是 ${want[i]} 粒（空位和不算数的人不亮珠）`);
      if (s.lit[i]! > g.solid) bad.push(`珠带第 ${i + 1} 段亮的实心比总数还多`);
      if (s.hollow[i] !== wantHollow[i]) bad.push(`珠带第 ${i + 1} 段空心珠亮了 ${s.hollow[i]} 粒，应是 ${wantHollow[i]} 粒`);
    });
    if (s.h < n) {
      const hs = s.cfg.houses[s.h]!;
      // 成员按次序走出来：后面的开始了，前面的一定开始了；只有这一户的人在走
      s.ms.forEach((m, k) => { if (m !== 'wait' && s.ms.slice(0, k).some((x) => x === 'wait')) bad.push(`第 ${k + 1} 个人先于前面的人开始走`); });
      hs.members.forEach((m, k) => { if (m.ghost && s.ms[k] === 'walk') bad.push('空位被当成了在走的人'); });
      if (s.step === 'tap' && s.ms.some((x) => x !== 'wait')) bad.push('还没点那一处，这一户的人就走了');
      for (const k of s.ms.keys()) if (s.ms[k] !== 'wait' && s.p + 1e-6 < s.offs[k]!) bad.push(`第 ${k + 1} 个人没到时刻就走了`);
    }
    // 经文：户的经文只在这一户走完以后才能出
    s.cfg.houses.forEach((hs, i) => { if (hs.verse !== undefined && ctx.verses.includes(hs.verse) && s.h <= i) bad.push(`户 ${hs.id} 还没走完，第 ${hs.verse} 节就出现了`); });
    s.cfg.finish.verses.forEach((v) => { if (ctx.verses.includes(v.verse) && s.h < n) bad.push(`名册还没走完，第 ${v.verse} 节就出现了`); });
    return bad;
  },

  snapshot: (s: RollState) => ({ kind: s.k, t: s.t, house: s.h, step: s.step, p: s.p, ms: [...s.ms], lit: [...s.lit], hollow: [...s.hollow] }),
};
