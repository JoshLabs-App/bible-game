/**
 * 模板 I 的「vision」做法（梦、异象、云中的虹、梯子、举目停留）的配置类型与配置检查（纯逻辑，不碰 DOM）。
 * 只看不造：这里没有「造」的类型——没有人形、使者、翅膀、声音，静物只有 branch / basket / ear / star / cloud / sun / moon 七种程序画法。
 * 神的话只能经 marks 以经文原句出现（节号，原文由外壳取自 src/data/scripture）。
 * 配置不合法时 checkVisionConfig 返回中文一句一条，init 会把它们合成一个 Error 抛出（章数据写错当场红）。
 */
import type { At } from '../../../data/chapters/types';

/** 经文出现的时机：所在步骤完成度（0–1]；不写 = 1（步骤做完那一刻）。手先做：不允许 0。 */
export interface VMark { verse: number; at?: number }

export type VItemKind = 'branch' | 'basket' | 'ear' | 'star' | 'cloud' | 'sun' | 'moon';
/** 梦里的静物（程序画法，x / y 是叠层内的比例位置 0–1）；label 给「看过没有」的小圆点用；size 是点击区边长（屏幕像素，不小于 44，默认 56）。 */
export interface VItem { id: string; kind: VItemKind; x: number; y: number; size?: number; label?: string }

/** 一幅画面（全部程序画，颜色一律取令牌）。 */
export interface VScene {
  /** 底色：night 夜、dusk 黄昏、day 白昼、void 只有黑暗（第 1 章第一日）。 */
  tone: 'night' | 'dusk' | 'day' | 'void';
  /** 叠层高度（屏）：1 = 一屏；梯子这种要往上升很多屏的写大一点（≤ 4）。 */
  height?: number;
  /** 星点数、云带数、随机种子（星与云的位置由种子定，同一幕每次都一样）。 */
  stars?: number;
  clouds?: number;
  seed?: number;
  /** 梯子：两根立柱 + 等距横档；waves = 横档自己明暗交错（上去下来的画法）：只有横档的明度在变，梯子不发光，上面没有任何东西。 */
  ladder?: { rungs: number; waves: boolean };
  /** 虹：一道淡的彩色弧带，tokens 是渐变用的令牌色（不标颜色名、不数几色）；keep = 做完留在屏幕上沿。 */
  arc?: { tokens: string[]; keep?: boolean };
  /** 光：从一点慢慢亮开的光晕（第一日的光）；只是亮度，不是形象。 */
  glow?: { x: number; y: number };
  items?: VItem[];
}

/** quiet = 这一步梯子横档的明暗停住（读段里一切静下来）。 */
interface Base { hint?: string; marks?: VMark[]; scene?: number; quiet?: boolean }
export type VStage = Base & (
  /** 往上划：叠层随手指上升；有速度上限（liftSec = 从头到顶最短要多少秒）、越到顶越慢（resist）；松手停在原处，不回落。 */
  | { kind: 'lift'; liftSec: number; travel?: number; resist?: number; to?: number }
  /** 按住：任意处按住，累计 sec 秒（松手暂停，不清零；decay = 松手后每秒退掉的完成度比例，已出现的经文不收回）。 */
  | { kind: 'hold'; sec: number; decay?: number }
  /** 自己展开（虹画出来）：sec 秒，手对它没有作用；start = 'hold' 要玩家按住才开始，开始后松手也继续；endRelease = 画完时手还按着就等手拿开。 */
  | { kind: 'unfold'; sec: number; start: 'hold' | 'auto'; endRelease?: boolean }
  /** 静一下：什么也不发生（梯顶之上只有云和星）。 */
  | { kind: 'still'; sec: number }
  /** 逐个点：每个静物点一次亮一格，点满才算（数的是经文写的数）。 */
  | { kind: 'tap'; items: string[] }
  /** 读完点一下往下读：dwell 秒内点了没反应（最短阅读时间）。 */
  | { kind: 'turn'; dwell: number }
  /** 举目停留：真实地图的镜头抬到远处（look），停 sec 秒，什么也不发生，再落回；spot = 远处亮起一个小亮点（只是位置记号，不是建筑，不是别的东西）。 */
  | { kind: 'gaze'; sec: number; look: At; zoom: number; spot?: At }
);

