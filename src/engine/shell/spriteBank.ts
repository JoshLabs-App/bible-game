/**
 * 外壳的精灵库（按需懒加载）：由第 13 章样板的精灵加载器泛化而来（B0-5b），管会动的东西的图集与章数据 props 用到的单帧图。
 * - 首屏要画的图（人物、羊、帐棚、旧坛、牛的吃草图）在构建时就取；后几幕才用的图（城区、橡树、牛的走动图、方向图）空闲后才取（体积门禁）；
 * - ?qa=1 时每次 drawImage 前记一笔「真正画出去」的东西（取自画布当前变换与源矩形，不取引擎上报的数据），drawn() 给朝向检查用。
 * 罗得与亚伯兰同一张人物图，罗得那张加载后染一层暖色（species='lot'）。
 */

import type { MoverSpecies, PropSprite } from '../../data/chapters/types';

export type StaticKey =
  | 'cattle_walk1' | 'cattle_walk2' | 'cattle_graze1' | 'cattle_graze2'
  | 'nomad_tent_black' | 'shepherd_tent_side' | 'bedouin_tent'
  | 'stone_altar' | 'sacred_oak'
  | 'city_gatehouse' | 'mudbrick_market' | 'mudbrick_courtyard' | 'mudbrick_homestead'
  | PropSprite;

/** 图集键：每个有图集的物种用自己的名字（lot 与 patriarch 同图），再加牛 / 驼 / 驴的方向图 'heading'。牛没有图集（单帧图）。 */
export type SheetKey = Exclude<MoverSpecies, 'cattle'> | 'heading';

/** 新增布景图（SHELL-3a）：文件名 = 键名，首次画到时才取（不进首屏）。 */
const PROP_FILES: readonly PropSprite[] = [
  'nomad_tent_black', 'shepherd_tent_side', 'bedouin_tent', 'stone_altar', 'sacred_oak',
  'city_gatehouse', 'mudbrick_market', 'mudbrick_courtyard', 'mudbrick_homestead',
  'walled_city', 'burnt_ruin_house', 'sodom_ruins', 'royal_granary',
  'stone_lying', 'stone_standing', 'jacob_lie_stone', 'ladder_long',
  'oil_jar_small', 'tent_rolled', 'dry_pit', 'feast_mat',
  'bed_old_bless', 'bed_old_cross', 'bed_old_edge_staff', 'bed_old_lying', 'bed_old_sitting_up',
  'coffin_egypt', 'cart_two_wheel', 'chariot_two_wheel',
  'coat_hung', 'coat_stain', 'coat_straight',
  'stone_well', 'stele_low', 'rocks_natural', 'noah_ark', 'babel_tower', 'hospitality',
];
export const PROP_SPRITE_PATHS: Record<PropSprite, string> = Object.fromEntries(PROP_FILES.map((k) => [k, `/sprites/${k}.webp`])) as Record<PropSprite, string>;

const STATIC_PATHS: Record<StaticKey, string> = {
  ...PROP_SPRITE_PATHS,
  cattle_walk1: '/sprites/cattle_walk1.webp',
  cattle_walk2: '/sprites/cattle_walk2.webp',
  cattle_graze1: '/sprites/cattle_graze1.webp',
  cattle_graze2: '/sprites/cattle_graze2.webp',
  nomad_tent_black: '/sprites/nomad_tent_black.webp',
  shepherd_tent_side: '/sprites/shepherd_tent_side.webp',
  bedouin_tent: '/sprites/bedouin_tent.webp',
  stone_altar: '/sprites/stone_altar.webp',
  sacred_oak: '/sprites/sacred_oak.webp',
  city_gatehouse: '/sprites/city_gatehouse.webp',
  mudbrick_market: '/sprites/mudbrick_market.webp',
  mudbrick_courtyard: '/sprites/mudbrick_courtyard.webp',
  mudbrick_homestead: '/sprites/mudbrick_homestead.webp',
};

const H = (file: string) => ({ path: `/sprites/${file}.webp`, cols: 6, rows: 5 });
/** 羊式 4×4 图集（行 0 待机斜前、行 1 行走斜前、行 2 行走背影、行 3 待机背影 / 吃草；每格 256）。 */
const A = (file: string) => ({ path: `/sprites/${file}.webp`, cols: 4, rows: 4 });

/**
 * 物种 → 图集登记表（audit-species.mjs 读它：文件在不在、尺寸能不能整除 cols×rows、MOVER_SPECS 有没有对应项）。
 * 人物 6×5（第 0 行站立、第 1 行向下斜走、第 2 行侧走、第 3 / 4 行背面走 / 站，全部朝右，向左镜像）；牲畜 4×4。
 * 带 _v2 的是替换旧版的新版图集，物种名不带版本号。
 */
