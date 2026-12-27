/**
 * 模板 D「选择与让出」的配置类型与配置检查（纯数据，不碰 DOM 与画布）。
 * 两种写法：
 *  - 「让出」（mode 不写或 'give'）：第 13 章幕 3 的最小形态，一个先挑标记从让出者手上拖到接收者身上，字段不变；
 *  - 「分步」（mode: 'steps'）：玩家按次序做几步——按住（hold）、带着走（lead）、点一下（tap）、扛着拖（carry）、等（wait）；
 *    另一条路只能「摸到边」（walls / decoys / lead.corridor / carry.reach），到边画面静一下、出经文原句，不开新结局。
 * 位置一律写 DSpot：会动的东西（mover，取实时位置）或站点（at，+ 偏移）。章数据里不出现坐标数字。
 */
import type { At } from '../../../data/chapters/types';

export type DSpot = { mover: string } | { at: At };

/** 出一节经文：after = 触发之后再等几秒（不写 = 立刻）。节号必须是本幕 verses 里的。 */
export interface DReveal { verse: number; after?: number }

/** 「让出」写法（第 13 章幕 3）：配置字段与旧版逐字一致。 */
export interface DGiveConfig {
  mode?: 'give';
  giver: string;
  receiver: string;
  homeUp: number;
  label: string;
  givenLabel: string;
  beats: { verse: number; after: number }[];
  doneAfter: number;
  hints: { idle: string; heavy: string; onTarget: string };
  next?: { at: At; zoom: number }[];
}

interface StepBase {
  /** 步骤编号（本幕内唯一）；自动通关手势里写 hotspot:<id>（要拖到的终点写 hotspot:<id>.to）。 */
  id: string;
  /** 这一步的提示条；不写 = 用 hints.idle。 */
  hint?: string;
  /** 相同 group 的相邻步骤不分先后（点三处、两个孩子各进各的环）。 */
  group?: string;
  /** 步骤一开始 / 做完时出的经文。 */
  open?: DReveal[];
  close?: DReveal[];
  /** 做完以后静几秒才轮到下一步（读经文的时间）。 */
  pause?: number;
}

/** 按住：环分几段合上，松手后每秒退回 decay 秒（0 = 停在原处）；separate = 每一段要重新按一次。 */
export interface DHoldStep extends StepBase {
  kind: 'hold';
  at: DSpot;
  segments: { sec: number; reveal?: DReveal[] }[];
  decay?: number;
  separate?: boolean;
  /** 手第一次按上去时出的经文。 */
  onGrab?: DReveal[];
  /** 自己往前走：按着 / 松着每秒走几秒的进度（「想忍住，忍不住」：按着 1、松手 1.6）。写了它，不按也会走完，decay 不起作用。 */
  drive?: { pressing: number; released: number };
  /** 手第一次按上去时，这些东西自己走向目的地（不必等它们到，按住的进度照走）。 */
  send?: { who: string; to: DSpot; speed?: number; radius?: number }[];
}

/**
 * 带着走：按住 who 拖，它自己走向手指（有速度上限，比手指慢），走到 to 的 radius 以内算到。
 * pace：[进度 0..1, 速度倍数] 折线（相对自然步速；不写 = 一直 0.8 倍）。
 * onRelease：松手后 stay 停在原处（默认）/ back 缓缓走回起点 / go 已走过 commit 就自己走完。
 * corridor：只能在起点到 to 的连线两侧这么宽（世界单位）的带子里走，拖出带子就弹回带边（摸到边）。
 * strap：一条从人身上拉向某处的布条（只画线），走到 snapAt 进度时松脱淡出。
 */
export interface DLeadStep extends StepBase {
  kind: 'lead';
  who: string;
  to: DSpot;
  radius: number;
  pace?: [number, number][];
  onRelease?: 'stay' | 'back' | 'go';
  commit?: number;
  corridor?: number;
  strap?: { toward: DSpot; snapAt: number };
  onGrab?: DReveal[];
  /** 拖出带子 / 走到 stopAt 摸到边时出的经文原句。 */
  edgeVerse?: number;
  /** 最多只能走到全程的几成（0..1）：到了再顶一会儿就摸到边，这一步就算做完（「走了几步就走不下去」）。 */
  stopAt?: number;
}

/**
 * 点一下：点 at；send 里的东西各自走向目的地，全到了这一步才算完（没有 send = 点一下就完）。
 * drag：改成「拖一道线」——按在 at 上，拖到 drag.to 的 radius（世界单位）以内才算数（召人来、吩咐）；松手时没拖到算一次落空，
 * 落空 stuck.tries 次就出 stuck.verse 原句（不扣分、不重来，手随时可以再拖）。
 */
