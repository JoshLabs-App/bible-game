/**
 * 章节导航数据与路由表（NAV-1 B1）：1–50 章的短标题、经文范围，以及「换章 / 全景」的网址规则。
 * 纯数据 + 纯函数，不引任何运行时依赖（可放进任何页面的首屏，约 1.5 KB 压缩）。
 *
 * 标题与范围逐条抄自 docs/chapters/INDEX.md 第一部分总表，写法不改；
 * `scripts/audit-chapter-nav.mjs`（并入 npm run audit / check）逐条比对，INDEX 改了这里没改就变红。
 * 说明见 docs/ui/NAV_OPTIONS.md「B1 已完成」。
 */

export interface ChapterNavEntry {
  /** 章号 1–50 */
  n: number;
  /** 设计稿短标题（抽屉里用；页内大标题不动） */
  title: string;
  /** 经文范围，原样照 INDEX（个别章带「另…」「名册取…」说明） */
  range: string;
}

export const CHAPTER_NAV: readonly ChapterNavEntry[] = [
  { n: 1, title: '六日创造', range: '1:1–2:3' },
  { n: 2, title: '安息日与伊甸园', range: '2:4–25' },
  { n: 3, title: '违命、问责、离园', range: '3:1–24' },
  { n: 4, title: '两份供物，一块荒了的田', range: '4:1–26' },
  { n: 5, title: '亚当的后代，十个名字', range: '5:1–32' },
  { n: 6, title: '方舟的图样', range: '6:1–22' },
  { n: 7, title: '进入方舟，门由耶和华关上', range: '7:1–24' },
  { n: 8, title: '水退，乌鸦与鸽子，出方舟，筑坛', range: '8:1–22' },
  { n: 9, title: '神与挪亚立约、虹的记号；葡萄园之后', range: '9:1–29' },
  { n: 10, title: '三支后代，各国分开', range: '10:1–32' },
  { n: 11, title: '巴别塔；闪到亚伯兰；他拉家出吾珥', range: '11:1–32' },
  { n: 12, title: '离开', range: '12:1–20' },
  { n: 13, title: '回伯特利，与罗得分开', range: '13:1–18' },
  { n: 14, title: '追到但，夜里分队；饼和酒；一根线、一根鞋带都不拿', range: '14:1–24' },
  { n: 15, title: '数不过来的星，劈开摆列的祭牲，冒烟的炉与火把', range: '15:1–21' },
  { n: 16, title: '书珥路上的水泉，「看顾人的神」', range: '16:1–16' },
  { n: 17, title: '改名与立约', range: '17:1–27' },
  { n: 18, title: '幔利橡树下的三个人；亚伯拉罕六次开口', range: '18:1–33' },
  { n: 19, title: '所多玛之夜与天亮', range: '19:1–29，另 19:30–38 只留阅读' },
  { n: 20, title: '基拉耳：亚比米勒与撒拉', range: '20:1–18' },
  { n: 21, title: '以撒出生；夏甲在旷野被听见；七只母羊羔与别是巴的井', range: '21:1–34' },
  { n: 22, title: '耶和华以勒', range: '22:1–19' },
  { n: 23, title: '买妥的坟地', range: '23:1–20' },
  { n: 24, title: '井边的十匹骆驼', range: '24:1–67' },
  { n: 25, title: '两个儿子葬父，红汤与长子的名分', range: '25:1–34' },
  { n: 26, title: '以撒在基拉耳：重挖父亲的井', range: '26:1–35' },
  { n: 27, title: '祝福之争', range: '27:1–46' },
  { n: 28, title: '伯特利的梯子与石柱', range: '28:1–22' },
  { n: 29, title: '哈兰井边与七年服事', range: '29:1–35' },
  { n: 30, title: '分开的羊群', range: '30:25–43；名册取 30:6–24 的起名八处' },
  { n: 31, title: '离开哈兰，立石堆为证', range: '31:1–55' },
  { n: 32, title: '玛哈念、礼物先行、雅博渡口摔跤', range: '32:1–32' },
  { n: 33, title: '和解、疏割、示剑筑坛', range: '33:1–20' },
  { n: 34, title: '示剑，底拿的事', range: '34:1–31' },
  { n: 35, title: '上伯特利，拉结之死，以撒之死', range: '35:1–29' },
  { n: 36, title: '以扫的后代与以东', range: '36:1–43' },
  { n: 37, title: '彩衣与两个梦；被兄长卖到埃及', range: '37:1–36' },
  { n: 38, title: '犹大与他玛，「请你认一认」', range: '38:1–30' },
  { n: 39, title: '耶和华与约瑟同在', range: '39:1–23' },
  { n: 40, title: '狱中解梦', range: '40:1–23' },
  { n: 41, title: '七个丰年，七个荒年', range: '41:1–57' },
  { n: 42, title: '认得，他们却不认得', range: '42:1–38' },
  { n: 43, title: '再下埃及，三席筵席', range: '43:1–34' },
  { n: 44, title: '银杯', range: '44:1–34' },
  { n: 45, title: '「我是约瑟」', range: '45:1–28' },
  { n: 46, title: '不要害怕，下埃及去', range: '46:1–34' },
  { n: 47, title: '寄居的年日，不要葬在埃及', range: '47:1–31' },
  { n: 48, title: '「我知道，我儿，我知道」', range: '48:1–22' },
  { n: 49, title: '雅各临终，叫十二个儿子', range: '49:1–33' },
  { n: 50, title: '停在埃及', range: '50:1–26' },
];