export interface IVision {
  scenes: VScene[];
  stages: VStage[];
  /** 一开始叠层就是升满的（整幕都在画面里读，不用先往上划；第 1 章的六日）。 */
  raised?: boolean;
  /** 全部做完后叠层落回的时间（秒），默认 3。 */
  settleSec?: number;
}

/** 点击区最小边长（屏幕 CSS 像素）。 */
export const MIN_HIT = 44;
export const DEFAULT_HIT = 56;
export const ITEM_KINDS: readonly VItemKind[] = ['branch', 'basket', 'ear', 'star', 'cloud', 'sun', 'moon'];

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** 配置检查；verses = 本幕声明的节号（章数据 act.verses）。空数组 = 合法。 */
export function checkVisionConfig(v: IVision | undefined, verses: readonly number[]): string[] {
  const bad: string[] = [];
  if (!v) return ['模板 I vision：缺少 vision 配置'];
  if (!Array.isArray(v.scenes) || v.scenes.length < 1 || v.scenes.length > 8) bad.push('scenes 要有 1–8 幅画面');
  if (!Array.isArray(v.stages) || v.stages.length < 1 || v.stages.length > 14) { bad.push('stages 要有 1–14 个步骤'); return bad; }
  const scenes = v.scenes ?? [];
  scenes.forEach((s, i) => {
    const w = `scenes[${i}]`;
    if (!['night', 'dusk', 'day', 'void'].includes(s.tone)) bad.push(`${w}.tone 不认识：${s.tone}`);
    const h = s.height ?? 1;
    if (!fin(h) || h < 1 || h > 4) bad.push(`${w}.height=${h} 超出 [1, 4]`);
    for (const k of ['stars', 'clouds'] as const) { const n = s[k] ?? 0; if (!Number.isInteger(n) || n < 0 || n > 200) bad.push(`${w}.${k}=${n} 要是 0–200 的整数`); }
    if (s.ladder && (!Number.isInteger(s.ladder.rungs) || s.ladder.rungs < 3 || s.ladder.rungs > 60)) bad.push(`${w}.ladder.rungs 要是 3–60 的整数`);
    if (s.arc) {
      if (!s.arc.tokens?.length || s.arc.tokens.length > 8) bad.push(`${w}.arc.tokens 要有 1–8 个令牌色`);
      for (const t of s.arc.tokens ?? []) if (!/^--[a-z0-9-]+$/.test(t)) bad.push(`${w}.arc.tokens 里 ${t} 不是令牌名（要写 --xxx，不写色值）`);
    }
    const seen = new Set<string>();
    for (const it of s.items ?? []) {
      if (!it.id || seen.has(it.id)) bad.push(`${w}.items 的 id 空或重复：${it.id}`);
      seen.add(it.id);
      if (!ITEM_KINDS.includes(it.kind)) bad.push(`${w}.items[${it.id}].kind=${it.kind} 不认识（只能画 ${ITEM_KINDS.join(' / ')}）`);
      if (!fin(it.x) || !fin(it.y) || it.x < 0 || it.x > 1 || it.y < 0 || it.y > 1) bad.push(`${w}.items[${it.id}] 位置要在 0–1 内`);
      const sz = it.size ?? DEFAULT_HIT;
      if (!fin(sz) || sz < MIN_HIT) bad.push(`${w}.items[${it.id}] 点击区 ${sz}px 小于 ${MIN_HIT}px`);
    }
  });
  const first = v.stages[0]!;
  const interactive = (st: VStage): boolean => st.kind === 'lift' || st.kind === 'hold' || st.kind === 'tap' || st.kind === 'turn';
  if (!interactive(first)) bad.push(`第一个步骤必须是玩家的手先做（lift / hold / tap / turn），不能是 ${first.kind}`);
  let last = -Infinity;
  const used = new Set<number>();
  v.stages.forEach((st, i) => {
    const w = `stages[${i}](${st.kind})`;
    if (st.scene !== undefined && (!Number.isInteger(st.scene) || st.scene < 0 || st.scene >= scenes.length)) bad.push(`${w}.scene=${st.scene} 超出 scenes`);
    const num = (n: string, x: unknown, lo: number, hi: number): void => { if (!fin(x) || x < lo || x > hi) bad.push(`${w}.${n}=${String(x)} 超出 [${lo}, ${hi}]`); };
    switch (st.kind) {
      case 'lift':
        num('liftSec', st.liftSec, 2, 60);
        if (st.travel !== undefined) num('travel', st.travel, 0.3, 0.7);
        if (st.resist !== undefined) num('resist', st.resist, 0, 0.9);
        if (st.to !== undefined) num('to', st.to, 0.05, 1);
        break;
      case 'hold': num('sec', st.sec, 0.5, 30); if (st.decay !== undefined) num('decay', st.decay, 0, 1); break;
      case 'unfold': num('sec', st.sec, 2, 40); if (st.start !== 'hold' && st.start !== 'auto') bad.push(`${w}.start 要写 hold 或 auto`); if (st.start === 'auto' && i === 0) bad.push(`${w} 自己展开不能是第一步`); break;
      case 'still': num('sec', st.sec, 0.5, 30); break;
      case 'turn': num('dwell', st.dwell, 0, 30); break;
      case 'gaze':
        num('sec', st.sec, 1, 30); num('zoom', st.zoom, 0.05, 4);
        if (!st.look?.site) bad.push(`${w}.look 要写站点`);
        if (st.spot && !st.spot.site) bad.push(`${w}.spot 要写站点`);
        break;
      case 'tap': {
        const ids = (scenes[st.scene ?? 0]?.items ?? []).map((q) => q.id);
        if (!st.items?.length || st.items.length > 9) bad.push(`${w}.items 要有 1–9 个`);
        for (const id of st.items ?? []) if (!ids.includes(id)) bad.push(`${w}.items 里 ${id} 不在画面 ${st.scene ?? 0} 的静物里`);
        if (new Set(st.items).size !== (st.items ?? []).length) bad.push(`${w}.items 有重复`);
        break;
      }
      default: bad.push(`${w} 不认识的步骤`);
    }
    for (const m of st.marks ?? []) {
      if (!verses.includes(m.verse)) bad.push(`${w}.marks 的 ${m.verse} 节不在本幕 verses 里`);
      if (used.has(m.verse)) bad.push(`${w}.marks 的 ${m.verse} 节重复出现`);
      used.add(m.verse);
      if (m.verse < last) bad.push(`${w}.marks 的 ${m.verse} 节次序倒了（经文必须升序）`);
      last = m.verse;
      const at = m.at ?? 1;
      if (!fin(at) || at <= 0 || at > 1) bad.push(`${w}.marks[${m.verse}].at=${at} 要在 (0, 1]：手先做，经文在做的过程中或做完才出，不能一开始就出`);
    }
    const ms = (st.marks ?? []).map((m) => m.at ?? 1);
    if (ms.some((a, k) => k > 0 && a < ms[k - 1]!)) bad.push(`${w}.marks 的 at 要升序`);
  });
  for (const x of verses) if (!used.has(x)) bad.push(`本幕声明的 ${x} 节没有任何步骤会让它出现（会靠外壳补齐，不是设计意图）`);
  if (v.settleSec !== undefined && (!fin(v.settleSec) || v.settleSec < 0.5 || v.settleSec > 10)) bad.push(`settleSec=${v.settleSec} 超出 [0.5, 10]`);
  return bad;
}

/** 配置给出的最短用时（秒）：每个步骤的下限相加 + 落回；章数据 check.minSec 不应高于它的 1.0 倍，通关剧本的「最短用时」也以它为底。 */
export function visionMinSec(v: IVision): number {
  let t = v.settleSec ?? 3;
  for (const st of v.stages) {
    if (st.kind === 'lift') t += st.liftSec;
    else if (st.kind === 'hold' || st.kind === 'unfold' || st.kind === 'still' || st.kind === 'gaze') t += st.sec;
    else if (st.kind === 'turn') t += st.dwell;
  }
  return t;
}
