/**
 * 章数据接口（外壳 v1，B0-5a）：创世记 50 章共用一个外壳，每章 = 一份「章数据」+ 模板配置。
 * 章数据文件（genNN.ts）只放纯数据，只许 `import type`（登记表脚本会把文件单独转译执行，不能带运行时依赖）。
 * 经文只写节号，原文由 src/data/scripture 取，不在章数据里抄；章数据里不出现坐标数字，只引用站点与相对偏移。
 * 与方案 6.1 的差异与理由见 docs/SHELL.md「与方案不同之处」。
 */

/** 十种玩法模板（玩法表第三节）；dev-* 是只在开发和测试里存在的假章用模板。 */
export type TemplateId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'K' | 'dev-tap' | 'dev-walk';

/** 会动的东西的物种（精灵与步态由外壳按物种统一决定，章与模板里不碰精灵）。 */
export type MoverSpecies =
  // 第 13 章起的原有五种
  | 'patriarch' | 'lot' | 'clansman' | 'sheep' | 'cattle'
  // SHELL-3a：平民与孩子（6×5 人物图集，与 patriarch_sheet 同布局）
  | 'citizen_woman' | 'citizen_mid' | 'citizen_old' | 'citizen_youth' | 'child' | 'villager'
  // 仆人与埃及人
  | 'egypt_servant' | 'elder_servant' | 'egypt_man' | 'egypt_woman' | 'egypt_child'
  // 具名人物
  | 'isaac_adult' | 'isaac_boy' | 'jacob_adult' | 'esau' | 'benjamin' | 'ephraim' | 'hagar' | 'ahuzzath' | 'adam' | 'eve'
  // 牲畜与野兽（4×4 羊式图集：行 0 待机斜前、行 1 行走斜前、行 2 行走背影、行 3 待机背影）
  | 'lamb' | 'donkey' | 'donkey_loaded' | 'camel' | 'camel_loaded' | 'deer';

/** 区域：决定裁片、站点集与原点。'dev' = 没有地图的平地（假章用）。 */
export type RegionId = 'dev' | 'canaan' | 'egypt' | 'haran' | 'mesopotamia' | 'sinai';

/** 站点引用：用主沙盘站点表里的站点，或「某站点 + 相对偏移」（偏移单位 = 章节单位，约 1 主沙盘世界像素）。 */
export type SiteRef =
  | {
      id: string; from: 'MIDDLE_EAST_SITES';
      /** 图外名牌（可选，REGION-1a）：这个站点故意落在本章区域之外（例如埃及章里的哈兰）。外壳把它放在区域边缘内、方向对准真实位置，只能用来标名牌，不能放人、放布景、当镜头。不写 = 站点必须在区域内，否则报错。 */
      offMap?: true;
    }
  /** 区域自带的地标（例如迦南的约旦河谷折点、盐海西岸），由外壳的区域表给坐标；章数据里不出现坐标数字。 */
  | { id: string; from: 'REGION_SITES' }
  | { id: string; nearSite: string; dx: number; dy: number; tag?: '示意' };

/** 位置：站点（+ 相对偏移）。 */
export interface At { site: string; dx?: number; dy?: number }

export interface CameraPlan {
  /** 镜头中心站点（+ 偏移）。 */
  at: At;
  /** 缩放档（章节单位 → 屏幕像素）。 */
  zoom: number;
  /** 本幕玩家拖不动镜头。 */
  lock?: boolean;
}

/** 会动的东西：只能在这里声明，外壳统一创建（朝向 / 步态的唯一入口）。 */
export interface MoverSpec {
  id: string;
  species: MoverSpecies;
  at: At;
  /** 创建时的朝向（站点 id 的方向看过去）；不写 = 朝南偏东。 */
  faceToward?: string;
  /** 创建时的朝向（世界方向向量，东 = [1, 0]、西 = [-1, 0]、南 = [0, 1]）；与 faceToward 二选一。 */
  faceVec?: readonly [number, number];
  /** 步态随机相位种子（让同种东西不同步）；不写 = 按声明顺序自动取。 */
  seed?: number;
  /** 主角脚下的光环：gold = 金色（亚伯兰），ember = 暖橙（罗得）；不写 = 没有。 */
  ring?: 'gold' | 'ember';
}

