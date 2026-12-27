/**
 * 模板 I「vision」的逻辑（纯逻辑，不碰 DOM 与画布；画法在 visionDraw.ts）。
 * 一幕 = 一串步骤（lift 往上划 → hold 按住 → unfold 自己展开 → still 静一下 → tap 逐个点 → turn 读完点一下 → gaze 举目停留），
 * 每个步骤做完才进下一个；经文挂在步骤上（marks），做在前、出在后；一切时间都按 dt 走（与帧率无关；外壳每帧 dt 最多 0.05 秒）。
 * 只看不造：没有任何一步让玩家造出东西；做不到时画面静一下，经文原句出来（不弹失败框、不扣分、不重来）。
 */
import type { CameraGoal } from '../../../engine/shell/camera';
import type { Hotspot, ShellCtx, ShellHint, ShellPointer } from '../../shell/types';
import { checkVisionConfig, DEFAULT_HIT, MIN_HIT, type IVision, type VItem, type VStage } from './visionConfig';

export interface VPtr { id: number; sx: number; sy: number; ax: number; ay: number; p0: number; downItem: string | null; moved: number; born: number }

export interface VState {
  cfg: IVision;
  /** 当前步骤序号（= stages.length 表示全部做完、在落回）。 */
  idx: number;
  /** 本步骤已过的时间；整幕时间。 */
  st: number;
  t: number;
  /** lift：p = 已升进度（线性，受速度上限），target = 手指给的目标，v = 画面升起程度（0–1，含越到顶越慢）。 */
  p: number;
  target: number;
  v: number;
  vFrom: number;
  /** 画面整体抬起的程度（松手后天幕沉回用）与手指是否按着。 */
  lifted: number;
  holding: boolean;
  /** hold 累计；unfold 进度与是否已开始；still / gaze 进度；turn 是否点过。 */
  held: number;
  u: number;
  unfolding: boolean;
  g: number;
  turned: boolean;
  /** 本步骤达到过的最大完成度（经文的 at 看它；hold 会退，完成度退了经文也不收回）。 */
  fmax: number;
  /** 本步骤里手真的碰过（手先做的凭据）。 */
  touched: boolean;
  /** tap：每个静物的亮度（0–1，渐亮）与是否点过。 */
  lit: Record<string, number>;
  tapped: Record<string, boolean>;
  /** 已出现的 marks 数（按 stages 内顺序），与每个步骤已出现的个数。 */
  fired: number[];
  /** 当前画面序号、上一幅与切换进度（淡入）。 */
  scene: number;
  scenePrev: number;
  sceneFade: number;
  /** 虹画出来的最大进度（画完留着）、梯子横档明暗的强度（读段里停住）。 */
  arcU: number;
  waveGain: number;
  /** 落回：0 → 1。 */
  settle: number;
  finished: boolean;
  ptr: VPtr | null;
  lastLockTry: number;
  /** 举目前的镜头位置（落回用）。 */
  home: CameraGoal | null;
  lookGoal: CameraGoal | null;
}

export const stageOf = (s: VState): VStage | null => s.cfg.stages[s.idx] ?? null;
const sizeOf = (it: VItem): number => it.size ?? DEFAULT_HIT;
/** 玩的区域：顶栏与底部提示条 / 经文卡之间（手指要在这里拖，热点也只放在这里）。 */
const playArea = (cam: ShellCtx['camera']): { top: number; bot: number; h: number } => {
  const top = cam.insetTop, bot = Math.max(top + 120, cam.vh - cam.insetBottom);
  return { top, bot, h: bot - top };
};
const padY = (cam: ShellCtx['camera']): number => { const a = playArea(cam); return a.top + a.h * 0.4; };
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/** 画面升起的曲线：越到顶越慢（resist 越大，顶上越「沉」）；p 本身是线性、受速度上限的，最短用时由 p 决定。 */
export const easeLift = (p: number, resist: number): number => 1 - Math.pow(1 - clamp01(p), 1 + resist * 2);

function resetStage(s: VState): void {
  s.fmax = 0; s.st = 0; s.p = 0; s.target = 0; s.held = 0; s.u = 0; s.unfolding = false; s.g = 0; s.turned = false; s.touched = false;
  s.lit = {}; s.tapped = {};
}