export const SHEET_SPECS: Record<SheetKey, { path: string; cols: number; rows: number }> = {
  citizen_woman: H('citizen_woman_sheet'), citizen_mid: H('citizen_mid_sheet'), citizen_old: H('citizen_old_sheet'),
  citizen_youth: H('citizen_youth_sheet'), child: H('child_sheet'), villager: H('villager_sheet'),
  egypt_servant: H('egypt_servant_sheet_v2'), elder_servant: H('elder_servant_sheet'),
  egypt_man: H('egypt_man_sheet'), egypt_woman: H('egypt_woman_sheet_v2'), egypt_child: H('egypt_child_sheet'),
  isaac_adult: H('isaac_adult_sheet'), isaac_boy: H('isaac_boy_sheet'), jacob_adult: H('jacob_adult_sheet'),
  esau: H('esau_sheet'), benjamin: H('benjamin_sheet'), ephraim: H('ephraim_sheet'), hagar: H('hagar_sheet'),
  ahuzzath: H('ahuzzath_sheet'), adam: H('adam_sheet'), eve: H('eve_sheet'),
  lamb: A('lamb_sheet'), deer: A('deer_sheet'),
  donkey: A('donkey_sheet'), donkey_loaded: A('donkey_loaded_sheet'),
  camel: A('camel_sheet'), camel_loaded: A('camel_loaded_sheet'),
  patriarch: { path: '/sprites/patriarch_sheet.webp', cols: 6, rows: 5 },
  lot: { path: '/sprites/patriarch_sheet.webp', cols: 6, rows: 5 }, // 同图，加载后染一层暖色区别于亚伯兰
  clansman: { path: '/sprites/clansman_sheet.webp', cols: 6, rows: 5 },
  sheep: { path: '/sprites/sheep_sheet.webp', cols: 4, rows: 4 },
  /** 牛 / 驼 / 驴的方向图（斜后迈步 ×2、正后、正前）；只在牛朝后或直上直下走时才加载。 */
  heading: { path: '/sprites/livestock_heading.webp', cols: 4, rows: 3 },
};

const GROUP_A: { statics: StaticKey[]; sheets: SheetKey[] } = {
  statics: ['cattle_graze1', 'nomad_tent_black', 'shepherd_tent_side', 'bedouin_tent', 'stone_altar'],
  sheets: ['patriarch', 'lot', 'clansman', 'sheep'],
};
/** 不在首屏的图：所多玛城区（幕 4 才看得到）、希伯仑橡树（幕 5 才走到）。页面空闲后才取，取之前不画也不触发加载。 */
const LATE_STATICS: ReadonlySet<StaticKey> = new Set<StaticKey>(['city_gatehouse', 'mudbrick_market', 'mudbrick_courtyard', 'mudbrick_homestead', 'sacred_oak']);
/** 页面加载完以后过多久开始悄悄取后面几幕的图（首屏的图先到、先画；这里不是玩家要等的时间，真要用时有别的触发）。 */
const LATE_IDLE_MS = 2500;
/** 新取到的单张图淡入多久（毫秒），免得突然冒出来。 */
const FADE_MS = 280;

/** QA 绘制记录：?qa=1 时每个会动的东西「真正画出去」的那一次 drawImage（取自画布当前变换，不取引擎上报的数据）。 */
export interface DrawRec {
  id: string;
  /** 图集键（patriarch / lot / clansman / sheep / heading）或单帧图键（cattle_walk1 …）。 */
  src: string;
  /** 会动的东西的选行规则种类（human / sheep / cattle，取自 Mover.kind）：新物种的图名五花八门，朝向检查按它分类，不按图名猜。 */
  kind: string;
  /** 实际取的图集行 / 列（取自 drawImage 的源矩形）；单帧图为 -1。 */
  row: number;
  col: number;
  /** 画布变换的行列式 < 0 = 实际画成了镜像。 */
  mirrored: boolean;
  /** 脚底中心在屏幕上的位置（CSS 像素）与画出的高度。 */
  x: number;
  y: number;
  h: number;
  /** 绕脚底的旋转（弧度，已去掉镜像）。 */
  rot: number;
}
export interface DrawnFrame {
  time: number;
  seq: number;
  cam: { x: number; y: number; zoom: number; ax: number; ay: number; vw: number; vh: number };
  recs: DrawRec[];
  /** 这一帧画完时还没加载完的图（图集 / 单帧）数；> 0 时画不出的精灵不算缺陷。 */
  pending: number;
}

