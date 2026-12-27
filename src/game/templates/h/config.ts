/**
 * 模板 H「命名与家谱」的配置类型与配置检查（纯逻辑，章数据任务按这里的类型写 config）。
 * 一幕 = 一条名册带（band）+ 一串按次序做的「拍」（beats）：每一拍是玩家的一个手势（点、按住、拖放），
 * 做完才出本拍的经文，再停 readSec（最短阅读 / 静默）才轮到下一拍。经文只写节号，原文由外壳取自 scripture。
 * 名字只写经文里的字；同名的人各是各的格（id 不同，不合并、不连线）。
 */

/** 点击区与名牌最小边长（屏幕 CSS 像素）。 */
export const MIN_HIT = 44;

export type SlotState = 'on' | 'dim' | 'empty' | 'ghost' | 'gray';
/**
 * 一格名位。
 * on = 已亮（名字在）；dim = 暗着（经文还没轮到，不可点）；empty = 空位（淡框，等「写名」，text 是将要写进去的字）；
 * ghost = 虚线位（名先立、人未到，如以撒 17:19）；gray = 淡成灰（经文写「死了」「接续」的那一块，36:33–39）。
 */
export interface HSlot {
  id: string;
  text: string;
  state: SlotState;
  /** 分组（树状 / 同母所生）：同组连着排，换组换行。 */
  group?: string;
  /** 名牌旁的小字，只许是经文原字（如「以东」36:1、「妾」36:12）。 */
  note?: string;
}

/** 对名册带的改动（每一拍开始 enter / 做完 done 时施加）。 */
export type HEffect =
  | { op: 'add'; slot: HSlot; after?: string }
  | { op: 'state'; id: string; state: SlotState }
  | { op: 'text'; id: string; text: string }
  /** 戴「族长」环（界面圈，不写字）。 */
  | { op: 'ring'; ids: string[] }
  /** 把现有的格收成一个徽记贴在带顶（翻页 / 收一支），旧格从带上移走。 */
  | { op: 'fold'; label: string; group?: string }
  /** 把一组格收成一张「名牌堆」（不显示张数）。 */
  | { op: 'pile'; group: string; label: string }
  /** 名牌堆慢慢分开（并排 → 向两侧展开）。 */
  | { op: 'spread' }
  /** 名牌落在地图上（站点引用，不写坐标）。 */
  | { op: 'land'; ids: string[]; at: { site: string; dx?: number; dy?: number }[] };

interface BeatBase {
  /** 拍 id；点击区的热点 id 就是它（place 另有 `<id>-to`）。 */
  id: string;
  /** 本拍做完才出现的经文节号（须属于本幕、升序、跨拍升序）。 */
  verses?: number[];
  /** 本拍做完后停多久才接下一拍（最短阅读 / 静默，秒，0–3.5；停的时候没有热点）。 */
  readSec?: number;
  /** 本拍开始时对名册的改动（如长出空位、暗位）。 */
  enter?: HEffect[];
  /** 本拍做完时对名册的改动。 */
  done?: HEffect[];
  /** 提示条用语；不写用本幕 hint.start。 */
  hint?: string;
  /** 做不到：手指到头还不放（或拖放到不对的格），画面静 1 秒，直接出这一节；已出现过的发 replay 事件（淡显回顾卡）。 */
  overrun?: number;
}

/** 点一下目标格（目标格须是 on 或 dim 之外的可点格：点亮 dim、或点开 on）。 */
export interface TapBeat extends BeatBase {
  kind: 'tap';
  /** 点哪一格。不写 = 点 onMover 指的那只活物（点完由 done 长出一格，如 2 章给走兽飞鸟起名）。 */
  target?: string;
  /** 点击区放在章数据声明的某个会动的东西身上（只用它的屏幕位置，不改它、不画它）。 */
  onMover?: string;
}

