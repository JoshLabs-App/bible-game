/**
 * 模板 H「命名与家谱」：起名、改名、点名，把名字放到位，名册（家谱带）随之长一格。
 * 一幕 = 一条名册带 + 一串按次序做的「拍」：点一下（tap）、按住（hold：line 寿线 / ring 圈 / write 写名 / spawn 涌出名牌 / chain 依次亮起）、拖放新名牌（place）。
 * 手先做：每一拍做完才出本拍的经文，再停 readSec 才轮到下一拍。做不到（线到头还按着、新名牌拖错格）：静 1 秒，直接出经文原句（已出现过的发 replay 事件，界面淡显回顾卡），
 * 不弹失败、不扣分、不重来；另一条路只能「摸到边」（被推回、不再长），不会开出另一个结局。
 * 不画人与牲畜（会动的东西由章数据声明、外壳统一画），不算朝向；叠层只画名位、线、标记，颜色全取令牌；神的话只以经文原句出现，这里没有任何形象与声音。
 * 名册留存（roster.ts）：名字留下后后面的章读得回来。配置类型与检查在 h/config.ts，字段说明见 docs/templates/h.md。
 */
import type { At } from '../../data/chapters/types';
import type { DrawLayer, Hotspot, ShellCtx, ShellHint, ShellPointer, Template } from '../shell/types';
import { checkHConfig, holdSeconds, MIN_HIT, type HBeat, type HConfig, type HEffect, type HoldBeat, type HSlot, type PlaceBeat, type SlotState } from './h/config';
import { drawBand } from './h/draw';
import { moverHotspots } from './shared';
import { inRect, layoutBand, tileH, tileW, type LaidSlot, type Rect, type Size } from './h/layout';
import { commitRoster, readRoster } from './h/roster';

export type { HConfig, HBeat, HSlot, HEffect } from './h/config';
export { checkHConfig, minSecOf } from './h/config';

export interface Slot extends HSlot {
  born: number;
  /** 已写出的字数（空位写名用；其余 = 字数）。 */
  shown: number;
  /** 寿线长度 0–1（相对 lineMax 的比例）。 */
  lineFrac: number;
  stone: boolean;
  fade: boolean;
  ring: boolean;
  pile: boolean;
  /** 改名前的旧名。 */
  was: string[];
  /** 这一格的线尾本来该是什么（validate 用：落石只能落在 end=stone 的行上）。 */
  endKind?: 'stone' | 'none' | 'fade';
  /** chain 里正在亮的那一块的亮度 0–1。 */
  glow: number;
}
export interface HState {
  cfg: HConfig;
  slots: Slot[];
  badges: string[];
  spread: number;
  spreadTarget: number;
  /** 当前是第几拍（= 已做完的拍数）。 */
  cur: number;
  /** 本拍按住累计的秒数（ring 松手会退回）。 */
  el: number;
  done: boolean[];
  /** 做完一拍后的停顿（最短阅读 / 静默）剩余秒数。 */
  lock: number;
  /** 做不到之后「静一下」的剩余秒数。 */
  hush: number;
  ptr: { id: number; x: number; y: number; t0: number; hit: boolean } | null;
  holding: boolean;
  /** 做完一拍时手指还按着：继续按着满 1 秒才算「想让它再长」，触发 overrun。 */
  carry: { id: number; t: number; verse: number | undefined } | null;
  card: { cx: number; cy: number; drag: boolean; /** 松手时在目标格上：新名牌自己落定进去（仍按重物速度，不会瞬移）。 */ settle: boolean; grab: [number, number]; flash: number } | null;
  chainDone: number;
  landed: { id: string; at: At }[];
  /** 提前出现的节（overrun / wrong）：不属于「做完才出」的检查。 */
  early: number[];
  t: number;
  finished: boolean;
  committed: boolean;
}

const HUSH_SEC = 1;
const NUDGE = 0.05;
const TAP_SEC = 0.25;