export function initVision(ctx: ShellCtx, cfg: IVision): VState {
  const bad = checkVisionConfig(cfg, ctx.act.verses);
  if (bad.length) throw new Error(`第 ${ctx.def.id} 章幕 ${ctx.act.id} 的模板 I（vision）配置不合法：\n  - ${bad.join('\n  - ')}`);
  const s: VState = {
    cfg, idx: 0, st: 0, t: 0, p: 0, target: 0, v: cfg.raised ? 1 : 0, vFrom: cfg.raised ? 1 : 0, lifted: 1, holding: false, held: 0, u: 0, unfolding: false, g: 0, turned: false, touched: false,
    lit: {}, tapped: {}, fmax: 0, fired: cfg.stages.map(() => 0), scene: cfg.stages[0]!.scene ?? 0, scenePrev: -1, sceneFade: 1, arcU: 0, waveGain: 1, settle: 0, finished: false,
    ptr: null, lastLockTry: -9, home: null, lookGoal: null,
  };
  ctx.camera.locked = true;
  s.home = { x: ctx.camera.x, y: ctx.camera.y, zoom: ctx.camera.zoom };
  enterStage(s, ctx);
  return s;
}

function enterStage(s: VState, ctx: ShellCtx): void {
  resetStage(s);
  const st = stageOf(s);
  if (!st) return;
  const sc = st.scene ?? s.scene;
  if (sc !== s.scene) { s.scenePrev = s.scene; s.scene = sc; s.sceneFade = 0; }
  s.vFrom = s.v;
  if (s.ptr) { s.ptr.p0 = 0; s.ptr.ay = s.ptr.sy; s.ptr.moved = 0; }
  if (st.kind === 'gaze') {
    const p = ctx.site(st.look);
    s.lookGoal = { x: p.x, y: p.y, zoom: st.zoom };
    ctx.camera.glideTo(s.lookGoal, 2.6);
  }
  if (st.kind === 'tap') for (const id of st.items) { s.lit[id] = 0; s.tapped[id] = false; }
}

/** 当前步骤的完成度 0–1（经文的 at 与完成条件都看它）。 */
export function stageFrac(s: VState): number {
  const st = stageOf(s);
  if (!st) return 1;
  switch (st.kind) {
    case 'lift': return clamp01(s.p);
    case 'hold': return clamp01(s.held / st.sec);
    case 'unfold': return clamp01(s.u);
    case 'still': case 'gaze': return clamp01(s.g);
    case 'tap': return st.items.length ? st.items.filter((id) => s.tapped[id]).length / st.items.length : 1;
    case 'turn': return s.turned ? 1 : 0;
  }
}

/** 步骤是否做完：完成度到 1，且（hold 之外的）额外条件满足。 */
function stageComplete(s: VState, ctx: ShellCtx): boolean {
  const st = stageOf(s);
  if (!st) return true;
  if (stageFrac(s) < 1) return false;
  if (st.kind === 'unfold' && st.endRelease && s.holding) return false;
  if (st.kind === 'tap' && st.items.some((id) => (s.lit[id] ?? 0) < 1)) return false;
  void ctx;
  return true;
}

function fireMarks(s: VState, ctx: ShellCtx, final: boolean): void {
  const st = stageOf(s);
  if (!st?.marks) return;
  const f = s.fmax;
  while (s.fired[s.idx]! < st.marks.length) {
    const m = st.marks[s.fired[s.idx]!]!;
    if (!final && f < (m.at ?? 1)) break;
    if (!final && (m.at ?? 1) >= 1) break; // 到 1 的那一条只在步骤做完时出
    ctx.reveal(m.verse);
    s.fired[s.idx] = s.fired[s.idx]! + 1;
  }
}

