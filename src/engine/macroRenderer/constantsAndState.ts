import { plateUvToGrid, TerrainPlateId } from '../../assets/terrainPlates';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { MacroWorld } from '../../game/macroWorld';
import { CameraState } from '../isometric';
import type { MacroRenderer } from '../macroRenderer';

interface SeaRegionLabel {
  text: string;
  sub?: string;
  gx: number;
  gy: number;
  kind: 'sea' | 'river' | 'desert';
}

export const nePos = (u: number, v: number) => plateUvToGrid('near_east', u, v);
export const edenPos = (u: number, v: number) => plateUvToGrid('eden', u, v);
// 雅博渡口南岸干地石柱与地标锚点（dJabbok = 0.0028，避免石柱插在深蓝河道水中央）
export const JABBOK_DRY_BANK = nePos(0.3358, 0.4986);
export const creatPos = (u: number, v: number) => plateUvToGrid('creation', u, v);

export const GEOGRAPHY_WATER_LABELS: SeaRegionLabel[] = [
  { text: '地 中 海（大 海）', sub: 'Mediterranean Sea', ...nePos(0.14, 0.45), kind: 'sea' },
  { text: '波 斯 湾', sub: 'Persian Gulf', ...nePos(0.92, 0.68), kind: 'sea' },
  { text: '红 海', sub: 'Red Sea', ...nePos(0.30, 0.85), kind: 'sea' },
  { text: '死 海（盐 海）', ...nePos(0.320, 0.556), kind: 'sea' },
  { text: '加利利海', ...nePos(0.323, 0.455), kind: 'river' },
  { text: '幼发拉底河（伯拉大河）', ...nePos(0.56, 0.35), kind: 'river' },
  { text: '底格里斯河（希底结河）', ...nePos(0.66, 0.33), kind: 'river' },
  { text: '约旦河', ...nePos(0.321, 0.482), kind: 'river' },
  { text: '雅博河', ...nePos(0.346, 0.499), kind: 'river' },
  { text: '尼罗河三角洲', ...nePos(0.128, 0.612), kind: 'river' },
  { text: '叙 利 亚 — 阿 拉 伯 大 沙 漠', sub: '新月沃地内弧无水瀚海（宽逾 800 公里）', ...nePos(0.52, 0.56), kind: 'desert' },
];

export const EDEN_FOUR_RIVERS: Array<{
  idx: number;
  name: string;
  sub: string;
  color: string;
  pts: Array<{ gx: number; gy: number }>;
  labelAt: { gx: number; gy: number };
}> = [
  {
    idx: 0,
    name: '① 比逊河',
    sub: '环绕哈腓拉 · 产天然好金、珍珠与红玛瑙',
    color: '#fbbf24',
    pts: [
      edenPos(0.51, 0.16),
      edenPos(0.53, 0.36),
      edenPos(0.53, 0.50),
      edenPos(0.35, 0.65),
      edenPos(0.16, 0.90),
    ],
    labelAt: edenPos(0.31, 0.77),
  },
  {
    idx: 1,
    name: '② 基训河',
    sub: '环绕古实全地（创 2:13）',
    color: '#34d399',
    pts: [
      edenPos(0.51, 0.16),
      edenPos(0.53, 0.36),
      edenPos(0.60, 0.56),
      edenPos(0.73, 0.72),
      edenPos(0.92, 0.88),
    ],
    labelAt: edenPos(0.76, 0.78),
  },
  {
    idx: 2,
    name: '③ 希底结河（底格里斯河）',
    sub: '流在亚述的东边（创 2:14）',
    color: '#38bdf8',
    pts: [
      edenPos(0.51, 0.16),
      edenPos(0.53, 0.36),
      edenPos(0.64, 0.51),
      edenPos(0.84, 0.33),
      edenPos(0.98, 0.18),
    ],
    labelAt: edenPos(0.82, 0.28),
  },
  {
    idx: 3,
    name: '④ 伯拉河（幼发拉底河）',
    sub: '第四道河（创 2:14）',
    color: '#60a5fa',
    pts: [
      edenPos(0.51, 0.16),
      edenPos(0.53, 0.36),
      edenPos(0.36, 0.38),
      edenPos(0.18, 0.28),
      edenPos(0.03, 0.17),
    ],
    labelAt: edenPos(0.22, 0.22),
  },
];

export interface TaskHitbox {
  taskId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  r: number;
}

export interface SteleHitbox {
  steleId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  r: number;
}