const sizeOf = (ctx: ShellCtx): Size => ({ vw: ctx.camera.vw, vh: ctx.camera.vh, top: ctx.camera.insetTop, bottom: ctx.camera.insetBottom });
const beatOf = (s: HState): HBeat | null => s.cfg.beats[s.cur] ?? null;
const slotOf = (s: HState, id: string | undefined): Slot | undefined => s.slots.find((x) => x.id === id);

function mkSlot(h: HSlot, t: number): Slot {
  const empty = h.state === 'empty';
  return { ...h, born: t, shown: empty ? 0 : h.text.length, lineFrac: 0, stone: false, fade: false, ring: false, pile: false, was: [], glow: 0 };
}

function layoutOf(s: HState, ctx: ShellCtx) {
  const items = s.slots.map((x) => ({ id: x.id, text: x.text, state: x.state, group: x.group, pile: x.pile }));
  return layoutBand(s.cfg.band, items, sizeOf(ctx), s.spread);
}
const rectOf = (lay: LaidSlot[], id: string | undefined): LaidSlot | undefined => lay.find((r) => r.id === id);

/** 热点矩形夹进画布（不改大小，只挪位置），保证整块都在屏内可点。 */
function clampRect(r: Rect, z: Size): Rect {
  const w = Math.max(MIN_HIT, Math.min(r.w, z.vw)), h = Math.max(MIN_HIT, Math.min(r.h, z.vh));
  return { x: Math.round(Math.max(0, Math.min(r.x, z.vw - w))), y: Math.round(Math.max(0, Math.min(r.y, z.vh - h))), w: Math.round(w), h: Math.round(h) };
}

function cardHome(s: HState, b: PlaceBeat, ctx: ShellCtx): { cx: number; cy: number; w: number; h: number } {
  const z = sizeOf(ctx);
  const w = tileW(b.card.text, s.cfg.band, z.vw), h = tileH(s.cfg.band);
  const { area } = layoutOf(s, ctx);
  return { cx: z.vw / 2, cy: Math.max(z.top + 4 + h / 2, area.y0 - h / 2 - 8), w, h };
}

// ---------- 对名册的改动 ----------
function applyEffects(s: HState, es: readonly HEffect[] | undefined, ctx: ShellCtx): void {
  for (const e of es ?? []) {
    if (e.op === 'add') {
      const n = mkSlot(e.slot, s.t);
      const at = e.after ? s.slots.findIndex((x) => x.id === e.after) : -1;
      if (at >= 0) s.slots.splice(at + 1, 0, n); else s.slots.push(n);
    } else if (e.op === 'state') {
      const x = slotOf(s, e.id); if (x) { x.state = e.state; if (e.state !== 'empty') x.shown = x.text.length; }
    } else if (e.op === 'text') {
      const x = slotOf(s, e.id); if (x) { if (x.text !== e.text) x.was.push(x.text); x.text = e.text; x.shown = e.text.length; x.born = s.t; }
    } else if (e.op === 'ring') {
      for (const id of e.ids) { const x = slotOf(s, id); if (x) x.ring = true; }
    } else if (e.op === 'fold') {
      s.badges.push(e.label);
      s.slots = s.slots.filter((x) => x.pile || (e.group !== undefined && x.group !== e.group));
    } else if (e.op === 'pile') {
      const first = s.slots.findIndex((x) => x.group === e.group);
      s.slots = s.slots.filter((x) => x.group !== e.group);
      const p = mkSlot({ id: `pile:${e.group}`, text: e.label, state: 'on', group: 'piles' }, s.t);
      p.pile = true;
      s.slots.splice(first >= 0 ? Math.min(first, s.slots.length) : s.slots.length, 0, p);
    } else if (e.op === 'spread') {
      s.spreadTarget = 1;
    } else if (e.op === 'land') {
      e.ids.forEach((id, i) => { if (!s.landed.some((l) => l.id === id)) s.landed.push({ id, at: e.at[i]! }); });
      void ctx;
    }
  }
}

function revealVerses(vs: readonly number[] | undefined, ctx: ShellCtx): void {
  for (const v of vs ?? []) if (!ctx.verses.includes(v)) ctx.reveal(v);
}