export function updateVision(s: VState, dt: number, ctx: ShellCtx): void {
  s.t += dt;
  s.waveGain += (1 - s.waveGain) * (1 - Math.exp(-dt / 0.4));
  if (s.sceneFade < 1) s.sceneFade = Math.min(1, s.sceneFade + dt / 1.2);
  const st = stageOf(s);
  if (!st) {
    // 全部做完：叠层落回
    s.settle = Math.min(1, s.settle + dt / (s.cfg.settleSec ?? 3));
    s.v = s.vFrom * (1 - s.settle);
    s.lifted = 1;
    if (s.settle >= 1) s.finished = true;
    return;
  }
  s.st += dt;
  s.waveGain += ((st.quiet ? 0 : 1) - s.waveGain) * (1 - Math.exp(-dt / 0.4));
  s.arcU = Math.max(s.arcU, st.kind === 'unfold' ? s.u : 0);
  // 天幕：按住时升满，松手 1.5 秒内缓慢沉回，再按再升（只有要手按住的步骤这样）；别的步骤保持升满
  const sink = st.kind === 'hold' || (st.kind === 'unfold' && st.start === 'hold');
  s.lifted += ((sink && !s.holding ? 0 : 1) - s.lifted) * (1 - Math.exp(-dt / 0.5));
  switch (st.kind) {
    case 'lift': {
      const resist = st.resist ?? 0.5;
      // 手指给目标，升起速度有上限（最短 liftSec 秒从头到顶）；到不了的不勉强，松手就停在原处
      const cap = dt / st.liftSec;
      if (s.p < s.target) s.p = Math.min(1, s.p + Math.min(cap, s.target - s.p));
      const to = st.to ?? 1;
      s.v = s.vFrom + (to - s.vFrom) * easeLift(s.p, resist);
      break;
    }
    case 'hold':
      if (s.holding) { s.held = Math.min(st.sec, s.held + dt); s.touched = true; }
      else if (st.decay) s.held = Math.max(0, s.held - dt * st.decay * st.sec);
      break;
    case 'unfold':
      if (!s.unfolding && (st.start === 'auto' || s.holding)) s.unfolding = true;
      if (s.unfolding) s.u = Math.min(1, s.u + dt / st.sec);
      break;
    case 'still': case 'gaze': s.g = Math.min(1, s.g + dt / st.sec); break;
    case 'tap':
      for (const id of st.items) if (s.tapped[id]) s.lit[id] = Math.min(1, (s.lit[id] ?? 0) + dt / 0.4);
      break;
    case 'turn': break;
  }
  s.fmax = Math.max(s.fmax, stageFrac(s));
  fireMarks(s, ctx, false);
  if (stageComplete(s, ctx)) {
    fireMarks(s, ctx, true);
    if (st.kind === 'gaze' && s.home) ctx.camera.glideTo(s.home, 2.6);
    s.idx++;
    enterStage(s, ctx);
    if (!stageOf(s)) s.vFrom = s.v;
  }
}

// ---------- 指针 ----------
/** 屏幕位置 → 叠层静物所在屏幕点（叠层按升起程度向下滚）：x、y 是比例位置。 */
export function itemScreen(s: VState, ctx: ShellCtx, it: VItem): { x: number; y: number } {
  const cam = ctx.camera;
  const H = (s.cfg.scenes[s.scene]?.height ?? 1) * cam.vh;
  const off = (H - cam.vh) * (1 - s.v);
  return { x: it.x * cam.vw, y: it.y * H - off };
}

function tapHit(s: VState, ctx: ShellCtx, sx: number, sy: number): string | null {
  const st = stageOf(s);
  if (!st || st.kind !== 'tap') return null;
  const items = s.cfg.scenes[s.scene]?.items ?? [];
  for (const id of st.items) {
    const it = items.find((q) => q.id === id);
    if (!it || s.tapped[id]) continue;
    const p = itemScreen(s, ctx, it), r = Math.max(sizeOf(it), MIN_HIT) / 2;
    if (Math.abs(sx - p.x) <= r && Math.abs(sy - p.y) <= r) return id;
  }
  return null;
}

export function pointerVision(s: VState, ev: ShellPointer, ctx: ShellCtx): void {
  const st = stageOf(s);
  if (ev.kind === 'down') {
    s.ptr = { id: ev.id, sx: ev.sx, sy: ev.sy, ax: ev.sx, ay: ev.sy, p0: s.p, downItem: tapHit(s, ctx, ev.sx, ev.sy), moved: 0, born: s.idx };
    s.holding = true;
    if (st?.kind === 'lift') { s.touched = true; s.target = Math.max(s.target, s.p); }
    return;
  }
  const p = s.ptr;
  if (!p || p.id !== ev.id) return;
  if (ev.kind === 'move') {
    p.moved += Math.hypot(ev.sx - p.sx, ev.sy - p.sy);
    p.sx = ev.sx; p.sy = ev.sy;
    if (st?.kind === 'lift') {
      s.touched = true;
      const travel = (st.travel ?? 0.55) * playArea(ctx.camera).h;
      // 只往上有效：往下拖不会把画面拉回去（梦只往上）
      s.target = Math.max(s.target, Math.min(1, p.p0 + (p.ay - ev.sy) / travel));
    } else if (st && (st.kind === 'still' || st.kind === 'gaze') && ctx.camera.locked && p.moved > 6 && s.t - s.lastLockTry > 0.5) {
      ctx.lockTry(); s.lastLockTry = s.t; p.moved = 0;
    }
    return;
  }
  // up | cancel：手离开。取消不算「做完」，也不留残余（目标收回到当前进度）
  s.holding = false;
  // 只认「在本步骤里按下」的那一下：上一步留下的手指抬起，不算点了本步骤的东西
  if (ev.kind === 'up' && st && p.born === s.idx) {
    if (st.kind === 'tap' && p.downItem && tapHit(s, ctx, ev.sx, ev.sy) === p.downItem) { s.tapped[p.downItem] = true; s.touched = true; ctx.vibrate(14); }
    else if (st.kind === 'turn' && s.st >= st.dwell && p.moved < 12) { s.turned = true; s.touched = true; }
  }
  s.target = s.p;
  s.ptr = null;
}