export const macroConstantsAndStateMethods = {
  resetPlacedLabels(
    this: MacroRenderer,
    cam: CameraState,
    isGuided: boolean,
    isCh33Showcase = false,
    isCh33EmbraceCompact = false
  ): void {
    this.placedLabelRects = [];
    const W = cam.viewportW;
    const H = cam.viewportH;
    const isMobile = W <= 820;
    if (isCh33Showcase) {
      this.placedLabelRects.push({ x: 0, y: 0, w: W, h: isMobile ? 58 : 62 });
      const islandW = Math.min(W - 20, 680);
      const bottomReserve = isMobile && isCh33EmbraceCompact ? 76 : isMobile ? 186 : 168;
      this.placedLabelRects.push({
        x: (W - islandW) * 0.5,
        y: H - bottomReserve,
        w: islandW,
        h: bottomReserve + 12,
      });
      if (!isMobile) {
        this.placedLabelRects.push({ x: W - 78, y: H * 0.5 - 165, w: 78, h: 330 });
      }
      return;
    }
    // 预留顶栏、左侧经文卷轴、顶部叙事卡片、底部控制台与虚拟摇杆安全禁区，杜绝任何地图铭牌半截卡在 UI 背后！
    this.placedLabelRects.push({ x: 0, y: 0, w: W, h: isMobile ? 96 : 92 });
    this.placedLabelRects.push({ x: 0, y: H - (isMobile ? 136 : 194), w: W, h: 210 });
    if (!isMobile) {
      this.placedLabelRects.push({ x: 0, y: 0, w: 368, h: H });
      this.placedLabelRects.push({ x: 392, y: H - 306, w: 108, h: 112 }); // 推杆走位圆盘
      this.placedLabelRects.push({ x: W - 96, y: H * 0.5 - 205, w: 96, h: 400 }); // 右侧无极缩放导航条
      if (isGuided) {
        this.placedLabelRects.push({ x: 382, y: 88, w: W - 396, h: 118 }); // 顶部圣言刻录黑金卡片
      }
    } else {
      this.placedLabelRects.push({ x: 8, y: H - 252, w: 98, h: 106 });
    }
  },

  /** 屏幕空间标签防碰撞仲裁器：高优先级标签先占位，低优先级标签若发生重叠则自动隐藏，彻底杜绝文字叠罗汉！ */
  tryReserveLabelRect(
    this: MacroRenderer,
    x: number,
    y: number,
    w: number,
    h: number,
    pad = 7,
    force = false
  ): boolean {
    const rx = x - pad;
    const ry = y - pad;
    const rw = w + pad * 2;
    const rh = h + pad * 2;
    if (!force) {
      for (const r of this.placedLabelRects) {
        if (rx < r.x + r.w && rx + rw > r.x && ry < r.y + r.h && ry + rh > r.y) {
          return false;
        }
      }
    }
    this.placedLabelRects.push({ x: rx, y: ry, w: rw, h: rh });
    return true;
  },

  /** 检测屏幕点击是否命中当前幕某个沙盘任务目标圈或悬浮胶囊 */
  hitTestGuidedTask(this: MacroRenderer, sx: number, sy: number): string | null {
    for (let i = this.taskHitboxes.length - 1; i >= 0; i--) {
      const b = this.taskHitboxes[i];
      if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
        return b.taskId;
      }
      if (Math.hypot(sx - b.cx, sy - b.cy) <= b.r) {
        return b.taskId;
      }
    }
    return null;
  },

  /** 检测屏幕点击是否命中路旁可选「支线圣卷碑」 */
  hitTestStele(this: MacroRenderer, sx: number, sy: number): string | null {
    const b = this.steleHitbox;
    if (!b) return null;
    if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
      return b.steleId;
    }
    if (Math.hypot(sx - b.cx, sy - b.cy) <= b.r) {
      return b.steleId;
    }
    return null;
  },

  hitTestNextBeatBanner(this: MacroRenderer, sx: number, sy: number): boolean {
    const b = this.nextBeatBannerHitbox;
    if (!b) return false;
    return sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h;
  },

  /**
   * 严格按圣经历史时间线解析每座地标在当前章节/节次的真实面貌：
   * - 尚未出现的建筑绝不提前穿越（如创 3 章绝无巴别塔、创 5 章前无方舟、创 10 章前无诸国坚城）
   * - 已经被毁或止工荒废的建筑，在后续章节真实展示断壁残垣旧址（如创 12+ 巴别残塔废墟、创 19:24+ 所多玛焦土盐柱废墟、创 10+ 亚拉腊雪山方舟古木遗迹）！
   */
  resolveSiteHistoricalState(
    this: MacroRenderer,
    site: (typeof MIDDLE_EAST_SITES)[string],
    world: MacroWorld
  ): { visible: boolean; visual: string; label: string; isRuin: boolean } {
    const ch = world.currentChapter;
    const v = world.currentVerse;
    const builtKind = world.builtSites[site.id];

    if (site.id === 'desert_heart') {
      return { visible: false, visual: 'oasis_marker', label: site.name, isRuin: false };
    }

    // 1. 巴别 · 示拿平原：创 1–3 无；创 4–9 早期原野帐棚聚落；创 10–11:7 在建巴别高塔；创 11:8–50 止工荒废的坍塌巴别塔旧址！
    if (site.id === 'babel') {
      if (ch <= 3) {
        return { visible: false, visual: 'oasis_marker', label: site.name, isRuin: false };
      }
      if (ch < 10) {
        return { visible: true, visual: 'camp_tent', label: '示拿原野聚落', isRuin: false };
      }
      if (ch === 10 || (ch === 11 && v < 8 && builtKind !== 'babel_tower')) {
        return { visible: true, visual: 'babel_tower', label: '示拿 · 在建巴别塔', isRuin: false };
      }
      return {
        visible: true,
        visual: 'babel_ruins',
        label: '巴别塔旧址（止工废墟）',
        isRuin: true,
      };
    }

    // 2. 所多玛 · 盐海平原：创 1–9 未建城；创 10–19:23 平原城邑；创 19:24–28 天火硫磺倾覆；创 20–50 永久呈现焦黑废墟与盐柱旧址！
    if (site.id === 'sodom') {
      if (ch < 10) {
        return { visible: false, visual: 'oasis_marker', label: site.name, isRuin: false };
      }
      if (ch === 19 && (v >= 24 || world.weather === 'sodom_fire')) {
        return {
          visible: true,
          visual: 'sodom_ruins',
          label: '所多玛倾覆旧址',
          isRuin: true,
        };
      }
      if (ch >= 20) {
        return {
          visible: true,
          visual: 'sodom_ruins',
          label: '所多玛被毁旧址',
          isRuin: true,
        };
      }
      return { visible: true, visual: 'sodom_city', label: '所多玛城', isRuin: false };
    }

    // 3. 方舟按经节区分受命建造、洪水漂浮、停泊和虹约。
    if (site.id === 'ararat') {
      if (ch < 6) {
        return { visible: false, visual: 'oasis_marker', label: site.name, isRuin: false };
      }
      if (ch === 6 && v < 14) {
        return { visible: true, visual: 'oasis_marker', label: '洪水叙事示意点', isRuin: false };
      }
      if (ch === 6 && v < 22) {
        return { visible: true, visual: 'ark_construction', label: '方舟的建造吩咐 · 地点未载', isRuin: false };
      }
      if (ch < 9 || (ch === 9 && v < 13)) {
        const label = ch < 8 || (ch === 8 && v < 4)
          ? '挪亚方舟 · 位置示意'
          : '亚拉腊山地 · 方舟停泊';
        return { visible: true, visual: 'ark_before_covenant', label, isRuin: false };
      }
      if (ch === 9) {
        return { visible: true, visual: 'ararat_ark', label: '亚拉腊山地 · 方舟与虹约', isRuin: false };
      }
      return {
        visible: true,
        visual: 'ark_relic',
        label: '亚拉腊山地 · 方舟叙事记号',
        isRuin: true,
      };
    }

    // 4. 伊甸四河圣境：创 3:24 始祖被逐出后，第 10 章以后不再作为可进入花果园渲染
    if (site.id === 'eden' && ch >= 10) {
      return { visible: false, visual: 'eden_tree', label: site.name, isRuin: false };
    }

    // 5. 歌珊地：第 41 章约瑟治理埃及积蓄五谷后立起王室粮仓，此前为尼罗河东牧场帐棚
    if (site.id === 'goshen') {
      return {
        visible: true,
        visual: ch >= 41 ? 'granary' : 'camp_tent',
        label: ch >= 41 ? '歌珊地 · 约瑟储粮仓' : '歌珊牧场',
        isRuin: false,
      };
    }

    // 6. 常驻古城、金字塔、大塔庙与圣橡树：按圣经聚落与筑城时间线严格约束！
    // - 创 1–3 章尚未建任何城邑、塔庙或金字塔，除伊甸外一律隐藏；
    // - 创 4–9 章洪水前仅限旷野圣橡树/水源自然地标，绝不提前冒出创 10 章以后才兴起的乌尔大塔庙、尼尼微、所多玛或孟菲斯金字塔！
    if (
      site.baseVisual === 'walled_city' ||
      site.baseVisual === 'pyramid' ||
      site.baseVisual === 'ziggurat'
    ) {
      if (ch < 10) {
        return { visible: false, visual: site.baseVisual, label: site.name, isRuin: false };
      }
      return { visible: true, visual: site.baseVisual, label: site.name, isRuin: false };
    }
    if (site.baseVisual === 'sacred_oak' || site.baseVisual === 'burning_bush') {
      if (ch <= 3) {
        return { visible: false, visual: site.baseVisual, label: site.name, isRuin: false };
      }
      return { visible: true, visual: site.baseVisual, label: site.name, isRuin: false };
    }

    // 7. 旷野立石/掘井/搭棚纪念点（仅在其圣经事件发生后呈现对应单一历史标志，前后绝不乱跳！）
    if (builtKind) {
      return { visible: true, visual: builtKind, label: site.name, isRuin: false };
    }
    return { visible: true, visual: site.baseVisual, label: site.name, isRuin: false };
  },

  getActivePlateId(this: MacroRenderer, world: MacroWorld): TerrainPlateId {
    const stage = world.creationStage;
    if (stage === 'sinai_prologue') return 'sinai';
    if (
      stage === 'void_waters' ||
      stage === 'day1_light' ||
      stage === 'day2_sky' ||
      (stage === 'day3_land_flora' && !world.isDryLandCreated())
    ) {
      return 'abyss';
    }
    if (world.currentChapter === 1) return 'creation';
    if (world.currentChapter === 2) return 'eden';
    return 'near_east';
  },

};
