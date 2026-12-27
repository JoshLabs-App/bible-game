/**
 * 外壳 v1 的模板接口（Template）与外壳给模板的上下文（ShellCtx）。
 * 模板只做「这一幕怎么玩」：进入、每帧更新、指针输入、完成条件、热点、叠层、状态校验；
 * 幕推进、经文出现、台账、镜头、会动的东西的创建与朝向，都是外壳的事。
 */
import type { ActDef, At, ChapterDef, TemplateId } from '../../data/chapters/types';
import type { ShellCamera } from '../../engine/shell/camera';
import type { Herd } from '../../engine/shell/herd';
import type { Mover } from '../../engine/shell/mover';

/** 外壳统一输入：一次只认一根手指；第二根手指、不在按下状态的 move / up 外壳直接丢弃，模板只会看到成对的 down … up | cancel。 */
export interface ShellPointer {
  kind: 'down' | 'move' | 'up' | 'cancel';
  id: number;
  /** 画布内的屏幕坐标（CSS 像素）与对应的世界坐标。 */
  sx: number;
  sy: number;
  wx: number;
  wy: number;
}

/** 可点区域（屏幕 CSS 像素）。QA 用它检查点击区 ≥ 44px、不被经文卡遮挡，自动通关用它找目标。 */
export interface Hotspot { id: string; x: number; y: number; w: number; h: number }

/** 叠层画布：模板只能往这里画提示用的亮区、路、标记；人物与牲畜只能经 Mover 由外壳画。 */
export interface DrawLayer {
  ctx: CanvasRenderingContext2D;
  cam: ShellCamera;
  time: number;
  /** 取主题令牌色（CSS 变量名，如 '--gold-bright'），不写字面色值。 */
  token(name: string): string;
}

export interface ShellCtx {
  readonly def: ChapterDef;
  readonly act: ActDef;
  readonly camera: ShellCamera;
  /** 游戏时间（秒）与本幕已过的时间。 */
  readonly time: number;
  readonly actTime: number;
  /** 站点（+ 偏移）→ 世界坐标。 */
  site(at: At | string): { x: number; y: number };
  /** 本幕声明的会动的东西 / 牧群（章数据 movers、herds）；取不到就抛错，模板不能自己造。 */
  mover(id: string): Mover;
  herd(id: string): Herd;
  /** 让某一节经文出现（必须是本幕声明的、按升序）；本幕做完时外壳会补齐没出现的。 */
  reveal(verse: number): void;
  /** 种子确定的随机数（0..1）：自动通关与乱点可复现。 */
  rand(): number;
  /** 本界面幕（uiAct 相同的幕算同一幕）已过的时间（秒）：画面动画（呼吸、虚线、尘沙飘动）用它，同一界面幕里不因换模板幕而重来。 */
  readonly groupTime: number;
  /** 已出现的经文节号（整章累计，升序）。 */
  readonly verses: readonly number[];
  /** 发一个离散事件给界面层（声音等）；外壳自己只发 act / verse，别的由模板按需发。 */
  emit(e: ShellEvent): void;
  /** 触感（毫秒或节奏数组）；界面层决定真震不震。 */
  vibrate(ms: number | number[]): void;
  /** 玩家想拖被锁住的镜头：计一次（界面提示条抖一下、声音层轻响一下）。 */
  lockTry(): void;
}

/** 离散事件（外壳 → 界面层）。外壳发 { t: 'act', act } 与 { t: 'verse', n }；模板可发自己的（第 13 章的 grab / drop / give / dir / leg / line）。 */
export interface ShellEvent { t: string; [k: string]: unknown }

/** 提示条的完整内容（界面照画）：text 为空且 button 为 null 时不显示；chips 是「看过没有」的小圆点；tone 控制配色（locked = 只能看着、strain = 越拖越沉）。 */
export interface ShellHint {
  text: string;
  button: string | null;
  chips: { label: string; on: boolean }[] | null;
  tone: 'normal' | 'locked' | 'strain';
}

export interface Template<C = unknown, S = unknown> {
  id: TemplateId;
  /** 进入一幕：造出本幕状态（会动的东西已由外壳按章数据摆好）。 */
  init(ctx: ShellCtx, cfg: C): S;
  /** 每帧更新（纯逻辑，不碰 DOM / 画布）。dt 可以是 0。 */
  update(s: S, dt: number, ctx: ShellCtx): void;
  /** 指针输入（已由外壳过滤成单指、成对）。 */
  pointer(s: S, ev: ShellPointer, ctx: ShellCtx): void;
  /** 完成条件；为 true 时外壳补齐本幕经文并进入「做完」。 */
  done(s: S): boolean;
  /** 当前可点的东西（屏幕坐标）。 */
  hotspots(s: S, ctx: ShellCtx): Hotspot[];
  /** 向叠层画亮区、路、标记（在人物与布景之后、地名之后）。 */
  draw(s: S, layer: DrawLayer, ctx: ShellCtx): void;
  /** 可选：画在人物与布景之前（路迹、引导虚线、园子）。 */
  drawUnder?(s: S, layer: DrawLayer, ctx: ShellCtx): void;
  /** 可选：画在人物与布景之后、地名之前（雾 / 亮区遮罩）。 */
  drawMid?(s: S, layer: DrawLayer, ctx: ShellCtx): void;
  /** 可选：下一幕开场镜头的落点（地面空闲时预热瓦片用，到时不露低清垫底块）。 */
  prewarm?(s: S, ctx: ShellCtx): readonly import('../../engine/shell/camera').CameraGoal[];
  /** 可选：玩的时候的提示条（会随状态变）；不给就用章数据的 hint.start。返回 null = 不显示。 */
  hint?(s: S, ctx: ShellCtx): ShellHint | null;
  /** 本模板的状态不变量，违规写成中文一句；空数组 = 合法。乱点剧本每 50 次动作调一次。 */
  validate(s: S, ctx: ShellCtx): string[];
  /** 给 QA 看的状态快照（可选）。 */
  snapshot?(s: S): unknown;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTemplate = Template<any, any>;
export type TemplateTable = Partial<Record<TemplateId, AnyTemplate>>;
/** 按需载入的模板：首屏只取起始幕要用的，其余等页面空闲（或玩家点「继续」前）再取。 */
export type TemplateLoaders = Partial<Record<TemplateId, () => Promise<AnyTemplate>>>;

export type ShellPhase = 'play' | 'between' | 'end';

/** 界面要的东西（经文卡、提示条、按钮），外壳每帧给一份，界面脏检查后写 DOM。 */
export interface ShellView {
  chapter: number;
  title: string;
  actIndex: number;
  actCount: number;
  actTitle: string;
  phase: ShellPhase;
  /** 提示条内容；null = 不显示。 */
  hint: ShellHint | null;
  /** 'next' = 继续下一幕；'again' = 再玩一次；null = 没有按钮（提示条自带的按钮在 hint.button）。 */
  button: 'next' | 'again' | null;
  /** 经文卡里的节号：同一界面幕（uiAct 相同）已出现的节号；cardFresh 的幕在本幕出第一节之前为空。 */
  verses: number[];
  /** 界面幕号（章数据 uiAct，不写 = 幕序号 + 1）、本章经文范围、被锁住的镜头被试拖的次数。 */
  uiAct: number;
  verseRange: [number, number];
  lockTries: number;
}
