/**
 * 模板 C「建造与立记」的配置类型与配置检查（纯数据，不碰画布、不碰 DOM；检查脚本与模板共用）。
 * 一幕 = 一件要立起来的东西（build）+ 一串按次序做的手上动作（steps）。每一步的手势只有八种：
 *   tap 点 · carry 拖到 · scrub 来回划 · hold 按住 · follow 跟着前沿拖 · try 试着做（做不到）· rest 手放开 · walk 走过去（自动）。
 * 位置一律写 At（站点 + 世界偏移，章节单位），模板不出现坐标数字；经文只写节号。
 */
import type { ActDef, At } from '../../../data/chapters/types';

/** 立起来的东西的样子：坛（石块垒）、柱、石堆、井、砖塔、方舟、帐棚、地基轮廓。 */
export type BuildKind = 'altar' | 'pillar' | 'heap' | 'well' | 'tower' | 'ark' | 'tent' | 'plot';
/** 手上拿的东西的样子：石、砖、木料、名牌、油罐、收着的帐棚。 */
export type ItemKind = 'stone' | 'brick' | 'plank' | 'plate' | 'jar' | 'tent';
/** 东西从哪儿来：一个位置，或某个会动的东西（驴背上的帐棚）。 */
export type Src = At | { mover: string };

export interface BuildSpec {
  kind: BuildKind;
  /** 立在哪个站点（+ 偏移）。 */
  at: At;
  /** 一共几块（场景演绎，界面不显示）；各步加起来的块数不得超过它。 */
  parts: number;
}

/** 前面的幕已经立好的东西：本幕一开始就静态画出来（同一章里几幕共用一处地方）。 */
export interface Stood { kind: BuildKind; at: At; parts?: number; anoint?: number }

/** 经文出现的时机：at = 本步进度达到多少时出现（0 = 第一次有效动作，1 = 做完，不写 = 做完）。玩家的手先做，经文后出。 */
export interface RevealSpec { verse: number; at?: number }

interface Base {
  id: string;
  /** 提示条用语（界面短语，不是经文；不写「失败 / 错误 / 再试」）。 */
  hint: string;
  reveal?: RevealSpec;
  /** 进入这一步时镜头缓缓移到这里（缩放档）。 */
  cam?: { at: At; zoom: number };
}

/** 点：每个目标点一下算一块（adds=false 则不算）。seq = 必须依次点（先点后面的：画面静一下、没有反应）；pour = 点一下就奠酒 / 浇油。 */
export interface TapStep extends Base { kind: 'tap'; targets: At[]; order: 'seq' | 'free'; adds?: boolean; pour?: 'wine' | 'oil' }
/** 拖到：一件一件拖进 to 的圈里（半径 r，世界单位）。东西是「重」的：落后手指，速度有上限（speed，世界单位 / 秒）；手指在圈里松手它自己落进去，在圈外松手它滑回原处。 */
export interface CarryStep extends Base { kind: 'carry'; item: ItemKind; count: number; from: Src | Src[]; to: At; r?: number; speed: number; adds?: boolean }
/** 来回划：在一条线（中心 at、半长 span、方向 angle 度）上来回，每过一边算一笔，满 strokes 笔做完。grow = 做完时一共长出几块。松手进度不退。 */
export interface ScrubStep extends Base { kind: 'scrub'; at: At; span: number; angle?: number; width?: number; strokes: number; grow?: number }
/** 按住：在 at 的圈（半径 r）里按住 sec 秒。松手：keep 不退 / fade 慢慢退 / reset 收回起点。crew = 按住的时候这些人在取料处与建处之间来回走。 */
export interface HoldStep extends Base { kind: 'hold'; at: At; sec: number; r?: number; release?: 'keep' | 'fade' | 'reset'; grow?: number; pour?: 'wine' | 'oil'; crew?: { movers: string[]; from: At } }
/** 跟着前沿拖：前沿沿 path 以固定速度走完要 sec 秒，手指要留在前沿 lag 像素以内，离开就暂停；镜头跟着前沿并拉远到 zoomTo。 */
export interface FollowStep extends Base { kind: 'follow'; path: At[]; sec: number; lag?: number; zoomTo?: number; grow?: number }
/** 试着做：东西拖不过去（弹回），试 tries 次，第 tries 次之后这一步就算走完（经文原句出现）。gesture=tap 时点一下东西算一次。 */
export interface TryStep extends Base { kind: 'try'; item: ItemKind; from: Src; to: At; tries: number; gesture?: 'drag' | 'tap' }
/** 手放开：sec 秒里不碰屏幕；touch = pause（碰了就暂停）/ ignore（碰了不管）。 */
export interface RestStep extends Base { kind: 'rest'; sec: number; touch?: 'pause' | 'ignore'; grow?: number }
/** 走过去：本幕声明的某个人自己走到 to（不要手）；用来「站到坛前」。 */
export interface WalkStep extends Base { kind: 'walk'; mover: string; to: At; speed?: number }