export class ShellSpriteBank {
  /** 只在 ?qa=1 由页面打开；正式模式为 false，下面的记录一行都不走。 */
  public qa = false;
  /** 当前正在画的是谁（renderer 画 Mover 前后设置；空串 = 不是会动的东西，不记录）。 */
  public tag = '';
  /** 同上，画的这个东西的种类（moverDraw 设置）。 */
  public tagKind = '';
  public dpr = 1;
  private cur: DrawRec[] = [];
  private curHead: Omit<DrawnFrame, 'recs' | 'pending'> | null = null;
  private lastFrame: DrawnFrame | null = null;
  private seq = 0;

  public frameStart(time: number, cam: DrawnFrame['cam']): void { this.cur = []; this.curHead = { time, seq: ++this.seq, cam }; }
  public frameEnd(): void {
    if (!this.curHead) return;
    const pending = this.pendingCount();
    this.lastFrame = { ...this.curHead, recs: this.cur, pending };
  }
  public drawn(): DrawnFrame | null { return this.lastFrame; }

  private note(ctx: CanvasRenderingContext2D, src: string, row: number, col: number, dx: number, dy: number, dw: number, dh: number): void {
    const m = ctx.getTransform();
    const cx = dx + dw / 2, by = dy + dh;
    const det = m.a * m.d - m.b * m.c;
    this.cur.push({
      id: this.tag, src, kind: this.tagKind, row, col, mirrored: det < 0,
      x: (m.a * cx + m.c * by + m.e) / this.dpr, y: (m.b * cx + m.d * by + m.f) / this.dpr,
      h: (Math.hypot(m.c, m.d) * dh) / this.dpr, rot: Math.atan2(m.b, det < 0 ? -m.a : m.a),
    });
  }

  private statics = new Map<StaticKey, HTMLImageElement>();
  private sheets = new Map<SheetKey, HTMLImageElement>();
  private lotSheet: HTMLCanvasElement | null = null;
  private tintColor = 'rgba(190, 110, 70, 0.34)';
  private lateOn = false;
  private loadedAt = new Map<StaticKey, number>();
  /** 幕 4 起才为 true：之前牛待机只用吃草第一帧（首屏少取一张图，体积门禁）。 */
  public motionOn = false;