/** 牧群：跟着 leader（一个 MoverSpec 的 id）走，偏移单位 = 精灵像素，delay = 错峰起步秒数。 */
export interface HerdSpec {
  id: string;
  leader: string;
  /** 偏移换算：每个精灵像素对应多少世界单位；不写 = 按当前镜头自动换算（sprite / zoom）。模板可在运行中改。 */
  unit?: number;
  members: { species: MoverSpecies; ox: number; oy: number; delay: number; faceVec?: readonly [number, number] }[];
}

/** 静态布景用到的精灵（帐棚、旧坛、橡树、所多玛城区）。图由外壳精灵库按需取，章里不画精灵。 */
export type PropSprite =
  | 'nomad_tent_black' | 'shepherd_tent_side' | 'bedouin_tent' | 'stone_altar' | 'sacred_oak'
  | 'city_gatehouse' | 'mudbrick_market' | 'mudbrick_courtyard' | 'mudbrick_homestead'
  // SHELL-3a：城与废墟、仓、石与梯、器物、床与棺、车、坑与席、彩衣
  | 'walled_city' | 'burnt_ruin_house' | 'sodom_ruins' | 'royal_granary'
  | 'stone_lying' | 'stone_standing' | 'jacob_lie_stone' | 'ladder_long'
  | 'oil_jar_small' | 'tent_rolled' | 'dry_pit' | 'feast_mat'
  | 'bed_old_bless' | 'bed_old_cross' | 'bed_old_edge_staff' | 'bed_old_lying' | 'bed_old_sitting_up'
  | 'coffin_egypt' | 'cart_two_wheel' | 'chariot_two_wheel'
  | 'coat_hung' | 'coat_stain' | 'coat_straight'
  // 台账种类的画法（ledgerLayer.ts）也用这几张
  | 'stone_well' | 'stele_low' | 'rocks_natural' | 'noah_ark' | 'babel_tower' | 'hospitality';

/**
 * 布景：整章都在的静态精灵。位置 = 站点（+ 偏移）；ox / oy 是再加的屏幕偏移（精灵像素，随镜头档位缩放，拉远不糊成一团）；
 * spread 给了就把这个屏幕偏移换成世界偏移并限在 ±spread 以内（城区拉远时不铺到水面上）；
 * attach 给了就跟着某个会动的东西走（at 不用写），它站住时升起、走动时落下（罗得一家的帐棚）。
 */
export interface PropSpec {
  sprite: PropSprite;
  at?: At;
  h: number;
  flip?: boolean;
  ox?: number;
  oy?: number;
  spread?: { x: number; y: number };
  attach?: { mover: string };
}

/** 地名标签：站点（+ 偏移）+ 屏幕上下偏移；minZoom 给了就只在镜头缩放（除以放大系数）不小于它时才标。 */
export interface LabelSpec { text: string; at: At; oy?: number; minZoom?: number }

/** 已走完的路迹（静态画出）：沿站点连线。 */
export interface TrailSpec { kind: 'abram' | 'lot'; route: string[] }

/** 提示条用语（界面短语，不是经文）。 */
export interface HintSet { start: string; busy?: string; done?: string }

/**
 * 自动通关手势（测试用）：目标写法 `hotspot:<id>`（模板给出的热点）、`site:<站点 id>`、`mover:<id>`。
 * 剧本按幕逐条执行。drag：按在 from，依次经过 via（每个停 dwellSec 秒，默认 1.5），到 to 以后不抬手，直到本幕做完（或超时）才抬起。
 */
export type Gesture =
  | { kind: 'tap'; at: string }
  /** drop = 到终点就抬手（不等本幕做完）；repeat = 重复这一笔最多 n 次，本幕做完就停（走路要一笔一笔拖）；advanceSec = 每笔之后把游戏时间快进这么多秒（QA 钩子，长路程的幕用来省时间）。 */
  | { kind: 'drag'; from: string; to: string; via?: string[]; dwellSec?: number; drop?: boolean; repeat?: number; advanceSec?: number }
  | { kind: 'hold'; at: string; sec: number }
  | { kind: 'wait'; sec: number };