export const CHAPTER_NAV_COUNT = 50;

/** 完整站地址（独立站构建里非本站章节一律跳这里）。 */
export const FULL_SITE_ORIGIN = 'https://game.askbible.me';

export interface NavSite {
  /**
   * 当前是哪个站：full = 完整站（相对地址）；ch33only = 只有第 33 章文件的独立站
   * （33 章留在本站，其余与全景都用完整站绝对地址）。
   */
  site: 'full' | 'ch33only';
  /** 章数据里的运行方式（外壳章将来填 'shell'）；没有外壳章时不用传 */
  runtimeOf?: (n: number) => 'shell' | 'legacy' | undefined;
}

/** 有专属页面的章：一行一章，将来要改指向只改这里。 */
export const CHAPTER_ROUTE_OVERRIDES: Readonly<Record<number, string>> = {
  13: '/ch13',
  33: '/ch33',
};

/** 外壳章页面（外壳线 B0-6 定名后只改这一行）。 */
export const SHELL_CHAPTER_PATH = '/chapter.html?ch=';

export function chapterNavEntry(n: number): ChapterNavEntry | undefined {
  return Number.isInteger(n) && n >= 1 && n <= CHAPTER_NAV_COUNT ? CHAPTER_NAV[n - 1] : undefined;
}

/** 上一章 / 下一章；1 没有上一章，50 没有下一章。 */
export function prevChapter(n: number): number | null {
  return n > 1 && n <= CHAPTER_NAV_COUNT ? n - 1 : null;
}
export function nextChapter(n: number): number | null {
  return n >= 1 && n < CHAPTER_NAV_COUNT ? n + 1 : null;
}

/** 范围的主体（去掉「，另…」「；名册取…」说明），给小空间用。 */
export function rangeShort(range: string): string {
  return range.split(/[，；]/)[0];
}

function clampChapter(n: number): number {
  if (!Number.isInteger(n)) throw new RangeError('chapter must be an integer: ' + n);
  return Math.min(CHAPTER_NAV_COUNT, Math.max(1, n));
}

function absolute(path: string, ctx: NavSite, localOk: boolean): string {
  return ctx.site === 'ch33only' && !localOk ? FULL_SITE_ORIGIN + path : path;
}

/** 换章地址。 */
export function chapterHref(n: number, ctx: NavSite = { site: 'full' }): string {
  const c = clampChapter(n);
  const override = CHAPTER_ROUTE_OVERRIDES[c];
  if (override) return absolute(override, ctx, c === 33);
  if (ctx.runtimeOf?.(c) === 'shell') return absolute(SHELL_CHAPTER_PATH + c, ctx, false);
  return absolute('/?ch=' + c, ctx, false);
}

/** 全景地址（主沙盘地图视图）；独立站里没有主沙盘，一律用完整站。 */
export function chapterPanoramaHref(n: number, ctx: NavSite = { site: 'full' }): string {
  return absolute('/?ch=' + clampChapter(n) + '&view=map', ctx, false);
}

/** 网址里的 view 参数：只认 map，其他值（含空）一律当没有。 */
export function parseViewParam(search: string): 'map' | null {
  return new URLSearchParams(search).get('view') === 'map' ? 'map' : null;
}