/** 做不到时：静 1 秒，直接出经文原句。还没出现过且前面的节都已出现 → 首次出现；否则发 replay（界面淡显回顾卡，不计次数）。 */
function sayEarly(s: HState, ctx: ShellCtx, verse: number | undefined): void {
  s.hush = HUSH_SEC;
  ctx.emit({ t: 'hush' });
  if (verse === undefined) return;
  if (ctx.verses.includes(verse)) { ctx.emit({ t: 'replay', verse }); return; }
  if (ctx.act.verses.every((v) => v >= verse || ctx.verses.includes(v))) { ctx.reveal(verse); s.early.push(verse); }
  else ctx.emit({ t: 'replay', verse });
}

function enterBeat(s: HState, ctx: ShellCtx): void {
  const b = beatOf(s);
  s.el = 0; s.holding = false; s.chainDone = 0;
  if (!b) return;
  applyEffects(s, b.enter, ctx);
  if (b.kind === 'hold' && b.mode === 'line') { const x = slotOf(s, b.target); if (x) x.endKind = b.end; }
  if (b.kind === 'place') { const h = cardHome(s, b, ctx); s.card = { cx: h.cx, cy: h.cy, drag: false, settle: false, grab: [0, 0], flash: 0 }; } else s.card = null;
}

function finishBeat(s: HState, ctx: ShellCtx): void {
  const b = beatOf(s)!;
  applyEffects(s, b.done, ctx);
  revealVerses(b.verses, ctx);
  s.done[s.cur] = true;
  s.cur++;
  s.lock = b.readSec ?? 0;
  s.hush = 0;
  s.card = null;
  const wasHold = b.kind === 'hold' && s.holding;
  s.holding = false;
  s.carry = wasHold && s.ptr && b.overrun !== undefined ? { id: s.ptr.id, t: 0, verse: b.overrun } : null;
  ctx.emit({ t: 'beat', id: b.id });
  ctx.vibrate(12);
  enterBeat(s, ctx);
}

const holdTotal = (s: HState, b: HoldBeat): number => holdSeconds(b, b.mode === 'write' ? slotOf(s, b.target)?.text.length ?? 0 : 0);

function applyHold(s: HState, b: HoldBeat, ctx: ShellCtx): void {
  const T = holdTotal(s, b);
  const full = T <= 0 || s.el >= T - 1e-6;
  const p = full ? 1 : Math.max(0, Math.min(1, s.el / T));
  /** 已满几个（未满时最多差一个，免得浮点误差把「差一点」算成「满了」）。 */
  const cnt = (n: number): number => (full ? n : Math.min(n - 1, Math.floor(p * n)));
  const tgt = slotOf(s, b.target);
  if (b.mode === 'line' && tgt) {
    tgt.lineFrac = Math.min(1, (b.years! / s.cfg.band.lineMax!) * p);
    if (p >= 1) { if (b.end === 'stone' && !tgt.stone) { tgt.stone = true; ctx.emit({ t: 'stone', id: tgt.id }); } if (b.end === 'fade') tgt.fade = true; }
  } else if (b.mode === 'write' && tgt) {
    const len = tgt.text.length;
    const n = cnt(len);
    if (n > tgt.shown) ctx.emit({ t: 'write', id: tgt.id, n });
    tgt.shown = Math.max(tgt.shown, n);
    if (p >= 1) tgt.state = 'on';
  } else if (b.mode === 'spawn') {
    const kids = b.kids!;
    const n = cnt(kids.length);
    for (let i = s.slots.filter((x) => kids.some((k) => k.id === x.id)).length; i < n; i++) {
      s.slots.push(mkSlot(kids[i]!, s.t));
      ctx.emit({ t: 'tile', id: kids[i]!.id });
    }
  } else if (b.mode === 'chain') {
    const ch = b.chain!;
    const n = cnt(ch.length);
    while (s.chainDone < n) {
      const i = s.chainDone++;
      const cur = slotOf(s, ch[i]);
      if (cur) { cur.state = 'on'; cur.glow = 0; }
      if (b.grayPrev && i > 0) { const prev = slotOf(s, ch[i - 1]); if (prev) prev.state = 'gray'; }
      const v = b.itemVerses?.[i];
      if (v) revealVerses([v], ctx);
      ctx.emit({ t: 'chain', i });
    }
    const live = slotOf(s, ch[s.chainDone]);
    if (live) live.glow = Math.max(0, Math.min(1, p * ch.length - s.chainDone));
  }
  if (p >= 1 && s.el >= T - 1e-6) finishBeat(s, ctx);
}