  private loadStatic(key: StaticKey): HTMLImageElement {
    let img = this.statics.get(key);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.onload = () => this.loadedAt.set(key, performance.now());
      img.src = STATIC_PATHS[key];
      this.statics.set(key, img);
    }
    return img;
  }

  private loadSheet(key: SheetKey): HTMLImageElement {
    let img = this.sheets.get(key);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      if (key === 'lot') {
        img.onload = () => this.buildLotSheet(img!);
      }
      img.src = SHEET_SPECS[key].path;
      this.sheets.set(key, img);
    }
    return img;
  }

  private buildLotSheet(src: HTMLImageElement): void {
    const c = document.createElement('canvas');
    c.width = src.naturalWidth;
    c.height = src.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return;
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = this.tintColor;
    g.fillRect(0, 0, c.width, c.height);
    this.lotSheet = c;
  }

  /** 物种登记：它用到的图集取回来（人物、羊的图在 ensureLoaded 里已取；牛的走动图 / 方向图走 warmLate，不在首屏取）。 */
  public ensureFor(species: string): void {
    // 原有四种在 ensureLoaded 里已取；SHELL-3a 新物种的图集只在章里真有这个物种时才取（不进首屏）
    if (species !== 'cattle' && species in SHEET_SPECS) this.loadSheet(species as SheetKey);
  }

  /** 进入样板时加载首屏的人物、牲畜、帐棚；后面几幕才用的图见 warmLate()。 */
  public ensureLoaded(_withCity = false): void {
    GROUP_A.statics.forEach((k) => this.loadStatic(k));
    GROUP_A.sheets.forEach((k) => this.loadSheet(k));
  }

  /**
   * 取后面几幕要用的图：所多玛城区、橡树，以及牛的行走图、方向图（幕 4 起牛要走动）。
   * 触发（先到先得）：页面加载完过 LATE_IDLE_MS；玩家第一次按下画面；进入幕 4。幕 3 里几乎不可能在这之前交出，
   * 万一网络很慢还没取回，画法上有垫底（牛先用吃草图顶上，不会消失；城区取回后淡入）。
   */
  public warmLate(): void {
    if (this.lateOn) return;
    this.lateOn = true;
    LATE_STATICS.forEach((k) => this.loadStatic(k));
    this.prefetchMotion();
  }

  /** 页面一加载完就排上「空闲后取后面的图」。 */
  public scheduleLate(): void {
    const go = () => window.setTimeout(() => this.warmLate(), LATE_IDLE_MS);
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
  }

  /** 幕 4 起牛要走动：把行走第二帧、吃草第二帧和方向图取回来。 */
  public prefetchMotion(): void {
    this.loadStatic('cattle_walk1');
    this.motionOn = true;
    this.loadStatic('cattle_walk2');
    this.loadStatic('cattle_graze2');
    this.loadSheet('heading');
  }

  /** 这一帧还有没取回来的图吗（QA 与「幕 4 第一帧」断言用）。 */
  public pendingCount(): number {
    let n = 0;
    for (const img of this.statics.values()) if (!img.complete) n++;
    for (const img of this.sheets.values()) if (!img.complete) n++;
    return n;
  }

  public setTint(color: string): void {
    this.tintColor = color;
  }

  private shadow(ctx: CanvasRenderingContext2D, cx: number, y: number, rx: number, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(12, 16, 22, 1)';
    ctx.beginPath();
    ctx.ellipse(cx, y, rx, Math.max(2, rx * 0.28), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** 台账叠层用：这张单帧图（取到了才返回，没取到先开始取、返回 null）。 */
  public staticImage(key: StaticKey): HTMLImageElement | null {
    const img = this.loadStatic(key);
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  public drawStatic(ctx: CanvasRenderingContext2D, key: StaticKey, cx: number, bottomY: number, h: number, flip = false, shadow = true): boolean {
    if (LATE_STATICS.has(key) && !this.lateOn) return false;
    const img = this.loadStatic(key);
    if (!img.complete || img.naturalWidth === 0) return false;
    const w = h * (img.naturalWidth / img.naturalHeight);
    const at = this.loadedAt.get(key);
    const fade = at === undefined ? 1 : Math.min(1, (performance.now() - at) / FADE_MS);
    ctx.save();
    if (fade < 1) ctx.globalAlpha *= fade;
    if (shadow) this.shadow(ctx, cx, bottomY - h * 0.04, w * 0.34, 0.24);
    if (!flip) {
      if (this.qa && this.tag) this.note(ctx, key, -1, -1, cx - w / 2, bottomY - h, w, h);
      ctx.drawImage(img, cx - w / 2, bottomY - h, w, h);
    } else {
      ctx.translate(cx, bottomY);
      ctx.scale(-1, 1);
      if (this.qa && this.tag) this.note(ctx, key, -1, -1, -w / 2, -h, w, h);
      ctx.drawImage(img, -w / 2, -h, w, h);
    }
    ctx.restore();
    return true;
  }

  public drawSheet(ctx: CanvasRenderingContext2D, key: SheetKey, row: number, col: number, cx: number, bottomY: number, h: number, flip = false, shadow = true): boolean {
    const spec = SHEET_SPECS[key];
    const img = this.loadSheet(key);
    let src: CanvasImageSource | null = null;
    let sw = 0;
    let sh = 0;
    if (key === 'lot' && this.lotSheet) {
      src = this.lotSheet; sw = this.lotSheet.width; sh = this.lotSheet.height;
    } else if (key !== 'lot' && img.complete && img.naturalWidth > 0) {
      src = img; sw = img.naturalWidth; sh = img.naturalHeight;
    }
    if (!src) return false;
    const cw = sw / spec.cols;
    const ch = sh / spec.rows;
    const r = Math.max(0, Math.min(spec.rows - 1, row));
    const c = ((Math.floor(col) % spec.cols) + spec.cols) % spec.cols;
    const w = h * (cw / ch);
    if (shadow) this.shadow(ctx, cx, bottomY - h * 0.05, w * 0.3, 0.26);
    if (!flip) {
      if (this.qa && this.tag) this.note(ctx, key, r, c, cx - w / 2, bottomY - h, w, h);
      ctx.drawImage(src, c * cw, r * ch, cw, ch, cx - w / 2, bottomY - h, w, h);
    } else {
      ctx.save();
      ctx.translate(cx, bottomY);
      ctx.scale(-1, 1);
      if (this.qa && this.tag) this.note(ctx, key, r, c, -w / 2, -h, w, h);
      ctx.drawImage(src, c * cw, r * ch, cw, ch, -w / 2, -h, w, h);
      ctx.restore();
    }
    return true;
  }
}