/** 自动检查要点：每幕声明，通用剧本据此判定通过。 */
export interface ActCheck {
  /** 这一幕玩下来最短要多少秒（游戏时间）；比它快说明被跳过了。 */
  minSec: number;
  /** 这些会动的东西本幕必须真的动过（朝向检查不能空过）。 */
  mustMove: string[];
}

export interface ActDef<C = unknown> {
  id: string;
  title: string;
  template: TemplateId;
  /** 模板自己的配置（类型由模板导出）。 */
  config: C;
  camera: CameraPlan;
  /** 本幕做完（可边做边出）、按次序出现的节号，整节原文。 */
  verses: number[];
  hint: HintSet;
  movers: MoverSpec[];
  herds?: HerdSpec[];
  autoplay: Gesture[];
  check: ActCheck;
  /** 界面上显示的幕号：章内几个模板幕合成界面上的同一幕时填同一个号（第 13 章的 3 / 4 / 5）；经文卡里同号的幕累计显示。 */
  uiAct?: number;
  /** 进入本幕时经文卡先收起，直到本幕出现第一节。 */
  cardFresh?: boolean;
  /** 本幕一开始就已画好的路迹（前面幕走过的路）。 */
  trails?: TrailSpec[];
}

/** 做完以后留在地图上的东西（台账）。 */
export type LedgerKind =
  | 'road' | 'altar' | 'well' | 'pillar' | 'grave'
  // SHELL-3a：帐棚、石堆、方舟、塔、粮仓、待客处（旧的五种与已存的 gen_ledger_v1 不变）
  | 'tent' | 'heap' | 'ark' | 'tower' | 'granary' | 'hospitality';
export interface LedgerOut {
  kind: LedgerKind;
  /** 哪个站点（+ 偏移）；road 用 to 指向终点站点。 */
  at: At;
  to?: string;
  /** 哪一幕做完留下。 */
  afterAct: string;
  /** 示意标记：位置不是经文明确记载的。 */
  tag?: '示意';
  /** 留痕的名字（可选，例如「伯特利」「别是巴井」），给以后地图上的名牌用；不写 = 没有名牌。 */
  name?: string;
}

export interface ChapterDef {
  /** 章号 1–50；0 = 开发假章。文件名必须是 gen<两位章号>.ts。 */
  id: number;
  book: 'gen';
  title: string;
  /** 本章经文范围（节号，含两端）；各幕 verses 必须落在其中。 */
  verseRange: [number, number];
  region: RegionId;
  sites: SiteRef[];
  acts: ActDef[];
  ledger: LedgerOut[];
  /**
   * 运行方式：'shell' = 由外壳加载本数据直接玩；
   * 'legacy' = 已上线的旧页面（第 13 章 ch13.html），B0-5b 迁移之前只在登记表里占位，供通用剧本委托。
   */
  runtime: 'shell' | 'legacy';
  /** 整章都在的布景与地名标签（可选）。 */
  props?: PropSpec[];
  labels?: LabelSpec[];
  /** 线上页面（runtime 为 shell 且有独立页面时）：通用剧本据此打开页面、找画布与按钮。不写 = 外壳开发页。 */
  page?: { url: string; canvas: string; button: string; actParam?: boolean };
  /**
   * 占位标记（章级文档字段，不影响画面）：这一章还在用替代图 / 替代物种的地方，一条一个 id + 说明
   * （例如「camel-as-sheep：骆驼暂用羊图」）；QA 钩子 `__game.placeholders()` 原样返回，合账时据此清点。
   */
  placeholders?: { id: string; note: string }[];
  /** 只在开发和测试里存在（不进线上入口、不进登记表的线上部分）。 */
  dev?: boolean;
  /** 开发假章没有真经文：页面显示的占位文字（节号 → 文字）。真章不写这个字段，经文取自 src/data/scripture。 */
  devVerses?: Record<number, string>;
  /** legacy 章的旧页面与旧钩子、各类检查对应的现有剧本 id。 */
  legacy?: { page: string; hook: string; flows: { full: string[]; chaos: string[]; facing: string[]; validate?: string[] } };
}