/** 按住。mode 决定按住在做什么。 */
export interface HoldBeat extends BeatBase {
  kind: 'hold';
  /** 受作用的格（line 的行、write 的空位、spawn 的父名、ring 的名牌）。chain 模式按住带上任意处（热点 = 整条带），不用写。 */
  target?: string;
  /** 点击区放在章数据声明的某个会动的东西身上（按住这只活物，名字写进 target 空位）；不写 = 点击区就是 target 那一格。 */
  onMover?: string;
  mode: 'line' | 'ring' | 'write' | 'spawn' | 'chain';
  /**
   * 满量所需秒数：line 默认 years/100×0.35；ring 总秒数；write 每个字的秒数（默认 0.5）；spawn 每张的秒数（默认 0.3）；chain 每一块的秒数（默认 2.5）。
   */
  sec?: number;
  /** line：经文写的岁数（线长与它成正比，起点对齐）。 */
  years?: number;
  /** line：线尾——stone = 落一颗石子（「就死了」）；none = 什么也没有；fade = 线的尽头淡出（还没写完）。 */
  end?: 'stone' | 'none' | 'fade';
  /** spawn：按住期间一张一张滑出的名牌（按经文次序）。 */
  kids?: HSlot[];
  /** chain：依次亮起的格（须已在带上，暗着）；亮一块，前一块淡成灰（grayPrev）。 */
  chain?: string[];
  /** chain：每亮满一块出的节号（与 chain 一一对应，没有的写 0）。 */
  itemVerses?: number[];
  grayPrev?: boolean;
}

/** 把一块新名牌拖到目标格上（重物：速度有上限，要 sec 秒才到；拖到别的格会被推回）。 */
export interface PlaceBeat extends BeatBase {
  kind: 'place';
  card: { id: string; text: string };
  onto: string;
  /** 至少拖多久（秒，默认 2.5）。 */
  sec?: number;
  /** 放下后目标格仍是虚线位（人未到）。 */
  keepGhost?: boolean;
  /** 想放到别的格被推回时出的节（同 overrun 的规矩）。 */
  wrong?: number;
}

export type HBeat = TapBeat | HoldBeat | PlaceBeat;

export interface HBand {
  /** column = 竖排行（一行 = 名位 + 寿线，第 5 章）；row = 横排一行（16、17、30）；tiles = 名牌按组流排（10、35、36、49）。 */
  layout: 'column' | 'row' | 'tiles';
  /** 带在屏幕上的位置。 */
  at: 'top' | 'middle' | 'bottom';
  /** 先从账本里读这些 id 的现名，读不到用这里写的字（如 16 章首的亚伯兰、撒莱）；开幕就亮着。 */
  inherit?: { id: string; text: string }[];
  /** 开幕就在带上的格。 */
  slots?: HSlot[];
  /** 带上最多多少格（含将要长出的）。 */
  cap: number;
  /** column：最长的寿线对应的岁数（969）。 */
  lineMax?: number;
  /** 名牌最小宽高覆盖（不得小于 MIN_HIT）。 */
  tile?: { w?: number; h?: number };
}

export interface HConfig {
  band: HBand;
  beats: HBeat[];
  /** 本幕做完时，把名册里亮着的格写进账本（章末那一幕写 true；开发章不写）。 */
  commit?: boolean;
}

export const HOLD_MODES = ['line', 'ring', 'write', 'spawn', 'chain'] as const;
const STATES: readonly SlotState[] = ['on', 'dim', 'empty', 'ghost', 'gray'];

/** 一个按住拍满量要多少秒。 */
export function holdSeconds(b: HoldBeat, writeChars = 0): number {
  switch (b.mode) {
    case 'line': return b.sec ?? ((b.years ?? 0) / 100) * 0.35;
    case 'ring': return b.sec ?? 1.2;
    case 'write': return (b.sec ?? 0.5) * writeChars;
    case 'spawn': return (b.sec ?? 0.3) * (b.kids?.length ?? 0);
    case 'chain': return (b.sec ?? 2.5) * (b.chain?.length ?? 0);
  }
}
/** 一幕做下来的最短用时（秒）：各拍按住 / 拖放的最短秒数 + readSec 之和。章数据的 check.minSec 不得高于它。 */
export function minSecOf(cfg: HConfig): number {
  const slotText = new Map<string, string>();
  for (const sl of cfg.band.slots ?? []) slotText.set(sl.id, sl.text);
  for (const b of cfg.beats) {
    for (const e of [...(b.enter ?? []), ...(b.done ?? [])]) if (e.op === 'add') slotText.set(e.slot.id, e.slot.text);
  }
  let t = 0;
  for (const b of cfg.beats) {
    if (b.kind === 'hold') {
      const len = b.mode === 'write' ? (slotText.get(b.target ?? '') ?? '').length : 0;
      t += holdSeconds(b, len);
    } else if (b.kind === 'place') t += b.sec ?? 2.5;
    t += b.readSec ?? 0;
  }
  return t;
}