// ---------- 热点、提示 ----------
export function hotspotsVision(s: VState, ctx: ShellCtx): Hotspot[] {
  const st = stageOf(s);
  const cam = ctx.camera;
  if (!st) return [];
  const rect = (id: string, cx: number, cy: number, w: number, h: number): Hotspot => ({ id, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h });
  // 拖动的起终点（自动通关与 QA 用）：玩的区域底部往上拖 travel 的高度；lift-c 比 lift-b 再高一点（手指停在顶端不动）。
  // 往上划做完以后手指常还停在顶端，所以本幕里已经到过往上划的步骤，这三个点一直都在（只给自动通关找位置用，后面的步骤不看它）
  const lifts = s.cfg.stages.slice(0, s.idx + 1).filter((q): q is Extract<VStage, { kind: 'lift' }> => q.kind === 'lift');
  const lift = lifts[lifts.length - 1];
  const out: Hotspot[] = [];
  if (lift) {
    const a = playArea(cam), ay = a.bot - 28, by = Math.max(a.top + 28, ay - (lift.travel ?? 0.55) * a.h - 10);
    out.push(rect('lift-a', cam.vw / 2, ay, 56, 56), rect('lift-b', cam.vw / 2, by, 56, 56), rect('lift-c', cam.vw / 2, by - 4, 56, 56));
  }
  switch (st.kind) {
    case 'lift': return out;
    case 'hold': return [...out, rect('hold', cam.vw / 2, padY(cam), 120, 120)];
    case 'unfold': return st.start === 'hold' && !s.unfolding ? [...out, rect('hold', cam.vw / 2, padY(cam), 120, 120)] : out;
    case 'turn': return s.st >= st.dwell && !s.turned ? [...out, rect('turn', cam.vw / 2, padY(cam), 120, 120)] : out;
    case 'tap': {
      const items = s.cfg.scenes[s.scene]?.items ?? [];
      for (const id of st.items) {
        const it = items.find((q) => q.id === id);
        if (!it || s.tapped[id]) continue;
        const p = itemScreen(s, ctx, it), z = Math.max(sizeOf(it), MIN_HIT);
        out.push(rect(`item-${id}`, p.x, p.y, z, z));
      }
      return out;
    }
    default: return out;
  }
}

export function hintVision(s: VState): ShellHint | null {
  const st = stageOf(s);
  if (!st) return null;
  const text = st.kind === 'unfold' && s.u >= 1 && st.endRelease && s.holding ? '把手拿开' : (st.hint ?? '');
  let chips: ShellHint['chips'] = null;
  if (st.kind === 'tap') {
    const items = s.cfg.scenes[s.scene]?.items ?? [];
    chips = st.items.map((id) => ({ label: items.find((q) => q.id === id)?.label ?? '·', on: !!s.tapped[id] }));
  }
  return { text, button: null, chips, tone: st.kind === 'still' || st.kind === 'gaze' ? 'locked' : 'normal' };
}

