/**
 * 模板 E「数算与点验」的配置类型与配置检查（纯逻辑）。
 * 数字就是关卡：点、称、数、点验。四种做法（config.kind）：
 *  - overflow 数不过来：点星 / 按住粮堆，每点一下天又多出更多，数不完；放开手才出经文（创 15:5、41:49）；
 *  - count    点数：一堆里点出恰好 need 个，满了其余的不再响应、多点一下静一下出经文原句（创 21:28、40:12、23:17–18）；
 *  - rounds   按住分轮：一轮一轮按住（称银、近前开口、点验数字、填年份），每轮可再点验、再拖送，一轮出一节（创 23:16、18:23–32、32:13–15、31:41）；
 *  - roll     点名册：按住一户的头，这一户的人按名册次序一个一个走出来，空位只浮名字，珠带一粒一粒亮（创 46:8–27）。
 * 配置不合法时 checkEConfig 返回中文说明，init 会抛错；章数据写错在一进幕时就看得出。
 * 经文只写节号；数字（need、cells、count、lit、珠数）一律照经文填，模板不替经文造数。
 */
import type { At } from '../../../data/chapters/types';

/** 点击区下限（屏幕 CSS 像素）；默认 56。 */
export const MIN_HIT = 44;
export const DEFAULT_HIT = 56;

export interface OverflowCfg {
  kind: 'overflow';
  /** tap = 点一颗星（创 15）；hold = 按住粮堆（创 41:49）。 */
  input: 'tap' | 'hold';
  /** 满屏星空：盖住地面，不画地面与时间（创 15:5 经文没说天黑与否）。 */
  sky?: boolean;
  /** hold：粮堆在哪里（点击区 120px）。 */
  heapAt?: At;
  /** 开场亮着的数量、天空自己每秒新添的数量、玩家每点一下周围多出的数量（必须：每秒新添 > 玩家最快每秒点数）。 */
  initial: number; spawnPerSec: number;
  /** 只有 tap 要：玩家每点一下周围多出几颗、每秒最多算几次点。 */
  spawnPerTap?: number; maxTapsPerSec?: number;
  /** 画面上最多同时留着多少个点（超出的悄悄淡掉，只为不爆内存；画面上从不显示任何数字）。 */
  cap: number;
  /** tap：同时过了 minSec 与点满 minTaps 次（或到 maxSec 且至少点过一次——手一下没动不往下走）才进入「放开手」；hold：累计按住 holdSec。 */
  minSec?: number; minTaps?: number; maxSec?: number; holdSec?: number;
  /** 进入「放开手」之后，手一直离开屏幕累计 at 秒时出这一节（at 递增；手放回屏幕则计时暂停；hold 做法可 at = 0）。 */
  verses: { verse: number; at: number }[];
  hints: { work: string; release: string };
}

export interface CountTarget {
  id: string;
  at: At;
  /** 有 mover：点了它自己走到 to（走路只经外壳 Mover）；没有：原地点亮（枝子、筐子、田、洞、树）。 */
  mover?: string;
  to?: At;
  size?: number;
}
export interface CountCfg {
  kind: 'count';
  /** 经文给的那个数。池子里 targets 可以比它多（其余的是「多出来的羊羔」），也可以正好等于它（逐项点验）。 */
  need: number;
  /** true = 只认配置里的次序；false = 次序不限。 */
  ordered?: boolean;
  targets: CountTarget[];
  /** 同时最多几个在走。 */
  maxWalking: number;
  /** 满数以后停多久再算做完。 */
  settleSec: number;
  /** 到位的数目达到 atCount 时出这一节（atCount 递增、末项 = need）。 */
  verses: { verse: number; atCount: number }[];
  /** 满了以后再点（含已满的其余目标）：画面静 hushSec 秒，出经文原句 verse（必须是本幕里最先出的那一节或更早的；已出现过就只静一下）。 */
  extra?: { verse?: number; hushSec: number };
  /** 槽（小圆格）画在屏幕上方还是下方。 */
  slots: 'top' | 'bottom';
  hints: { work: string; full: string };
}