/** 配置检查：返回中文错误列表（空 = 合法）。act 的节号用来核对 verses。 */
export function checkHConfig(cfg: HConfig, actVerses: readonly number[]): string[] {
  const bad: string[] = [];
  const b0 = cfg?.band;
  if (!b0 || !['column', 'row', 'tiles'].includes(b0.layout)) return [`名册带 layout 须是 column / row / tiles，现在是 ${String(b0?.layout)}`];
  if (!['top', 'middle', 'bottom'].includes(b0.at)) bad.push(`名册带 at 须是 top / middle / bottom，现在是 ${String(b0.at)}`);
  if (!Number.isInteger(b0.cap) || b0.cap < 1 || b0.cap > 80) bad.push(`名册带 cap 须是 1–80 的整数，现在是 ${String(b0.cap)}`);
  if (b0.tile && ((b0.tile.w ?? MIN_HIT) < MIN_HIT || (b0.tile.h ?? MIN_HIT) < MIN_HIT)) bad.push(`点击区小于 ${MIN_HIT}px：名牌最小边长不得小于 ${MIN_HIT}（现在 ${b0.tile.w ?? '-'}×${b0.tile.h ?? '-'}）`);
  if (b0.layout === 'column' && !(b0.lineMax && b0.lineMax > 0)) bad.push('column 版式要写 lineMax（最长寿线对应的岁数）');
  if (!Array.isArray(cfg.beats) || !cfg.beats.length) return [...bad, '本幕没有任何一拍（beats 为空）：玩家的手要先做'];

  const ids = new Map<string, SlotState>();
  const addSlot = (s: HSlot, where: string): void => {
    if (!s || typeof s.id !== 'string' || !s.id) { bad.push(`${where}：格没有 id`); return; }
    if (ids.has(s.id)) bad.push(`${where}：格 id「${s.id}」重复（同名的人要用不同的 id，不合并）`);
    if (!STATES.includes(s.state)) bad.push(`${where}：格「${s.id}」的 state「${String(s.state)}」不认识`);
    if (typeof s.text !== 'string' || (!s.text && s.state === 'empty')) bad.push(`${where}：格「${s.id}」没有名字（只有「没有名字的小牌」可以写空字，空位要写将要写进去的字）`);
    ids.set(s.id, s.state);
  };
  for (const i of b0.inherit ?? []) addSlot({ id: i.id, text: i.text, state: 'on' }, '继承');
  for (const s of b0.slots ?? []) addSlot(s, '开幕格');

  const need = (id: string | undefined, where: string): void => { if (!id || !ids.has(id)) bad.push(`${where}：引用了带上还没有的格「${String(id)}」`); };
  const eff = (es: HEffect[] | undefined, where: string): void => {
    for (const e of es ?? []) {
      if (e.op === 'add') { addSlot(e.slot, where); if (e.after) need(e.after, where); }
      else if (e.op === 'state') { need(e.id, where); if (!STATES.includes(e.state)) bad.push(`${where}：state「${String(e.state)}」不认识`); }
      else if (e.op === 'text') need(e.id, where);
      else if (e.op === 'ring') e.ids.forEach((i) => need(i, where));
      else if (e.op === 'land') {
        e.ids.forEach((i) => need(i, where));
        if (e.ids.length !== e.at.length) bad.push(`${where}：落到地图的名牌数 ${e.ids.length} 与站点数 ${e.at.length} 不一致`);
        if (e.at.some((a) => typeof a?.site !== 'string')) bad.push(`${where}：落点要写站点引用`);
      } else if (!['fold', 'pile', 'spread'].includes(e.op)) bad.push(`${where}：改动 ${String((e as { op: string }).op)} 不认识`);
    }
  };

  const seenBeat = new Set<string>();
  let last = -Infinity;
  const checkVerse = (v: number, where: string): void => {
    if (!actVerses.includes(v)) bad.push(`${where}：经文 ${v} 不在本幕的 verses 里`);
    if (v <= last) bad.push(`${where}：经文 ${v} 次序倒了（前面已经到 ${last}）`);
    last = Math.max(last, v);
  };
  cfg.beats.forEach((b, i) => {
    const w = `第 ${i + 1} 拍（${b?.id ?? '?'}）`;
    if (!b || typeof b.id !== 'string' || !b.id) { bad.push(`${w}：没有 id`); return; }
    if (seenBeat.has(b.id)) bad.push(`${w}：拍 id 重复`);
    seenBeat.add(b.id);
    if (!['tap', 'hold', 'place'].includes(b.kind)) { bad.push(`${w}：kind「${String((b as { kind: string }).kind)}」不认识（只有 tap / hold / place，没有不用手的拍）`); return; }
    const rs = b.readSec ?? 0;
    if (!(rs >= 0 && rs <= 3.5)) bad.push(`${w}：readSec 须在 0–3.5 秒（自动通关的热点只等 4 秒；更长的阅读放进幕间「继续」）`);
    eff(b.enter, `${w} enter`);
    if (b.kind === 'tap') { if (b.target !== undefined || !b.onMover) need(b.target, w); }
    if (b.kind === 'hold') {
      if (!HOLD_MODES.includes(b.mode)) bad.push(`${w}：按住的 mode「${String(b.mode)}」不认识`);
      if (b.mode !== 'chain' && !(b.mode === 'ring' && b.onMover && b.target === undefined)) need(b.target, w);
      if (b.mode === 'chain' && b.onMover) bad.push(`${w}：chain 的点击区是整条带，不能放在活物身上`);
      if (b.sec !== undefined && !(b.sec >= 0.05)) bad.push(`${w}：sec 须不小于 0.05 秒（不能一按就满）`);
      if (b.mode === 'line') {
        if (!(b.years && b.years > 0)) bad.push(`${w}：line 要写 years（岁数）`);
        else if (b0.lineMax && b.years > b0.lineMax) bad.push(`${w}：years ${b.years} 超过带的 lineMax ${b0.lineMax}`);
        if (!['stone', 'none', 'fade'].includes(b.end ?? '')) bad.push(`${w}：line 的 end 须是 stone / none / fade`);
        if (holdSeconds(b) < 0.3) bad.push(`${w}：这条线按住不到 0.3 秒就满了`);
      }
      if (b.mode === 'write') { const t = ids.get(b.target ?? ''); if (t !== 'empty') bad.push(`${w}：write 的目标格须是空位（empty），现在是 ${String(t)}`); }
      if (b.mode === 'spawn') {
        if (!b.kids?.length) bad.push(`${w}：spawn 要写 kids`);
        for (const k of b.kids ?? []) addSlot(k, w);
      }
      if (b.mode === 'chain') {
        if (!b.chain?.length) bad.push(`${w}：chain 要写 chain（依次亮起的格）`);
        for (const c of b.chain ?? []) need(c, w);
        if (b.itemVerses && b.itemVerses.length !== (b.chain?.length ?? 0)) bad.push(`${w}：itemVerses 的个数须与 chain 一致`);
      }
    }
    if (b.kind === 'place') {
      need(b.onto, w);
      if (!b.card?.id || !b.card.text) bad.push(`${w}：place 要写 card（id 与名字）`);
      if ((b.sec ?? 2.5) < 0.5) bad.push(`${w}：place 的 sec 不得小于 0.5（重物，不能一拖就到）`);
    }
    if (b.kind === 'hold' && b.mode === 'chain') b.itemVerses?.forEach((v) => { if (v) checkVerse(v, w); });
    for (const v of b.verses ?? []) checkVerse(v, w);
    for (const v of [b.overrun, b.kind === 'place' ? b.wrong : undefined]) if (v !== undefined && !actVerses.includes(v)) bad.push(`${w}：做不到时出的节 ${v} 不在本幕的 verses 里`);
    eff(b.done, `${w} done`);
  });
  if (ids.size > b0.cap) bad.push(`带上最多会有 ${ids.size} 格，超过 cap ${b0.cap}`);
  return bad;
}