export interface DTapStep extends StepBase {
  kind: 'tap';
  at: DSpot;
  send?: { who: string; to: DSpot; speed?: number; radius?: number }[];
  drag?: { to: DSpot; radius: number; stuck?: { tries: number; verse: number } };
}

/**
 * 扛着拖：先挑标记式的重物，从 from 拖到 to，越近越沉。
 * reach：每一次尝试最多能拖到全程的几成（0..1；最后一项反复用；<1 = 永远拖不到，到了就回弹，摸到边；0 = 一点也拖不动）。
 * 全部尝试用完（或开场 idleDone 秒没动）这一步就算做完，出 edgeVerse。
 */
export interface DCarryStep extends StepBase {
  kind: 'carry';
  from: DSpot;
  to: DSpot;
  homeUp?: number;
  label: string;
  givenLabel?: string;
  reach?: number[];
  idleDone?: number;
  onGrab?: DReveal[];
  edgeVerse?: number;
  hints?: { heavy: string; onTarget: string };
}

/** 等：什么也不能做，经过 sec 秒做完（只靠 open / close 出经文）。 */
export interface DWaitStep extends StepBase { kind: 'wait'; sec: number }

export type DStep = DHoldStep | DLeadStep | DTapStep | DCarryStep | DWaitStep;

/** 墙：一个圆，拖着走的人碰到圆边就停（摸到边）。at = 圆心，r = 世界单位，show = 画一圈虚线，verse = 到边时出的原句，for = 只拦这几个人（不写 = 拦所有被拖的人）。 */
export interface DWall { at: DSpot; r: number; show?: boolean; verse?: number; for?: string[] }
/**
 * 摸一下就到边的东西（点或按它）：静一下，出 verse 原句。
 * pull：at 必须是会动的东西——按住它拖，它跟着手指走，但最多离开原位 stop（世界单位），顶着边一会儿就到边；松手它走回原位（「往门帘拖，只走到离门两步远」）。
 */
export interface DDecoy { id: string; at: DSpot; verse?: number; pull?: { stop: number } }

export interface DStepsConfig {
  mode: 'steps';
  steps: DStep[];
  walls?: DWall[];
  decoys?: DDecoy[];
  /** 最后一步做完以后再过几秒本幕做完。 */
  doneAfter: number;
  /** 摸到边时画面静多久（秒，默认 1）。 */
  settle?: number;
  hints: { idle: string };
  next?: { at: At; zoom: number }[];
}

export type DConfig = DGiveConfig | DStepsConfig;

export const isSteps = (c: DConfig): c is DStepsConfig => c.mode === 'steps';