function release(s: HState): void {
  s.ptr = null; s.holding = false; s.carry = null;
  if (s.card) { s.card.drag = false; s.card.settle = false; }
}

export const templateH: Template<HConfig, HState> = {
  id: 'H',
  init(ctx, cfg) {
    const bad = checkHConfig(cfg, ctx.act.verses);
    if (bad.length) throw new Error(`模板 H 配置不合法（幕 ${ctx.act.id}）：${bad.join('；')}`);
    const s: HState = {
      cfg, slots: [], badges: [], spread: 0, spreadTarget: 0, cur: 0, el: 0, done: cfg.beats.map(() => false), lock: 0, hush: 0,
      ptr: null, holding: false, carry: null, card: null, chainDone: 0, landed: [], early: [], t: 0, finished: false, committed: false,
    };
    const stored = readRoster();
    for (const i of cfg.band.inherit ?? []) {
      const r = stored.get(i.id);
      const m = mkSlot({ id: i.id, text: r?.text ?? i.text, state: r?.ghost ? 'ghost' : 'on' }, 0);
      m.was = [...(r?.was ?? [])];
      s.slots.push(m);
    }
    for (const x of cfg.band.slots ?? []) s.slots.push(mkSlot(x, 0));
    enterBeat(s, ctx);
    return s;
  },

  update(s, dt, ctx) {
    if (!(dt > 0)) return;
    s.t += dt;
    s.spread += Math.max(-1, Math.min(1, s.spreadTarget - s.spread)) * Math.min(1, dt / 1.2);
    if (s.spreadTarget === 1 && s.spread > 0.999) s.spread = 1;
    if (s.card) s.card.flash = Math.max(0, s.card.flash - dt);
    if (s.hush > 0) s.hush = Math.max(0, s.hush - dt);
    // 做完一拍后手指还按着：满 1 秒还不放 = 想让它再长，静一下，直接出那一节
    if (s.carry) {
      if (!s.ptr || s.ptr.id !== s.carry.id) s.carry = null;
      else { s.carry.t += dt; if (s.carry.t >= 1) { const v = s.carry.verse; s.carry = null; sayEarly(s, ctx, v); } }
    }
    if (s.lock > 0) { s.lock = Math.max(0, s.lock - dt); return; }
    const b = beatOf(s);
    if (!b) {
      if (!s.finished) {
        s.finished = true;
        if (s.cfg.commit && !ctx.def.dev && !s.committed) {
          s.committed = true;
          commitRoster(ctx.def.id, s.slots.filter((x) => !x.pile && (x.state === 'on' || x.state === 'ghost')).map((x) => ({ id: x.id, text: x.text, ...(x.was.length ? { was: [...x.was] } : {}), ...(x.state === 'ghost' ? { ghost: true } : {}) })));
        }
      }
      return;
    }
    if (s.hush > 0) return;
    if (b.kind === 'hold') {
      if (s.holding && s.ptr) { s.el += dt; applyHold(s, b, ctx); }
      else if (b.mode === 'ring' && s.el > 0) s.el = Math.max(0, s.el - dt * (holdTotal(s, b) / 0.5));
    } else if (b.kind === 'place' && s.card) {
      const lay = layoutOf(s, ctx).slots;
      const home = cardHome(s, b, ctx);
      const to = rectOf(lay, b.onto);
      if (!to) return;
      const tx = to.x + to.w / 2, ty = to.y + to.h / 2;
      const speed = Math.max(1, Math.hypot(tx - home.cx, ty - home.cy) / (b.sec ?? 2.5));
      const step = speed * dt;
      const c = s.card;
      const goal = c.settle ? { x: tx, y: ty } : c.drag && s.ptr ? { x: s.ptr.x - c.grab[0], y: s.ptr.y - c.grab[1] } : { x: home.cx, y: home.cy };
      const d = Math.hypot(goal.x - c.cx, goal.y - c.cy);
      if (d > 0) { const k = Math.min(1, step / d); c.cx += (goal.x - c.cx) * k; c.cy += (goal.y - c.cy) * k; }
      if (c.drag || c.settle) {
        // 到位 = 新名牌的中心落进目标格的中心（重物按速度上限走，所以不会比 sec 更快）
        if (Math.hypot(c.cx - tx, c.cy - ty) < 3) {
          const x = slotOf(s, b.onto);
          if (x) { if (x.text !== b.card.text) x.was.push(x.text); x.text = b.card.text; x.shown = x.text.length; x.born = s.t; x.state = b.keepGhost ? 'ghost' : 'on'; }
          ctx.emit({ t: 'place', id: b.onto });
          s.holding = false;
          finishBeat(s, ctx);
        }
      }
    }
  },

  pointer(s, ev: ShellPointer, ctx) {
    if (ev.kind === 'cancel') { release(s); return; }
    if (ev.kind === 'down') {
      s.ptr = { id: ev.id, x: ev.sx, y: ev.sy, t0: s.t, hit: false };
      s.carry = null;
      const b = beatOf(s);
      if (!b || s.lock > 0 || s.hush > 0 || s.finished) return;
      const hs = hotspotsOf(s, ctx);
      const hit = (id: string): boolean => { const h = hs.find((x) => x.id === id); return !!h && inRect(h, ev.sx, ev.sy); };
      if (b.kind === 'tap') s.ptr.hit = hit(b.id);
      else if (b.kind === 'hold') { s.ptr.hit = hit(b.id); s.holding = s.ptr.hit; }
      else if (b.kind === 'place' && s.card && hit(b.id)) {
        s.ptr.hit = true;
        s.card.drag = true;
        s.card.grab = [ev.sx - s.card.cx, ev.sy - s.card.cy];
      }
      return;
    }
    if (!s.ptr || s.ptr.id !== ev.id) return;
    if (ev.kind === 'move') { s.ptr.x = ev.sx; s.ptr.y = ev.sy; return; }
    // up
    const b = beatOf(s);
    const dur = s.t - s.ptr.t0;
    const wasHit = s.ptr.hit;
    if (b && wasHit && s.lock <= 0 && s.hush <= 0) {
      if (b.kind === 'tap') {
        const h = hotspotsOf(s, ctx).find((x) => x.id === b.id);
        if (h && inRect(h, ev.sx, ev.sy, 8)) finishBeat(s, ctx);
      } else if (b.kind === 'place' && s.card?.drag) {
        // 松手时手指在目标格上：新名牌落定进去；否则推回去
        const to = rectOf(layoutOf(s, ctx).slots, b.onto);
        if (to && inRect(to, ev.sx, ev.sy, 8)) { s.card.settle = true; s.card.drag = false; s.ptr = null; return; }
        // 松手在别的格上：推回去，静一下，出那一节（只许目标格接受）；松在空处只是回到原位
        const lay = layoutOf(s, ctx).slots;
        const cd = s.card;
        if (lay.some((r) => r.id !== b.onto && (inRect(r, ev.sx, ev.sy) || inRect(r, cd.cx, cd.cy)))) { cd.flash = 0.6; sayEarly(s, ctx, b.wrong ?? b.overrun); }
      } else if (b.kind === 'hold' && b.mode !== 'ring' && dur < TAP_SEC && s.el === 0) {
        // 只是点一下：往前挪一小格（约 5%，涌出名牌至少一张）
        const T = holdTotal(s, b);
        s.el = Math.min(T * 0.999, b.mode === 'spawn' ? (b.sec ?? 0.3) : T * NUDGE);
        applyHold(s, b, ctx);
      }
    }
    release(s);
  },

  done: (s) => s.finished,

  hotspots: (s, ctx) => hotspotsOf(s, ctx),

  draw(s, layer: DrawLayer, ctx) { drawBand(s, layer, ctx, layoutOf(s, ctx), cardState(s, ctx)); },

  hint(s, ctx): ShellHint | null {
    const b = beatOf(s);
    const text = b ? b.hint ?? ctx.act.hint.start : ctx.act.hint.done ?? '';
    return { text, button: null, chips: null, tone: 'normal' };
  },

  validate(s, ctx) {
    const bad: string[] = [];
    const n = s.cfg.beats.length;
    const fin = (x: number): boolean => Number.isFinite(x);
    if (!Number.isInteger(s.cur) || s.cur < 0 || s.cur > n) bad.push(`当前拍 ${s.cur} 不合法（共 ${n} 拍）`);
    if (s.done.filter(Boolean).length !== s.cur || s.done.some((d, i) => d !== (i < s.cur))) bad.push('做完的拍数与当前拍不一致（有拍被跳过或重复）');
    if (!fin(s.el) || s.el < 0) bad.push(`本拍按住秒数 ${s.el} 不合法`);
    const b = beatOf(s);
    if (b?.kind === 'hold' && s.el > holdTotal(s, b) + 1e-6) bad.push(`本拍按住秒数 ${s.el.toFixed(2)} 超过满量 ${holdTotal(s, b).toFixed(2)}`);
    if (!fin(s.lock) || s.lock < 0 || s.lock > 3.5) bad.push(`停顿秒数 ${s.lock} 不合法`);
    if (!fin(s.hush) || s.hush < 0 || s.hush > HUSH_SEC + 1e-6) bad.push(`静默秒数 ${s.hush} 不合法`);
    if (!fin(s.spread) || s.spread < 0 || s.spread > 1) bad.push(`分开程度 ${s.spread} 不合法`);
    if (s.slots.length > s.cfg.band.cap) bad.push(`带上有 ${s.slots.length} 格，超过 cap ${s.cfg.band.cap}`);
    const ids = new Set<string>();
    let stones = 0;
    for (const x of s.slots) {
      if (ids.has(x.id)) bad.push(`格 id「${x.id}」重复`);
      ids.add(x.id);
      if (!['on', 'dim', 'empty', 'ghost', 'gray'].includes(x.state)) bad.push(`格「${x.id}」状态 ${String(x.state)} 不合法`);
      if (!(x.shown >= 0 && x.shown <= x.text.length)) bad.push(`格「${x.id}」写出 ${x.shown} 字，超出名字长度 ${x.text.length}`);
      if (!fin(x.lineFrac) || x.lineFrac < 0 || x.lineFrac > 1) bad.push(`格「${x.id}」线长 ${x.lineFrac} 不合法`);
      if (x.stone) { stones++; if (x.endKind !== 'stone') bad.push(`格「${x.id}」落了石子，但这一行经文没写「就死了」（end≠stone）`); if (x.lineFrac <= 0) bad.push(`格「${x.id}」线没有长就落了石子`); }
      if (x.fade && x.endKind !== 'fade') bad.push(`格「${x.id}」线尾淡出，但配置不是 fade`);
      if (x.state === 'empty' && x.shown >= x.text.length && x.text.length > 0) bad.push(`格「${x.id}」名字写满了却还是空位`);
    }
    const stoneBeats = s.cfg.beats.filter((q, i) => q.kind === 'hold' && q.mode === 'line' && q.end === 'stone' && (i < s.cur)).length;
    if (stones > stoneBeats) bad.push(`石子 ${stones} 颗，多于已做完的「就死了」行数 ${stoneBeats}`);
    if (s.holding && !s.ptr) bad.push('按住状态还在，但手指已经抬起（取消 / 抬起没有清干净）');
    if (s.card?.drag && !s.ptr) bad.push('新名牌还在被拖着，但手指已经抬起');
    if (s.carry && !s.ptr) bad.push('做完后的续按记录还在，但手指已经抬起');
    if (s.card && b?.kind !== 'place') bad.push('不在拖放这一拍，却还有新名牌');
    if (s.card && (!fin(s.card.cx) || !fin(s.card.cy))) bad.push('新名牌位置不是有限数');
    if (s.finished && (s.cur !== n || s.lock > 0)) bad.push('本幕标成做完，但还有拍没做 / 还在停顿');
    // 经文：手先做，做完才出（提前出现的只有「做不到」时的那一节）
    const act = ctx.act.verses;
    const vs = ctx.verses;
    for (let i = 1; i < vs.length; i++) if (vs[i]! <= vs[i - 1]!) bad.push(`已出现的经文次序不对：${vs.join(',')}`);
    const mine = vs.filter((v) => act.includes(v));
    s.cfg.beats.forEach((q, i) => {
      const own = [...(q.verses ?? []), ...(q.kind === 'hold' && q.mode === 'chain' ? (q.itemVerses ?? []).filter(Boolean) : [])];
      if (i < s.cur) { for (const v of q.verses ?? []) if (!vs.includes(v)) bad.push(`第 ${i + 1} 拍已做完，经文 ${v} 却没出现`); }
      else if (i > s.cur || !(q.kind === 'hold' && q.mode === 'chain')) { for (const v of own) if (mine.includes(v) && !s.early.includes(v)) bad.push(`第 ${i + 1} 拍还没做完，经文 ${v} 已经出现（手没做先出经文）`); }
    });
    return bad;
  },

  snapshot: (s) => ({
    cur: s.cur, el: Number(s.el.toFixed(3)), lock: s.lock, done: [...s.done], finished: s.finished, badges: [...s.badges], spread: s.spread, landed: s.landed.map((l) => l.id),
    slots: s.slots.map((x) => ({ id: x.id, text: x.text, state: x.state, shown: x.shown, line: Number(x.lineFrac.toFixed(4)), stone: x.stone, fade: x.fade, ring: x.ring, pile: x.pile, was: [...x.was] })),
  }),
};