export type Step = TapStep | CarryStep | ScrubStep | HoldStep | FollowStep | TryStep | RestStep | WalkStep;

export interface CConfig {
  build: BuildSpec;
  stood?: Stood[];
  steps: Step[];
  /** 最后一步做完以后画面静多久再交给外壳补经文（秒，默认 0.6）。 */
  endSec?: number;
  /** 镜头锁定（默认锁：手指拖动不当成拖地图）。 */
  lockCamera?: boolean;
}

export const BUILD_KINDS: readonly BuildKind[] = ['altar', 'pillar', 'heap', 'well', 'tower', 'ark', 'tent', 'plot'];
export const ITEM_KINDS: readonly ItemKind[] = ['stone', 'brick', 'plank', 'plate', 'jar', 'tent'];
export const STEP_KINDS = ['tap', 'carry', 'scrub', 'hold', 'follow', 'try', 'rest', 'walk'] as const;
/** 提示条里不许出现的词：做不到时画面只静一下、直接出经文原句，不弹失败框、不扣分、不重来。 */
export const BANNED_HINT = /失败|错误|再试|重来|重试|扣分|惩罚|天使|使者|神的声音/;

/** 这一步做完（或做到某个进度）时一共贡献几块。 */
export function stepParts(st: Step): number {
  switch (st.kind) {
    case 'tap': return st.adds === false ? 0 : st.targets.length;
    case 'carry': return st.adds === false ? 0 : st.count;
    case 'scrub': case 'hold': case 'follow': case 'rest': return st.grow ?? 0;
    default: return 0;
  }
}

const isAt = (a: unknown): a is At => !!a && typeof a === 'object' && typeof (a as At).site === 'string' && (a as At).site !== '';
const num = (v: unknown, lo: number, hi: number): boolean => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/**
 * 配置检查：返回违规清单（中文一句一条），空数组 = 合法。act 给了就一并核对经文节号与会动的东西是否在本幕声明过。
 * 模板的 init 在清单非空时抛错（一条一行，指到哪一步哪个字段），章数据写错当场就红，不会带着坏配置玩下去。
 */