export interface RoundCfg {
  /** 本轮按住的地方；不写就用 hold.at（创 32：九个圈栏各按各的）。 */
  at?: At;
  /** 本轮累计要按住的秒数（抬手暂停、不退）。 */
  holdSec: number;
  /** 画面上这一轮有几个小格随按住亮起（只是可看的进度，不是数字）。 */
  cells?: number;
  /** 按到位后再点一下点验处。 */
  verify?: boolean;
  /** 再把东西从 trayFrom 拖到 trayTo（拖不到就弹回）。 */
  deliver?: boolean;
  /** 本轮全做完后出的经文。 */
  verse?: number;
  /** 画面上随按住变的数字（可涨可降：50→45；经文里有的数才写；章数据不想显示数字就不写）。 */
  count?: { from: number; to: number; step: number };
  /** 本轮做完后光点剩几个亮着（只在配置了 dots 时用）。 */
  lit?: number;
  /** 本轮做完后停多久（回答的等待）。 */
  pauseSec?: number;
}
export interface RoundsCfg {
  kind: 'rounds';
  hold: { at: At; mover?: string; size?: number };
  verifyAt?: At;
  trayFrom?: At;
  trayTo?: At;
  rounds: RoundCfg[];
  /** 光点阵（如创 18 的「假若有五十个」）：total 个，每轮结束按 lit 熄灭一些；不代表人，不判定。 */
  dots?: { at: At; cols: number; total: number };
  hints: { hold: string; verify?: string; deliver?: string; wait: string };
}

export interface RollMember {
  /** 会动的人（外壳 Mover，声明在本幕 movers）；ghost 的位置没有人，只浮一下名字。 */
  mover?: string;
  name?: string;
  /** 到位时珠带亮一粒（默认 true；不计数的人写 false）。 */
  bead?: boolean;
  /** 空位：名字浮出来、变灰、沉下去；没有人走出来，珠也不亮。 */
  ghost?: boolean;
}
export interface RollHouse {
  id: string;
  /** 第一个成员就是这一户的头（玩家按住它）；其余按次序走出来。 */
  members: RollMember[];
  /** 站位起点与相邻两人之间的偏移（章节单位）。 */
  at: At;
  gap: { dx: number; dy: number };
  /** 属于珠带的哪一段。 */
  segment: number;
  /** 这一户走完后出的经文。 */
  verse?: number;
  /** 这一户开始前要先点一处（例：那块在天边的地），点亮它的 hollow 个空心珠。 */
  before?: { tapAt: At; hollow: number; verse?: number };
}
export interface RollCfg {
  kind: 'roll';
  houses: RollHouse[];
  /** 每个人间隔多少秒按住时间走出来；空位占 ghostSec。 */
  stepSec: number;
  ghostSec: number;
  /** 珠带：每段的实心珠数与空心珠数（必须与各户的成员数对得上）。 */
  belt: { segments: { solid: number; hollow: number }[] };
  /** 全部走完后，按「安静时间」出的经文（at 递增，可为 0）。 */
  finish: { verses: { verse: number; at: number }[]; hollowFlashAt?: number };
  hints: { hold: string; tap: string; wait: string };
}

export type EConfig = OverflowCfg | CountCfg | RoundsCfg | RollCfg;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const pos = (v: unknown): v is number => num(v) && v > 0;
const posInt = (v: unknown): v is number => num(v) && Number.isInteger(v) && v > 0;

function checkVerses(bad: string[], name: string, list: number[], actVerses: readonly number[]): void {
  for (const v of list) if (!actVerses.includes(v)) bad.push(`${name}：经文 ${v} 不在本幕的 verses 里`);
  for (let i = 1; i < list.length; i++) if (!(list[i]! > list[i - 1]!)) bad.push(`${name}：经文次序倒了或重复（${list[i - 1]} 之后是 ${list[i]}）`);
}
function checkHit(bad: string[], name: string, size: number | undefined): void {
  if (size !== undefined && !(num(size) && size >= MIN_HIT)) bad.push(`${name}：点击区 ${size} 小于 ${MIN_HIT}px`);
}