/** 检查配置时能知道的本幕信息（给得越全查得越细；检查脚本与 init 都会给）。 */
export interface DCheckEnv {
  verses?: readonly number[];
  movers?: ReadonlySet<string>;
  siteOk?: (id: string) => boolean;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** 配置不合法时返回中文一句一条；空数组 = 合法。 */
export function checkDConfig(cfg: DConfig, env: DCheckEnv = {}): string[] {
  const bad: string[] = [];
  const verseOk = (v: unknown, where: string) => {
    if (!Number.isInteger(v) || (v as number) < 1) bad.push(`${where}：节号 ${String(v)} 不是正整数`);
    else if (env.verses && !env.verses.includes(v as number)) bad.push(`${where}：第 ${String(v)} 节不在本幕 verses（${env.verses.join('、')}）里`);
  };
  const moverOk = (id: unknown, where: string) => {
    if (typeof id !== 'string' || !id) bad.push(`${where}：会动的东西编号没写`);
    else if (env.movers && !env.movers.has(id)) bad.push(`${where}：${id} 没有在本幕 movers / herds 里声明`);
  };
  const spotOk = (s: unknown, where: string) => {
    const o = s as { mover?: string; at?: At } | null;
    if (!o || typeof o !== 'object') { bad.push(`${where}：位置没写（写 { mover: 编号 } 或 { at: { site: 站点 } }）`); return; }
    if ('mover' in o) moverOk(o.mover, where);
    else if (o.at && typeof o.at.site === 'string' && o.at.site) { if (env.siteOk && !env.siteOk(o.at.site)) bad.push(`${where}：站点 ${o.at.site} 没有在章数据 sites 里声明`); }
    else bad.push(`${where}：位置没写（写 { mover: 编号 } 或 { at: { site: 站点 } }）`);
  };
  const reveals = (rs: DReveal[] | undefined, where: string) => {
    for (const r of rs ?? []) { verseOk(r.verse, where); if (r.after !== undefined && !(fin(r.after) && r.after >= 0)) bad.push(`${where}：after=${String(r.after)} 必须是不小于 0 的数`); }
  };
  const posNum = (v: unknown, where: string) => { if (!(fin(v) && v > 0)) bad.push(`${where} 必须是大于 0 的数，现在是 ${String(v)}`); };

  if (!isSteps(cfg)) {
    const g = cfg;
    moverOk(g.giver, '让出者 giver'); moverOk(g.receiver, '接收者 receiver');
    if (g.giver === g.receiver) bad.push('让出者与接收者不能是同一个');
    posNum(g.homeUp, 'homeUp'); posNum(g.doneAfter, 'doneAfter');
    if (!g.beats?.length) bad.push('beats 至少要有一节经文');
    let last = -1, lastAfter = 0;
    for (const b of g.beats ?? []) {
      verseOk(b.verse, 'beats');
      if (!(fin(b.after) && b.after >= 0)) bad.push(`beats：after=${String(b.after)} 必须是不小于 0 的数`);
      if (b.verse <= last) bad.push(`beats：节号必须严格升序，${b.verse} 排在 ${last} 之后`);
      last = b.verse; lastAfter = Math.max(lastAfter, b.after);
    }
    if (fin(g.doneAfter) && g.doneAfter < lastAfter) bad.push(`doneAfter（${g.doneAfter}）比最后一节出现的时刻（${lastAfter}）还早：本幕会在经文出齐之前做完`);
    for (const k of ['idle', 'heavy', 'onTarget'] as const) if (!g.hints?.[k]) bad.push(`hints.${k} 没写`);
    if (!g.label || !g.givenLabel) bad.push('label / givenLabel 没写');
    return bad;
  }

  const c = cfg;
  if (!Array.isArray(c.steps) || !c.steps.length) { bad.push('steps 至少要有一步'); return bad; }
  if (!(fin(c.doneAfter) && c.doneAfter >= 0)) bad.push(`doneAfter 必须是不小于 0 的数，现在是 ${String(c.doneAfter)}`);
  if (c.settle !== undefined && !(fin(c.settle) && c.settle >= 0 && c.settle <= 5)) bad.push(`settle 必须在 0 到 5 秒之间，现在是 ${String(c.settle)}`);
  if (!c.hints?.idle) bad.push('hints.idle 没写');
  const ids = new Set<string>();
  let lastVerse = 0, prevGroup: string | undefined;
  const ord = (rs: DReveal[] | undefined, id: string, where: string, grouped: boolean) => {
    reveals(rs, `步骤 ${id} 的 ${where}`);
    if (grouped) return;
    for (const r of rs ?? []) { if (Number.isInteger(r.verse) && r.verse < lastVerse) bad.push(`步骤 ${id} 的 ${where}：第 ${r.verse} 节排在第 ${lastVerse} 节之后，经文必须升序出现`); lastVerse = Math.max(lastVerse, r.verse); }
  };
  c.steps.forEach((st, i) => {
    const id = st?.id;
    if (!id || typeof id !== 'string') { bad.push(`第 ${i + 1} 步没有 id`); return; }
    if (ids.has(id)) bad.push(`步骤 id ${id} 重复`);
    ids.add(id);
    const w = `步骤 ${id}`;
    const grouped = !!st.group;
    if (st.group && prevGroup !== st.group && c.steps[i + 1]?.group !== st.group) bad.push(`${w}：group ${st.group} 只有一步，不成组`);
    prevGroup = st.group;
    if (st.pause !== undefined && !(fin(st.pause) && st.pause >= 0)) bad.push(`${w}：pause 必须是不小于 0 的数`);
    ord(st.open, id, 'open', grouped);
    switch (st.kind) {
      case 'hold':
        spotOk(st.at, `${w} 的 at`);
        if (!st.segments?.length) bad.push(`${w}：segments 至少一段`);
        else if (st.segments.some((x) => !(fin(x.sec) && x.sec > 0))) bad.push(`${w}：每段 sec 必须大于 0`);
        if (st.decay !== undefined && !(fin(st.decay) && st.decay >= 0)) bad.push(`${w}：decay 必须是不小于 0 的数`);
        if (st.drive && !(fin(st.drive.pressing) && fin(st.drive.released) && st.drive.pressing >= 0 && st.drive.released >= 0 && st.drive.pressing + st.drive.released > 0)) bad.push(`${w}：drive 的两个速度都不能为负，且不能都是 0`);
        for (const sd of st.send ?? []) { moverOk(sd.who, `${w} 的 send.who`); spotOk(sd.to, `${w} 的 send.to`); }
        ord(st.onGrab, id, 'onGrab', grouped);
        (st.segments ?? []).forEach((x, k) => ord(x.reveal, id, `segments[${k}]`, grouped));
        break;
      case 'lead':
        moverOk(st.who, `${w} 的 who`); spotOk(st.to, `${w} 的 to`); posNum(st.radius, `${w} 的 radius`);
        if (st.pace) {
          if (st.pace.length < 1 || st.pace.some((p) => !(fin(p[0]) && fin(p[1]) && p[0] >= 0 && p[0] <= 1 && p[1] > 0 && p[1] <= 3))) bad.push(`${w}：pace 的每一项应是 [进度 0..1, 速度倍数 0..3]`);
          else if (st.pace.some((p, k) => k > 0 && p[0] < st.pace![k - 1]![0])) bad.push(`${w}：pace 的进度必须从小到大`);
        }
        if (st.corridor !== undefined) posNum(st.corridor, `${w} 的 corridor`);
        if (st.stopAt !== undefined && !(fin(st.stopAt) && st.stopAt > 0 && st.stopAt < 1)) bad.push(`${w}：stopAt 必须在 0 与 1 之间（现在是 ${String(st.stopAt)}）`);
        if (st.commit !== undefined && !(fin(st.commit) && st.commit >= 0 && st.commit <= 1)) bad.push(`${w}：commit 必须在 0 到 1 之间`);
        if (st.onRelease === 'go' && st.commit === undefined) bad.push(`${w}：onRelease 为 go 时必须写 commit（走过多少才会自己走完）`);
        if (st.strap) { spotOk(st.strap.toward, `${w} 的 strap.toward`); if (!(fin(st.strap.snapAt) && st.strap.snapAt > 0 && st.strap.snapAt < 1)) bad.push(`${w}：strap.snapAt 必须在 0 与 1 之间`); }
        ord(st.onGrab, id, 'onGrab', grouped);
        break;
      case 'tap':
        spotOk(st.at, `${w} 的 at`);
        for (const s of st.send ?? []) { moverOk(s.who, `${w} 的 send.who`); spotOk(s.to, `${w} 的 send.to`); if (s.speed !== undefined) posNum(s.speed, `${w} 的 send.speed`); }
        if (st.drag) {
          spotOk(st.drag.to, `${w} 的 drag.to`); posNum(st.drag.radius, `${w} 的 drag.radius`);
          if (st.drag.stuck) { if (!(Number.isInteger(st.drag.stuck.tries) && st.drag.stuck.tries >= 1)) bad.push(`${w}：stuck.tries 必须是正整数`); verseOk(st.drag.stuck.verse, `${w} 的 stuck.verse`); }
        }
        break;
      case 'carry':
        spotOk(st.from, `${w} 的 from`); spotOk(st.to, `${w} 的 to`);
        if (!st.label) bad.push(`${w}：label 没写`);
        if (st.reach && (!st.reach.length || st.reach.some((r) => !(fin(r) && r >= 0 && r <= 1.0)))) bad.push(`${w}：reach 的每一项应在 0 到 1 之间`);
        if (st.reach && st.reach.every((r) => r >= 0.999)) bad.push(`${w}：reach 全是 1 = 能拖到，不是「摸到边」，请去掉 reach`);
        if (st.idleDone !== undefined) posNum(st.idleDone, `${w} 的 idleDone`);
        if (st.idleDone !== undefined && !st.reach) bad.push(`${w}：idleDone 只在写了 reach 的步骤里有意义`);
        ord(st.onGrab, id, 'onGrab', grouped);
        if (st.edgeVerse !== undefined) verseOk(st.edgeVerse, `${w} 的 edgeVerse`);
        break;
      case 'wait': posNum(st.sec, `${w} 的 sec`); break;
      default: bad.push(`${w}：未知的 kind ${String((st as { kind?: unknown }).kind)}`);
    }
    if (st.kind === 'lead' && st.edgeVerse !== undefined) verseOk(st.edgeVerse, `${w} 的 edgeVerse`);
    ord(st.close, id, 'close', grouped);
  });
  (c.walls ?? []).forEach((w, i) => { spotOk(w.at, `墙 ${i + 1}`); posNum(w.r, `墙 ${i + 1} 的 r`); if (w.verse !== undefined) verseOk(w.verse, `墙 ${i + 1} 的 verse`); for (const m of w.for ?? []) moverOk(m, `墙 ${i + 1} 的 for`); });
  const dids = new Set<string>();
  for (const d of c.decoys ?? []) {
    if (!d.id) bad.push('decoys 里有一项没写 id');
    else if (dids.has(d.id) || ids.has(d.id)) bad.push(`decoy id ${d.id} 与别的 id 重复`);
    dids.add(d.id);
    spotOk(d.at, `decoy ${d.id}`);
    if (d.verse !== undefined) verseOk(d.verse, `decoy ${d.id} 的 verse`);
    if (d.pull) {
      if (!('mover' in d.at)) bad.push(`decoy ${d.id}：pull 只能用在会动的东西上（at 写 { mover: 编号 }）`);
      if (!(fin(d.pull.stop) && d.pull.stop >= 0)) bad.push(`decoy ${d.id}：pull.stop 必须是不小于 0 的数`);
    }
  }
  return bad;
}