export function validateConfig(cfg: CConfig, act?: ActDef): string[] {
  const bad: string[] = [];
  const e = (m: string) => bad.push(m);
  if (!cfg || typeof cfg !== 'object') return ['配置不是对象'];
  const b = cfg.build;
  if (!b || !BUILD_KINDS.includes(b.kind)) e(`build.kind 要写 ${BUILD_KINDS.join(' / ')}，现在是 ${String(b?.kind)}`);
  if (!b || !isAt(b.at)) e('build.at 要写站点（{ site, dx?, dy? }）');
  if (!b || !Number.isInteger(b.parts) || b.parts < 1 || b.parts > 40) e(`build.parts 要是 1–40 的整数，现在是 ${String(b?.parts)}`);
  for (const [i, s] of (cfg.stood ?? []).entries()) {
    if (!BUILD_KINDS.includes(s.kind)) e(`stood[${i}].kind 不认识：${String(s.kind)}`);
    if (!isAt(s.at)) e(`stood[${i}].at 要写站点`);
  }
  if (!Array.isArray(cfg.steps) || !cfg.steps.length) { e('steps 至少要有一步'); return bad; }
  if (cfg.endSec !== undefined && !num(cfg.endSec, 0, 10)) e(`endSec 要在 0–10 秒，现在是 ${cfg.endSec}`);
  const ids = new Set<string>();
  const moverIds = new Set((act?.movers ?? []).map((m) => m.id));
  let total = 0, lastVerse = -1, lastAt = -1;
  const mover = (w: string, id: unknown) => { if (act && !moverIds.has(String(id))) e(`${w}：${String(id)} 不是本幕 movers 里声明过的（会动的东西只能在章数据里声明）`); };
  for (const [i, st] of cfg.steps.entries()) {
    const w = `第 ${i + 1} 步（${st?.id ?? '?'}）`;
    if (!st || !STEP_KINDS.includes(st.kind)) { e(`${w}：kind 要写 ${STEP_KINDS.join(' / ')}，现在是 ${String((st as Step)?.kind)}`); continue; }
    if (!st.id || ids.has(st.id)) e(`${w}：步 id 缺失或重复`);
    ids.add(st.id);
    if (!st.hint) e(`${w}：缺提示条用语 hint`);
    else if (BANNED_HINT.test(st.hint)) e(`${w}：提示条「${st.hint}」含有失败 / 重来类字眼，做不到时画面只静一下、直接出经文`);
    if (st.cam && (!isAt(st.cam.at) || !num(st.cam.zoom, 0.05, 6))) e(`${w}：cam 要写 { at, zoom（0.05–6） }`);
    if (st.reveal) {
      const r = st.reveal, at = r.at ?? 1;
      if (!Number.isInteger(r.verse)) e(`${w}：reveal.verse 要是节号`);
      else if (act && !act.verses.includes(r.verse)) e(`${w}：经文第 ${r.verse} 节不在本幕 verses（${act.verses.join(',')}）里`);
      if (!num(at, 0, 1)) e(`${w}：reveal.at 要在 0–1，现在是 ${String(r.at)}`);
      if (r.verse < lastVerse || (r.verse === lastVerse)) e(`${w}：经文第 ${r.verse} 节次序不对（上一处是 ${lastVerse}，必须严格升序）`);
      lastVerse = r.verse; lastAt = at;
    }
    switch (st.kind) {
      case 'tap':
        if (!Array.isArray(st.targets) || !st.targets.length || !st.targets.every(isAt)) e(`${w}：targets 要写至少一个站点位置`);
        if (st.order !== 'seq' && st.order !== 'free') e(`${w}：order 要写 seq 或 free`);
        break;
      case 'carry': {
        if (!ITEM_KINDS.includes(st.item)) e(`${w}：item 不认识：${String(st.item)}`);
        if (!Number.isInteger(st.count) || st.count < 1 || st.count > 40) e(`${w}：count 要是 1–40 的整数`);
        const froms = Array.isArray(st.from) ? st.from : [st.from];
        if (Array.isArray(st.from) && st.from.length !== st.count) e(`${w}：from 给了 ${st.from.length} 个位置，但 count=${st.count}（要么写一个，要么一件一个）`);
        for (const f of froms) { if ('mover' in (f as object)) mover(w, (f as { mover: string }).mover); else if (!isAt(f)) e(`${w}：from 里有写不对的位置`); }
        if (!isAt(st.to)) e(`${w}：to 要写站点位置`);
        if (!num(st.speed, 5, 2000)) e(`${w}：speed 要在 5–2000（世界单位 / 秒），现在是 ${String(st.speed)}`);
        if (st.r !== undefined && !num(st.r, 8, 400)) e(`${w}：r 要在 8–400`);
        break;
      }
      case 'scrub':
        if (!isAt(st.at)) e(`${w}：at 要写站点位置`);
        if (!num(st.span, 20, 400)) e(`${w}：span 要在 20–400`);
        if (!Number.isInteger(st.strokes) || st.strokes < 2 || st.strokes > 60) e(`${w}：strokes 要是 2–60 的整数`);
        break;
      case 'hold':
        if (!isAt(st.at)) e(`${w}：at 要写站点位置`);
        if (!num(st.sec, 0.5, 60)) e(`${w}：sec 要在 0.5–60 秒`);
        for (const m of st.crew?.movers ?? []) mover(w, m);
        if (st.crew && !isAt(st.crew.from)) e(`${w}：crew.from 要写站点位置`);
        break;
      case 'follow':
        if (!Array.isArray(st.path) || st.path.length < 2 || !st.path.every(isAt)) e(`${w}：path 要写至少两个站点位置`);
        if (!num(st.sec, 1, 120)) e(`${w}：sec 要在 1–120 秒`);
        if (st.zoomTo !== undefined && !num(st.zoomTo, 0.05, 6)) e(`${w}：zoomTo 要在 0.05–6`);
        break;
      case 'try':
        if (!ITEM_KINDS.includes(st.item)) e(`${w}：item 不认识：${String(st.item)}`);
        if ('mover' in (st.from as object)) mover(w, (st.from as { mover: string }).mover); else if (!isAt(st.from)) e(`${w}：from 写不对`);
        if (!isAt(st.to)) e(`${w}：to 要写站点位置`);
        if (!Number.isInteger(st.tries) || st.tries < 1 || st.tries > 10) e(`${w}：tries 要是 1–10 的整数`);
        break;
      case 'rest':
        if (!num(st.sec, 0.5, 60)) e(`${w}：sec 要在 0.5–60 秒`);
        break;
      case 'walk':
        mover(w, st.mover);
        if (!isAt(st.to)) e(`${w}：to 要写站点位置`);
        break;
    }
    total += stepParts(st);
  }
  if (b && Number.isInteger(b.parts) && total > b.parts) e(`各步一共要放 ${total} 块，但 build.parts 只有 ${b.parts}`);
  void lastAt;
  return bad;
}