// ---------- 状态不变量 ----------
export function validateVision(s: VState, ctx: ShellCtx): string[] {
  const bad: string[] = [];
  const stages = s.cfg.stages;
  const fin = (n: string, x: number, lo: number, hi: number): void => {
    if (!Number.isFinite(x)) bad.push(`${n} 不是有限数字：${x}`);
    else if (x < lo - 1e-6 || x > hi + 1e-6) bad.push(`${n}=${x} 超出 [${lo}, ${hi}]`);
  };
  if (!Number.isInteger(s.idx) || s.idx < 0 || s.idx > stages.length) bad.push(`步骤序号 ${s.idx} 不合法`);
  for (const [n, x] of [['p', s.p], ['target', s.target], ['v', s.v], ['lifted', s.lifted], ['u', s.u], ['g', s.g], ['settle', s.settle], ['sceneFade', s.sceneFade], ['arcU', s.arcU], ['waveGain', s.waveGain]] as const) fin(n, x, 0, 1);
  fin('fmax', s.fmax, 0, 1); fin('t', s.t, 0, Infinity); fin('st', s.st, 0, Infinity); fin('held', s.held, 0, Infinity);
  if (s.target + 1e-6 < s.p) bad.push(`目标 ${s.target.toFixed(3)} 落后于进度 ${s.p.toFixed(3)}`);
  if (s.scene < 0 || s.scene >= s.cfg.scenes.length) bad.push(`画面序号 ${s.scene} 超出`);
  if (s.finished && s.idx !== stages.length) bad.push('还没做完所有步骤就算完成了');
  if (s.idx >= stages.length && s.settle > 0 && !s.finished && s.settle >= 1) bad.push('落回满了却没算完成');
  if (s.settle > 0 && s.idx < stages.length) bad.push('步骤没做完就开始落回');
  // 手先做：需要手的步骤，进度大于 0 必须手真的碰过
  const st = stageOf(s);
  if (st) {
    if ((st.kind === 'lift' && s.p > 0 || st.kind === 'hold' && s.held > 0 || st.kind === 'tap' && Object.values(s.tapped).some(Boolean) || st.kind === 'turn' && s.turned) && !s.touched) bad.push(`步骤 ${st.kind} 有进度，手却没碰过`);
    if (st.kind === 'tap') {
      for (const id of st.items) { fin(`lit.${id}`, s.lit[id] ?? 0, 0, 1); if ((s.lit[id] ?? 0) > 0 && !s.tapped[id]) bad.push(`${id} 亮了却没点过`); }
      const sc = s.cfg.scenes[s.scene];
      for (const id of st.items) { const it = sc?.items?.find((q) => q.id === id); if (it && Math.max(sizeOf(it), 0) < MIN_HIT) bad.push(`${id} 的点击区 ${sizeOf(it)}px 小于 ${MIN_HIT}px`); }
    }
    if (st.kind === 'turn' && s.turned && s.st < st.dwell - 1e-6) bad.push('最短阅读时间没到就翻过去了');
    if (st.kind === 'unfold' && s.unfolding === false && s.u > 0) bad.push('虹还没开始画进度就大于 0');
    if (s.fired[s.idx]! > (st.marks?.length ?? 0)) bad.push('经文出现数超过本步骤声明');
    // 已出现的经文数不得超过「已做完的步骤 + 本步骤已到的」
    for (const [i, m] of (st.marks ?? []).entries()) if (i < s.fired[s.idx]! && s.fmax < (m.at ?? 1) - 1e-6) bad.push(`经文 ${m.verse} 在步骤完成度 ${s.fmax.toFixed(2)} 时出现，早于约定的 ${(m.at ?? 1)}`);
  }
  for (let i = 0; i < stages.length; i++) {
    const need = i < s.idx ? (stages[i]!.marks?.length ?? 0) : 0;
    if (i < s.idx && s.fired[i] !== need) bad.push(`步骤 ${i} 做完了，经文出现 ${s.fired[i]} 条，应为 ${need}`);
    if (i > s.idx && s.fired[i] !== 0) bad.push(`步骤 ${i} 还没到，经文已出现 ${s.fired[i]} 条`);
    for (const m of stages[i]!.marks ?? []) if (i > s.idx && ctx.verses.includes(m.verse)) bad.push(`经文 ${m.verse} 在步骤 ${i} 之前就出现了`);
  }
  if (!s.ptr && st?.kind === 'lift' && Math.abs(s.target - s.p) > 1e-6 && !s.holding) bad.push('手已离开，目标进度却还残留（取消 / 抬起后应收回）');
  if (s.holding && !s.ptr) bad.push('按住状态没有对应的手指');
  if (!s.holding && s.ptr) bad.push('有手指记录却不在按住状态');
  if (!ctx.camera.locked && !s.finished) bad.push('梦与举目期间镜头应锁定');
  return bad;
}

export const snapshotVision = (s: VState): unknown => ({
  idx: s.idx, stage: stageOf(s)?.kind ?? 'settle', frac: stageFrac(s), p: s.p, v: s.v, lifted: s.lifted, held: s.held, u: s.u, g: s.g, settle: s.settle,
  tapped: { ...s.tapped }, fired: [...s.fired], scene: s.scene, pointer: s.ptr ? s.ptr.id : null,
});