/** 返回中文违规说明；空数组 = 合法。 */
export function checkEConfig(cfg: EConfig, actVerses: readonly number[]): string[] {
  const bad: string[] = [];
  if (!cfg || typeof cfg !== 'object') return ['config 不是对象'];
  switch (cfg.kind) {
    case 'overflow': {
      for (const k of ['initial', 'spawnPerSec', 'cap'] as const) if (!pos(cfg[k])) bad.push(`overflow：${k} 要是正数`);
      if (pos(cfg.cap) && pos(cfg.initial) && cfg.cap < cfg.initial) bad.push('overflow：cap 小于 initial');
      if (cfg.input === 'tap') {
        for (const k of ['spawnPerTap', 'maxTapsPerSec', 'minSec', 'maxSec'] as const) if (!pos(cfg[k])) bad.push(`overflow(tap)：${k} 要是正数`);
        if (!posInt(cfg.minTaps)) bad.push('overflow(tap)：minTaps 要是正整数');
        if (pos(cfg.spawnPerSec) && pos(cfg.maxTapsPerSec) && !(cfg.spawnPerSec > cfg.maxTapsPerSec)) bad.push('overflow：天空每秒新添的数必须大于玩家最快每秒能点的数，否则数得完，「数不过来」不成立');
        if (pos(cfg.minSec) && pos(cfg.maxSec) && cfg.maxSec < cfg.minSec) bad.push('overflow(tap)：maxSec 小于 minSec');
      } else if (cfg.input === 'hold') {
        if (!pos(cfg.holdSec)) bad.push('overflow(hold)：holdSec 要是正数');
        if (!cfg.heapAt) bad.push('overflow(hold)：要给 heapAt（粮堆在哪里）');
      } else bad.push(`overflow：input 只能是 tap 或 hold，不是 ${String((cfg as { input: unknown }).input)}`);
      if (!Array.isArray(cfg.verses) || !cfg.verses.length) bad.push('overflow：verses 为空，没有经文可出');
      else {
        checkVerses(bad, 'overflow', cfg.verses.map((v) => v.verse), actVerses);
        cfg.verses.forEach((v, i) => {
          if (!(num(v.at) && v.at >= 0)) bad.push(`overflow：verses[${i}].at 不是非负数`);
          else if (i && !(v.at > cfg.verses[i - 1]!.at)) bad.push('overflow：verses 的 at 要递增');
          else if (cfg.input === 'tap' && !(v.at > 0)) bad.push('overflow(tap)：经文要等手放开一阵才出（at 必须大于 0），不能手一抬就出——手先做、做完放开、再出经文');
        });
      }
      break;
    }
    case 'count': {
      if (!posInt(cfg.need)) bad.push('count：need 要是正整数（经文给的数）');
      if (!Array.isArray(cfg.targets) || !cfg.targets.length) bad.push('count：targets 为空');
      else {
        const ids = new Set<string>();
        for (const t of cfg.targets) {
          if (ids.has(t.id)) bad.push(`count：目标 id ${t.id} 重复`);
          ids.add(t.id);
          checkHit(bad, `count：目标 ${t.id}`, t.size);
          if (t.mover && !t.to) bad.push(`count：目标 ${t.id} 有 mover 却没写 to（走到哪里）`);
        }
        if (posInt(cfg.need) && cfg.targets.length < cfg.need) bad.push(`count：目标只有 ${cfg.targets.length} 个，不够 need=${cfg.need}`);
        if (cfg.ordered && posInt(cfg.need) && cfg.targets.length > cfg.need) bad.push('count：ordered 时目标数必须正好等于 need（次序固定的点验没有多余的）');
      }
      if (!posInt(cfg.maxWalking)) bad.push('count：maxWalking 要是正整数');
      if (!(num(cfg.settleSec) && cfg.settleSec >= 0)) bad.push('count：settleSec 要是非负数');
      if (!Array.isArray(cfg.verses) || !cfg.verses.length) bad.push('count：verses 为空');
      else {
        checkVerses(bad, 'count', cfg.verses.map((v) => v.verse), actVerses);
        cfg.verses.forEach((v, i) => {
          if (!posInt(v.atCount) || (posInt(cfg.need) && v.atCount > cfg.need)) bad.push(`count：verses[${i}].atCount=${v.atCount} 不在 1..need`);
          else if (i && !(v.atCount > cfg.verses[i - 1]!.atCount)) bad.push('count：verses 的 atCount 要递增');
        });
        if (posInt(cfg.need) && cfg.verses[cfg.verses.length - 1]!.atCount !== cfg.need) bad.push('count：最后一节必须在数满（atCount = need）时才出，不能提前做完');
      }
      if (cfg.extra) {
        if (!(pos(cfg.extra.hushSec))) bad.push('count：extra.hushSec 要是正数');
        if (cfg.extra.verse !== undefined) {
          if (!actVerses.includes(cfg.extra.verse)) bad.push(`count：extra.verse ${cfg.extra.verse} 不在本幕的 verses 里`);
          else if (cfg.verses?.length && cfg.extra.verse > Math.min(...cfg.verses.map((v) => v.verse))) bad.push('count：extra.verse 必须是最先出的那一节或更早的（否则提前出会打乱经文次序）');
        }
      }
      if (cfg.slots !== 'top' && cfg.slots !== 'bottom') bad.push('count：slots 只能是 top 或 bottom');
      break;
    }
    case 'rounds': {
      if (!cfg.hold?.at) bad.push('rounds：要给 hold.at（按住的地方）');
      checkHit(bad, 'rounds：按住处', cfg.hold?.size);
      if (!Array.isArray(cfg.rounds) || !cfg.rounds.length) { bad.push('rounds：rounds 为空'); break; }
      const vs: number[] = [];
      cfg.rounds.forEach((r, i) => {
        if (!pos(r.holdSec)) bad.push(`rounds[${i}]：holdSec 要是正数（至少要按住一阵，不能一碰就过）`);
        if (r.cells !== undefined && !posInt(r.cells)) bad.push(`rounds[${i}]：cells 要是正整数`);
        if (r.verify && !cfg.verifyAt) bad.push(`rounds[${i}]：要点验却没给 verifyAt`);
        if (r.deliver && !(cfg.trayFrom && cfg.trayTo)) bad.push(`rounds[${i}]：要拖送却没给 trayFrom / trayTo`);
        if (r.count && !(num(r.count.from) && num(r.count.to) && pos(r.count.step))) bad.push(`rounds[${i}]：count 的 from / to / step 不合法`);
        if (r.pauseSec !== undefined && !(num(r.pauseSec) && r.pauseSec >= 0)) bad.push(`rounds[${i}]：pauseSec 要是非负数`);
        if (cfg.dots && !(num(r.lit) && r.lit >= 0 && r.lit <= cfg.dots.total)) bad.push(`rounds[${i}]：配了光点阵就要给 lit（0..${cfg.dots.total}）`);
        if (cfg.dots && num(r.lit) && i && num(cfg.rounds[i - 1]!.lit) && r.lit > cfg.rounds[i - 1]!.lit!) bad.push(`rounds[${i}]：光点只会越来越少，lit 不能比上一轮多`);
        if (r.verse !== undefined) vs.push(r.verse);
      });
      checkVerses(bad, 'rounds', vs, actVerses);
      if (cfg.dots && !(posInt(cfg.dots.cols) && posInt(cfg.dots.total))) bad.push('rounds：dots 的 cols、total 要是正整数');
      if (!cfg.rounds.some((r) => r.verse !== undefined)) bad.push('rounds：没有任何一轮出经文');
      break;
    }
    case 'roll': {
      if (!Array.isArray(cfg.houses) || !cfg.houses.length) { bad.push('roll：houses 为空'); break; }
      if (!pos(cfg.stepSec) || !pos(cfg.ghostSec)) bad.push('roll：stepSec、ghostSec 要是正数');
      const solid: number[] = [], hollow: number[] = [];
      const movers = new Set<string>();
      const vs: number[] = [];
      cfg.houses.forEach((h) => {
        if (!h.members?.length) { bad.push(`roll：户 ${h.id} 没有成员`); return; }
        if (h.members[0]!.ghost || !h.members[0]!.mover) bad.push(`roll：户 ${h.id} 的头（第一个成员）必须是真人，玩家要按住他`);
        for (const m of h.members) {
          if (m.ghost && m.mover) bad.push(`roll：户 ${h.id} 里有空位却写了 mover（空位没有人走出来）`);
          if (!m.ghost && !m.mover) bad.push(`roll：户 ${h.id} 里有个成员既不是空位也没有 mover`);
          if (m.ghost && m.bead) bad.push(`roll：户 ${h.id} 的空位不能亮珠`);
          if (m.mover) { if (movers.has(m.mover)) bad.push(`roll：会动的人 ${m.mover} 在名册里出现了两次`); movers.add(m.mover); }
        }
        if (!Number.isInteger(h.segment) || h.segment < 0 || h.segment >= (cfg.belt?.segments?.length ?? 0)) bad.push(`roll：户 ${h.id} 的 segment=${h.segment} 不在珠带的段里`);
        else {
          solid[h.segment] = (solid[h.segment] ?? 0) + h.members.filter((m) => !m.ghost && m.bead !== false).length;
          hollow[h.segment] = (hollow[h.segment] ?? 0) + (h.before?.hollow ?? 0);
        }
        if (h.before && !posInt(h.before.hollow)) bad.push(`roll：户 ${h.id} 的 before.hollow 要是正整数`);
        for (const v of [h.verse, h.before?.verse]) if (v !== undefined) vs.push(v);
      });
      (cfg.belt?.segments ?? []).forEach((sg, i) => {
        if ((solid[i] ?? 0) !== sg.solid) bad.push(`roll：珠带第 ${i + 1} 段实心 ${sg.solid} 粒，名册里这一段到位亮珠的却是 ${solid[i] ?? 0} 个（数目要照经文对上）`);
        if ((hollow[i] ?? 0) !== sg.hollow) bad.push(`roll：珠带第 ${i + 1} 段空心 ${sg.hollow} 粒，各户 before.hollow 加起来是 ${hollow[i] ?? 0}`);
      });
      if (!cfg.finish?.verses?.length) bad.push('roll：finish.verses 为空');
      else {
        cfg.finish.verses.forEach((v, i) => { if (!(num(v.at) && v.at >= 0) || (i && !(v.at > cfg.finish.verses[i - 1]!.at))) bad.push('roll：finish.verses 的 at 要是递增的非负数'); });
        vs.push(...cfg.finish.verses.map((v) => v.verse));
      }
      checkVerses(bad, 'roll', vs, actVerses);
      break;
    }
    default: bad.push(`config.kind 只能是 overflow / count / rounds / roll，不是 ${String((cfg as { kind: unknown }).kind)}`);
  }
  return bad;
}

/** 这一幕玩下来最短要多少秒（游戏时间）：给章数据的 check.minSec 做上限参考、检查脚本用它防止「提前做完」。 */
export function eMinSec(cfg: EConfig): number {
  switch (cfg.kind) {
    case 'overflow': {
      const last = cfg.verses[cfg.verses.length - 1]?.at ?? 0;
      return (cfg.input === 'tap' ? Math.min(cfg.minSec!, cfg.maxSec!) : cfg.holdSec!) + last;
    }
    case 'count': return cfg.settleSec;
    case 'rounds': return cfg.rounds.reduce((a, r, i) => a + r.holdSec + (i < cfg.rounds.length - 1 ? (r.pauseSec ?? 0) : 0), 0);
    case 'roll': {
      let t = 0;
      for (const h of cfg.houses) t += h.members.reduce((a, m, i) => a + (i === 0 ? 0 : m.ghost ? cfg.ghostSec : cfg.stepSec), 0);
      return t + (cfg.finish.verses[cfg.finish.verses.length - 1]?.at ?? 0);
    }
  }
}
