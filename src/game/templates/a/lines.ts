/**
 * 模板 A 的「走遍」变体（config 不写 mode，或写 mode: "lines"；第 13 章幕 5「走遍这地」用）：B0-5b 迁入时的最小实现，逻辑原样保留。
 * 玩家一笔一笔拖，会动的东西沿章数据给的折线一步一步走（脚步按自然步速迈，不滑步），一条线走完才开下一条，
 * 全走完镜头拉回、把整条路迹摆在眼前停一会儿，再出最后一节经文。数值（手指带着走 0.8 倍、去起点的自动步行 1.5 倍、缩放、停留秒数）都在 config 里。
 */
import type { CameraGoal } from '../../../engine/shell/camera';
import { drawTrails, type TrailDraw } from '../../../engine/shell/overlays';
import { drawDust, drawGuideLines, drawHighlight } from '../../../engine/shell/overlaysFx';
import { pointAlong, polyLen, projectAlong } from '../../shell/path';
import type { ShellCtx, ShellHint, ShellPointer, Template } from '../../shell/types';
import { moverHotspots, pointHotspot, Timers } from '../shared';

export interface ALinesConfig {
  /** 不写或写 lines = 走遍变体（与 route 变体区分）。 */
  mode?: 'lines';
  mover: string;
  /** 每条线 = 站点 id 的连线。 */
  lines: string[][];
  zoom: number;
  /** 手指带着走时的最大步速 / 去起点的自动步行（都是自然步速的倍数）。 */
  speed: number;
  autoSpeed: number;
  /** 走完以后镜头拉回、整条路迹停多久再出最后一节。 */
  revealSec: number;
  verse: number;
  /** 尘沙铺满程度（上一幕留下的）。 */
  dust?: number;
  /** 1 公里 = 多少世界单位（提示条里的「已走 / 全长」用）。 */
  unit: number;
  hints: { auto: string; lines: string[] };
}

export interface ALinesState {
  cfg: ALinesConfig;
  step: 'walk' | 'walk_done';
  t: number;
  timers: Timers;
  pts: (readonly [number, number])[][];
  line: number;
  p: number;
  auto: boolean;
  done: boolean[];
  walked: number[];
  trails: TrailDraw[];
  ptr: { id: number; sx: number; sy: number } | null;
  finished: boolean;
}

const view = (ctx: ShellCtx) => ({ zoom: ctx.camera.zoom, sprite: ctx.camera.sprite });

function ensureTrail(s: ALinesState, i: number): void {
  const pts = s.pts[i]!;
  if (!s.trails.some((t) => t.pts[0] === pts[0])) s.trails.push({ pts: [...pts], len: 0, kind: 'abram' });
}

function followWalker(s: ALinesState, ctx: ShellCtx, rate = 2.6): void {
  const m = ctx.mover(s.cfg.mover);
  ctx.camera.glideTo({ x: m.x, y: m.y, zoom: s.cfg.zoom }, rate);
}

function finishLine(s: ALinesState, ctx: ShellCtx): void {
  s.done[s.line] = true;
  s.ptr = null;
  ctx.vibrate(20);
  ctx.emit({ t: 'line', line: s.line });
  if (s.line < s.pts.length - 1) {
    s.line++; s.p = 0; s.auto = true;
    ensureTrail(s, s.line);
  } else {
    // 走完：镜头拉回，把整条路迹摆在眼前，停一会儿再出最后一节
    s.step = 'walk_done';
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const l of s.pts) for (const q of l) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    ctx.camera.glideTo(ctx.camera.fitGoal(x0, y0, x1, y1) as CameraGoal, 1.1);
    s.timers.after(s.t, s.cfg.revealSec, () => { s.finished = true; ctx.reveal(s.cfg.verse); });
  }
}