function cardState(s: HState, ctx: ShellCtx): { rect: Rect; text: string; flash: number } | null {
  const b = beatOf(s);
  if (!s.card || b?.kind !== 'place') return null;
  const h = cardHome(s, b, ctx);
  return { rect: { x: s.card.cx - h.w / 2, y: s.card.cy - h.h / 2, w: h.w, h: h.h }, text: b.card.text, flash: s.card.flash };
}

/** 一拍的热点。live = 这一拍正在做；做完的拍（live=false）热点保留在原位（目标格没了就放在带的中央），只是按下去没有反应——
 *  自动通关与乱点之后从中间接着玩，要找得到前面几拍的目标。 */
function beatSpots(s: HState, ctx: ShellCtx, b: HBeat, live: boolean): Hotspot[] {
  const z = sizeOf(ctx);
  const L = layoutOf(s, ctx);
  const fallback: Rect = { x: z.vw / 2 - 28, y: (L.area.y0 + L.area.y1) / 2 - 28, w: 56, h: 56 };
  const one = (r: Rect | undefined, id = b.id): Hotspot[] => [{ id, ...clampRect(r ?? fallback, z) }];
  if (b.kind === 'hold' && b.mode === 'chain') {
    const y0 = L.area.y0 - 8;
    return one({ x: 0, y: y0, w: z.vw, h: Math.max(MIN_HIT, L.area.y1 - y0) });
  }
  if (b.kind === 'place') {
    const to = rectOf(L.slots, b.onto);
    const c = live ? cardState(s, ctx) : null;
    return [...one(c ? c.rect : to), ...one(to, `${b.id}-to`)];
  }
  if (b.onMover) {
    // 点击区放在活物身上：只取它的屏幕位置（会动的东西由外壳画、外壳动）
    try { return one(moverHotspots(ctx, [b.onMover])[0]); } catch { return one(undefined); }
  }
  return one(rectOf(L.slots, b.target));
}

function hotspotsOf(s: HState, ctx: ShellCtx): Hotspot[] {
  const out: Hotspot[] = [];
  for (let i = 0; i < s.cur && i < s.cfg.beats.length; i++) out.push(...beatSpots(s, ctx, s.cfg.beats[i]!, false));
  const b = beatOf(s);
  if (b && s.lock <= 0 && !s.finished) out.push(...beatSpots(s, ctx, b, true));
  return out;
}

export type { SlotState };