export const linesTemplate: Template<ALinesConfig, ALinesState> = {
  id: 'A',
  init(ctx, cfg) {
    const s: ALinesState = {
      cfg, step: 'walk', t: 0, timers: new Timers(),
      pts: cfg.lines.map((l) => l.map((id) => { const p = ctx.site(id); return [p.x, p.y] as const; })),
      line: 0, p: 0, auto: true, done: cfg.lines.map(() => false), walked: cfg.lines.map(() => 0), trails: [], ptr: null, finished: false,
    };
    ensureTrail(s, 0);
    ctx.camera.locked = true;
    followWalker(s, ctx, 1.6);
    return s;
  },

  update(s, dt, ctx) {
    s.t += dt;
    s.timers.run(s.t);
    if (s.step !== 'walk') return;
    const line = s.pts[s.line]!;
    const a = line[0]!;
    const ab = ctx.mover(s.cfg.mover);
    // 步速由「自然步速」定：自动走 ≤ 1.5 倍，手指带着走最多 0.8 倍（再快脚就滑了）；不论手指多快，一条线都得一步步走完
    const nat = ab.naturalSpeed(view(ctx));
    if (s.auto) {
      if (ab.chase(a[0], a[1], dt, nat * s.cfg.autoSpeed, 6) < 1.5) { ab.snapTo(a[0], a[1]); s.auto = false; }
    } else {
      // 手指带着走，但脚步不会瞬移：位置向手指对应的点靠拢，速度有上限，起停有缓动
      const t = pointAlong(line, polyLen(line) * s.p);
      const d = ab.chase(t.x, t.y, dt, nat * s.cfg.speed, 6);
      s.walked[s.line] = Math.max(s.walked[s.line]!, projectAlong(line, ab.x, ab.y));
      const tr = s.trails.find((x) => x.pts[0] === line[0]);
      if (tr) tr.len = Math.max(tr.len, s.walked[s.line]!);
      if (s.p >= 0.995 && d < 2) finishLine(s, ctx);
    }
    if (s.step === 'walk') followWalker(s, ctx);
  },

  pointer(s, ev: ShellPointer, ctx) {
    if (ev.kind === 'down') { s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy }; return; }
    const p = s.ptr;
    if (!p || p.id !== ev.id) return;
    if (ev.kind !== 'move') { s.ptr = null; return; }
    const dx = ev.sx - p.sx, dy = ev.sy - p.sy;
    if (s.step === 'walk') {
      if (s.auto) { p.sx = ev.sx; p.sy = ev.sy; return; }
      const line = s.pts[s.line]!;
      const L = polyLen(line);
      const here = pointAlong(line, L * s.p);
      // 手指沿虚线方向挪一段，走的人就沿虚线走一段（比例略大，一划就够长）
      const along = (dx * here.ux + dy * here.uy) * 1.15 / ctx.camera.zoom;
      s.p = Math.max(0, Math.min(1, s.p + along / L));
    }
    p.sx = ev.sx; p.sy = ev.sy;
  },

  done: (s) => s.finished,

  hotspots(s, ctx) {
    const out = moverHotspots(ctx, ctx.act.movers.filter((m) => m.species === 'patriarch' || m.species === 'lot').map((m) => m.id));
    if (s.step === 'walk') {
      // 拖动的起终点（自动通关用）：沿当前这条线的方向，走的人前后各 60 像素
      const m = ctx.mover(s.cfg.mover), c = ctx.camera.toScreen(m.x, m.y);
      const line = s.pts[s.line]!;
      const d = pointAlong(line, polyLen(line) * s.p);
      out.push(pointHotspot('walk-from', c.x - d.ux * 60, c.y - d.uy * 60), pointHotspot('walk-to', c.x + d.ux * 60, c.y + d.uy * 60));
    }
    return out;
  },

  hint(s): ShellHint | null {
    if (s.step !== 'walk') return null;
    const H = (text: string): ShellHint => ({ text, button: null, chips: null, tone: 'normal' });
    if (s.auto) return H(s.cfg.hints.auto);
    const u = s.cfg.unit;
    const km = Math.round(s.walked[s.line]! / u), all = Math.round(polyLen(s.pts[s.line]!) / u);
    return H(`${s.cfg.hints.lines[s.line] ?? ''} · ${km} / ${all} 公里`);
  },

  drawUnder(s, layer) {
    drawTrails(layer.ctx, layer.cam, s.trails);
    if (s.step === 'walk') drawGuideLines(layer.ctx, layer.cam, s.pts, s.line, layer.time);
  },

  draw(s, layer, ctx) {
    if (s.step === 'walk') { const m = ctx.mover(s.cfg.mover); drawHighlight(layer.ctx, layer.cam, m.x, m.y); }
    if (s.cfg.dust) drawDust(layer.ctx, layer.cam, s.cfg.dust, layer.time);
  },

  validate(s, ctx) {
    const bad: string[] = [];
    const fin = (n: string, v: number) => { if (!Number.isFinite(v)) bad.push(`${n} 不是有限数字：${v}`); };
    const range = (n: string, v: number, lo: number, hi: number) => { fin(n, v); if (Number.isFinite(v) && (v < lo - 1e-6 || v > hi + 1e-6)) bad.push(`${n}=${v} 超出 [${lo}, ${hi}]`); };
    if (!['walk', 'walk_done'].includes(s.step)) bad.push(`本幕不该出现步骤 ${s.step}`);
    fin('time', s.t); if (s.t < 0) bad.push(`游戏时间为负：${s.t}`);
    range('walk.p', s.p, 0, 1);
    if (!Number.isInteger(s.line) || s.line < 0 || s.line >= s.pts.length) bad.push(`walk.line=${s.line}`);
    s.walked.forEach((w, i) => range(`walked[${i}]`, w, 0, polyLen(s.pts[i]!) + 1));
    if (s.step === 'walk_done' && !s.done.every(Boolean)) bad.push('walk_done 但线没有都走完');
    if (s.done.some((d, i) => d && s.done.slice(0, i).some((e) => !e))) bad.push('后一条线走完了，前一条没走完');
    if (s.step === 'walk_done' && ctx.verses.includes(s.cfg.verse) && !s.finished) bad.push(`第 ${s.cfg.verse} 节在走完停留前就出现了`);
    for (const [i, t] of s.trails.entries()) { fin(`trails[${i}].len`, t.len); if (t.len < 0) bad.push(`trails[${i}].len 为负`); }
    for (const t of s.timers.list) { if (!Number.isFinite(t.at)) bad.push(`计时器时间不是有限数字：${t.at}`); else if (t.at > s.t + 120) bad.push(`计时器排在 ${(t.at - s.t).toFixed(0)} 秒以后（异常远）`); }
    return bad;
  },

  snapshot: (s) => ({
    step: s.step, t: s.t, walk: { line: s.line, p: s.p, auto: s.auto, done: [...s.done] }, walked: [...s.walked],
    walkLengths: s.pts.map((l) => polyLen(l)), pointer: s.ptr ? s.ptr.id : null, timers: s.timers.list.map((x) => x.at),
  }),
};
