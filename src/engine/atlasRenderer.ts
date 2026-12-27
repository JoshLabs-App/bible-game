/**
 * 圣经真实地理沙盘 · 通用等轴测渲染器（2.5D，帝国时代 2 风格）
 *
 * 数据源：src/data/geography/cartridges/*.json（由「看到3D圣经世界」卡带转换而来）
 *
 * 设计要点：
 * - 完全数据驱动：地标/路线/演员/道具/畜群全部来自卡带，无章节硬编码。
 * - 视口自适应：不同章节坐标跨度（ch27 单点、ch33 跨 42 单位）自动算缩放与中心。
 * - 真实高程：高斯 RBF 插值成高度场，配地标锚定，山峰高差保真。
 * - 连续曲面：网格四角共享高度，地面严丝合缝、无台阶断层。
 * - 衣冠门禁：立牌直接使用卡带指定精灵（已按时代出图），不自行拼色块。
 * - 运动门禁：畜群与人物贴地站立，无垂直弹跳。
 *
 * 子模块：
 * - ./atlas/atlasTerrain.ts  高程场与地表配色数学
 * - ./atlas/atlasSprites.ts  立牌精灵加载、内容包围盒与绘制
 */

import {
  resolveAtlasSprite,
  type Cartridge,
} from '../data/geography/atlasChapters';
import {
  applyLight,
  elevationAt,
  isWaterAt,
  liftAt,
  slopeLight,
  terrainColor,
  type AtlasViewport,
} from './atlas/atlasTerrain';
import {
  billboardHeight,
  drawBillboard,
  kindFallbackSprite,
  loadSprite,
} from './atlas/atlasSprites';
import {
  paintEdenStages,
  paintLandmarks,
  paintScatter,
  type GeoPainter,
} from './atlas/atlasMarkers';
import {
  buildChapterGeo,
  refreshDemCoverage,
  sampleRealElevation,
  type ChapterGeo,
} from './atlas/chapterGeo';
import { loadDem } from './atlas/levantDem';

export interface RenderState {
  activeAct: number;
  selectedSiteId: string | null;
  hoverSiteId: string | null;
  showRoutes: boolean;
  showElevation: boolean;
  /** 0..1 沿主路线的推进进度，用于播放时同步路线 */
  routeProgress: number;
  time: number;
}

export interface Hotspot {
  id: string;
  kind: 'site';
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 等轴测投影参数：45° 菱形网格（与帝国时代 2 一致）。 */
const ISO_TILT = 0.52;

export class AtlasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cssW = 840;
  private cssH = 560;
  private dpr = 2;
  private hotspots: Hotspot[] = [];
  private cartridge: Cartridge | null = null;
  private viewport: AtlasViewport | null = null;
  /** 本章的「局部坐标 → 真实地理」变换与 DEM 覆盖状态 */
  private chapterGeo: ChapterGeo | null = null;
  /** DEM 高程是否已就绪 */
  private demReady = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
  }

  public setCartridge(cartridge: Cartridge): void {
    this.cartridge = cartridge;
    this.viewport = this.computeViewport(cartridge);
    this.chapterGeo = buildChapterGeo(cartridge);
    this.preloadSprites(cartridge);
    // 真实 DEM 异步加载：就绪后地形自动切换为真实高程
    if (!this.demReady) {
      void loadDem().then(() => {
        this.demReady = true;
        // DEM 就绪后重新评估本章覆盖情况，真实地形此时才真正启用
        if (this.cartridge && this.chapterGeo) {
          this.chapterGeo = refreshDemCoverage(this.cartridge, this.chapterGeo);
        }
      });
    }
  }

  public getHotspots(): Hotspot[] {
    return this.hotspots;
  }

  public hitTest(clientX: number, clientY: number): Hotspot | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return null;
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(320, Math.round(rect.width || 840));
    this.cssH = Math.max(240, Math.round(rect.height || 560));
    this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
  }

  /* ---------------------------------------------------------------- 视口 */

  private computeViewport(c: Cartridge): AtlasViewport {
    const pts: Array<[number, number]> = [];
    for (const l of c.landmarks) pts.push([l.wx, l.wz]);
    for (const p of c.routes.main) pts.push([p[0], p[1]]);
    for (const p of c.routes.secondary) pts.push([p[0], p[1]]);
    if (c.stage) {
      for (const a of c.stage.actors) pts.push([a.x, a.z]);
      for (const p of c.stage.props) pts.push([p.x, p.z]);
      for (const h of c.stage.herds) pts.push([h.cx, h.cz]);
    }
    if (pts.length === 0) pts.push([0, 0]);

    let minWx = Infinity, maxWx = -Infinity, minWz = Infinity, maxWz = -Infinity;
    for (const [x, z] of pts) {
      minWx = Math.min(minWx, x); maxWx = Math.max(maxWx, x);
      minWz = Math.min(minWz, z); maxWz = Math.max(maxWz, z);
    }
    // 单点章节（ch27）给一个最小视野，避免放大到失真
    const spanWx = Math.max(maxWx - minWx, 10);
    const spanZ = Math.max(maxWz - minWz, 10);
    const pad = Math.max(spanWx, spanZ) * 0.16;
    minWx -= pad; maxWx += pad; minWz -= pad; maxWz += pad;

    // 地块不宜太密：格子太小会让山体高差被摊平，且远景看不清地块
    const stepsW = Math.max(7, Math.round((maxWx - minWx) / 3.4));
    const stepsZ = Math.max(7, Math.round((maxWz - minWz) / 3.4));
    const step = 3.4;
    const totalW = (stepsW + stepsZ) * step;
    const totalH = (stepsW + stepsZ) * step * ISO_TILT;

    const availW = this.cssW - 100;
    const availH = this.cssH - 150;
    const halfW = Math.min(availW / (totalW / step), availH / (totalH / step) / ISO_TILT);
    const halfH = halfW * ISO_TILT;
    const toPx = halfW / step;
    // 为山体抬升预留垂直空间（否则峰顶会顶出画面）
    const maxLiftPx = halfH * 5;
    const usableH = Math.max(120, availH - maxLiftPx);

    const elevations = c.landmarks.map((l) => l.elevationMeters);
    const minElev = elevations.length ? Math.min(...elevations) : 0;
    const maxElev = elevations.length ? Math.max(...elevations) : 0;

    // 抬升系数：整个海拔跨度映射为约 5 个地块高度，山体够陡才看得出立体感
    const elevSpan = Math.max(120, maxElev - minElev);
    const liftK = (Math.min(halfH * 5, usableH * 0.42)) / elevSpan;

    return {
      minWx, maxWx, minWz, maxWz,
      centerWx: (minWx + maxWx) / 2,
      centerWz: (minWz + maxWz) / 2,
      toPx,
      step,
      halfW,
      halfH,
      minElev,
      maxElev,
      liftK,
    };
  }

  /* ------------------------------------------------------------ 投影 */

  private project(wx: number, wz: number): { x: number; y: number } {
    const vp = this.viewport;
    if (!vp) return { x: 0, y: 0 };
    const dx = wx - vp.centerWx;
    const dz = wz - vp.centerWz;
    const x = this.cssW / 2 + (dx - dz) * vp.toPx;
    // 画面中心下移，让山体向上生长时不出框
    const y = this.cssH / 2 + (dx + dz) * vp.toPx * ISO_TILT + vp.liftK * 90;
    return { x, y };
  }

  /** 供拆分出的绘制模块使用的上下文（避免与渲染器循环依赖）。 */
  private painter(): GeoPainter {
    return {
      ctx: this.ctx,
      project: (wx, wz) => this.project(wx, wz),
      lift: (wx, wz) => this.lift(wx, wz),
      elev: (wx, wz) => this.elev(wx, wz),
      cssW: this.cssW,
      cssH: this.cssH,
    };
  }

  private lift(wx: number, wz: number): number {
    const c = this.cartridge;
    const vp = this.viewport;
    if (!c || !vp) return 0;
    return liftAt(c, vp, wx, wz);
  }

  private elev(wx: number, wz: number): number {
    const c = this.cartridge;
    const vp = this.viewport;
    if (!c || !vp) return 0;
    // 真实 DEM 就绪且本章落在 DEM 覆盖内 → 用真实高程；否则回退标注值插值
    const geo = this.chapterGeo;
    const useReal = this.demReady && geo !== null && geo.hasRealGeo && geo.demCovered;
    if (useReal && geo) {
      const fallback = elevationAt(c, vp, wx, wz);
      return sampleRealElevation(geo, wx, wz, fallback);
    }
    return elevationAt(c, vp, wx, wz);
  }

  /**
   * 水域判定。
   *
   * 2.5D 沙盘的横向空间是**卡带的示意性布局**（为排版好看而拉伸），
   * 整体套用真实水域掩膜会让大片陆地落进真实湖面（如加利利章满屏皆水）。
   * 因此这里用「DEM 真实水深 + 显式水体地标」的高度判定：
   * 既吃到了真实湖底高程，又不会越出该章水域范围。
   */
  private water(wx: number, wz: number): boolean {
    const c = this.cartridge;
    const vp = this.viewport;
    if (!c || !vp) return false;
    return isWaterAt(c, vp, wx, wz);
  }

  private color(elev: number, showElevation: boolean): string {
    const vp = this.viewport;
    if (!vp) return '#8a8a6a';
    return terrainColor(vp, elev, showElevation);
  }

  /* ------------------------------------------------------------ 主渲染 */

  public render(st: RenderState): void {
    const ctx = this.ctx;
    const c = this.cartridge;
    if (!c || !this.viewport) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    this.hotspots = [];

    this.paintSky(c);

    // 门禁 1 · 受造时序：创世记 1 章「渊面黑暗」阶段严禁草木、陆地山崖与实体天光，
    // 改用抽象受造层次表达（黑暗之渊 → 光 → 穹苍 → 旱地 → 星辰）。
    if (c.eraStage === 'stage0_eden') {
      const hits = paintEdenStages(this.painter(), c, st.activeAct, st.selectedSiteId);
      for (const h of hits) this.hotspots.push({ id: h.id, kind: 'site', x: h.x, y: h.y, w: h.w, h: h.h });
      this.paintCompass();
      return;
    }

    this.paintTerrain(st);
    this.paintWater();
    if (st.showRoutes) this.paintRoutes(st);
    const painter = this.painter();
    const vp = this.viewport;
    paintScatter(painter, vp.minWx, vp.minWz, vp.maxWx, vp.maxWz);
    const actorLabels = this.paintStage(c, st);
    const hits = paintLandmarks(
      painter, c, st.activeAct, st.selectedSiteId, st.hoverSiteId, actorLabels,
    );
    for (const h of hits) this.hotspots.push({ id: h.id, kind: 'site', x: h.x, y: h.y, w: h.w, h: h.h });
    this.paintCompass();
  }

  private paintSky(c: Cartridge): void {
    const ctx = this.ctx;
    // 依章节时代给不同天光：旷野黄昏 / 高山冷调 / 海岛晨光
    const palettes: Record<string, [string, string]> = {
      stage0_eden: ['#10161f', '#26313f'],
      stage1_skins: ['#2b2a26', '#4a4034'],
      stage2_patriarch_wool: ['#c8cfb4', '#e3e0c8'],
      stage3_joseph_egypt: ['#d8c49a', '#efe3c4'],
      stage3b_exodus_bronze: ['#5c6470', '#8f9aa6'],
      stage3c_iron_kingdom: ['#9fb0bd', '#d5dfe6'],
      stage3d_exile_babylon: ['#b09a80', '#d8c9ae'],
      stage3e_persian_return: ['#a8a89c', '#d2d2c6'],
      stage4_galilee_first_century: ['#7fa0b4', '#c2d4dc'],
      stage4b_jerusalem_temple: ['#c2ab84', '#e6dcc2'],
      stage5_greco_roman_acts: ['#8ea8bd', '#cfd9e2'],
    };
    const [top, bottom] = palettes[c.eraStage] ?? ['#9fb0bd', '#cfd9e2'];
    const g = ctx.createLinearGradient(0, 0, 0, this.cssH);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
  }

  /* ------------------------------------------------------------ 地形 */

  /**
   * 地形绘制：连续高度场曲面。
   *
   * 每格按「网格四角共享高度」绘制，四角高度来自同一高程场，
   * 因此相邻格边界高度一致 → 地面严丝合缝，形成山坡而非台阶。
   */
  private paintTerrain(st: RenderState): void {
    const ctx = this.ctx;
    const vp = this.viewport;
    const c = this.cartridge;
    if (!vp || !c) return;

    const step = vp.step;
    const half = step / 2;
    const gx0 = Math.floor(vp.minWx / step) * step;
    const gz0 = Math.floor(vp.minWz / step) * step;
    const gx1 = vp.maxWx + step;
    const gz1 = vp.maxWz + step;

    const halfW = vp.halfW;
    const halfH = vp.halfH;

    const cornerLift = new Map<string, number>();
    const liftOf = (wx: number, wz: number): number => {
      const key = `${wx.toFixed(2)}|${wz.toFixed(2)}`;
      let v = cornerLift.get(key);
      if (v === undefined) {
        v = this.lift(wx, wz);
        cornerLift.set(key, v);
      }
      return v;
    };

    const cells: Array<{ gx: number; gz: number; d: number }> = [];
    for (let gz = gz0; gz <= gz1; gz += step) {
      for (let gx = gx0; gx <= gx1; gx += step) {
        const p = this.project(gx, gz);
        if (p.x < -halfW * 3 || p.x > this.cssW + halfW * 3) continue;
        if (p.y < -halfH * 12 || p.y > this.cssH + halfH * 12) continue;
        cells.push({ gx, gz, d: gx + gz });
      }
    }
    cells.sort((a, b) => a.d - b.d);

    /** 单元四角的屏幕坐标（世界坐标 ±half 的轴对齐正方形） */
    const quadOf = (gx: number, gz: number) => {
      const a = this.project(gx - half, gz - half); // 顶
      const b = this.project(gx + half, gz - half); // 右
      const cc = this.project(gx + half, gz + half); // 底
      const d = this.project(gx - half, gz + half); // 左
      return {
        a: { x: a.x, y: a.y - liftOf(gx - half, gz - half) },
        b: { x: b.x, y: b.y - liftOf(gx + half, gz - half) },
        c: { x: cc.x, y: cc.y - liftOf(gx + half, gz + half) },
        d: { x: d.x, y: d.y - liftOf(gx - half, gz + half) },
      };
    };

    // 1) 曲面顶面（整片先铺平）+ 低频斑块纹理 + 坡面光照
    //    光照让高差与坡向在等轴测下读得出来，是地形立体感的来源。
    const lightStep = step * 0.5;
    for (const cell of cells) {
      const q = quadOf(cell.gx, cell.gz);
      const avgElev = this.elev(cell.gx, cell.gz);
      // 两级伪随机叠加，避免出现大片同色横条
      const seed = (Math.round(cell.gx / 2.6) * 37 + Math.round(cell.gz / 2.6) * 61) % 7;
      const seed2 = (Math.round(cell.gx / 1.3) * 17 + Math.round(cell.gz / 1.7) * 29) % 5;
      // 坡面光照：由高程梯度求坡向
      const gradX = (this.elev(cell.gx + lightStep, cell.gz) - this.elev(cell.gx - lightStep, cell.gz)) / (2 * lightStep);
      const gradZ = (this.elev(cell.gx, cell.gz + lightStep) - this.elev(cell.gx, cell.gz - lightStep)) / (2 * lightStep);
      const lit = slopeLight(gradX, gradZ);
      const base = this.color(avgElev + (seed - 3) * 7 + (seed2 - 2) * 4, st.showElevation);
      ctx.fillStyle = applyLight(base, lit, 0.34);
      ctx.beginPath();
      ctx.moveTo(q.a.x, q.a.y);
      ctx.lineTo(q.b.x, q.b.y);
      ctx.lineTo(q.c.x, q.c.y);
      ctx.lineTo(q.d.x, q.d.y);
      ctx.closePath();
      ctx.fill();

      // 高海拔岩地加斑驳纹理（同样低频，避免碎石棋盘感）
      if (avgElev > 1000) {
        const t2 = (Math.round(cell.gx / 2.2) * 17 + Math.round(cell.gz / 2.2) * 43) % 5;
        ctx.fillStyle = `rgba(${t2 > 2 ? '236,228,214' : '92,80,68'},${Math.abs(t2 - 2) * 0.055 + 0.045})`;
        ctx.beginPath();
        ctx.moveTo(q.a.x, q.a.y);
        ctx.lineTo(q.b.x, q.b.y);
        ctx.lineTo(q.c.x, q.c.y);
        ctx.lineTo(q.d.x, q.d.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 2) 等高线：每 250m 一层，只在跨越等高带的共享边画短线。
    //    连续曲面本身没有断崖，靠等高线读出山体层次与坡向。
    //    间隔太宽会形成大片同色横条，因此带高按视野自适应（3~6 条）。
    const elevSpan = Math.max(1, vp.maxElev - vp.minElev);
    const bandSize = Math.max(60, Math.round(elevSpan / 5 / 50) * 50);
    ctx.save();
    ctx.strokeStyle = 'rgba(66,52,40,0.22)';
    ctx.lineWidth = 0.8;
    for (const cell of cells) {
      const q = quadOf(cell.gx, cell.gz);
      const band = Math.floor(this.elev(cell.gx, cell.gz) / bandSize);
      if (band !== Math.floor(this.elev(cell.gx + step, cell.gz) / bandSize)) {
        ctx.beginPath();
        ctx.moveTo(q.b.x, q.b.y);
        ctx.lineTo(q.c.x, q.c.y);
        ctx.stroke();
      }
      if (band !== Math.floor(this.elev(cell.gx, cell.gz + step) / bandSize)) {
        ctx.beginPath();
        ctx.moveTo(q.c.x, q.c.y);
        ctx.lineTo(q.d.x, q.d.y);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3) 地图外缘裙边：把整片地形压成有厚度的底座（帝国时代 2 的地图边缘观感）
    this.paintSkirt(cells, gx0, gz0, gx1, gz1, step, half, liftOf);

    // 4) 极细网格线，近景才看得出地块感
    ctx.strokeStyle = 'rgba(56,64,46,0.075)';
    ctx.lineWidth = 0.5;
    for (const cell of cells) {
      const q = quadOf(cell.gx, cell.gz);
      ctx.beginPath();
      ctx.moveTo(q.a.x, q.a.y);
      ctx.lineTo(q.b.x, q.b.y);
      ctx.lineTo(q.c.x, q.c.y);
      ctx.lineTo(q.d.x, q.d.y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  private paintSkirt(
    cells: Array<{ gx: number; gz: number }>,
    gx0: number, gz0: number, gx1: number, gz1: number,
    step: number, half: number,
    liftOf: (wx: number, wz: number) => number,
  ): void {
    const ctx = this.ctx;
    const vp = this.viewport!;
    const slab = vp.halfH * 1.6;
    const edgeSegments: Array<Array<{ x: number; y: number }>> = [];

    const south: Array<{ x: number; y: number }> = [];
    for (const cell of cells) {
      if (Math.abs(cell.gz - gz1) > step * 0.6) continue;
      const p = this.project(cell.gx + half, cell.gz + half);
      south.push({ x: p.x, y: p.y - liftOf(cell.gx + half, cell.gz + half) });
    }
    if (south.length > 1) edgeSegments.push(south);

    const west: Array<{ x: number; y: number }> = [];
    for (const cell of cells) {
      if (Math.abs(cell.gx - gx0) > step * 0.6) continue;
      const p = this.project(cell.gx - half, cell.gz + half);
      west.push({ x: p.x, y: p.y - liftOf(cell.gx - half, cell.gz + half) });
    }
    if (west.length > 1) edgeSegments.push(west);

    const east: Array<{ x: number; y: number }> = [];
    for (const cell of cells) {
      if (Math.abs(cell.gx - gx1) > step * 0.6) continue;
      const p = this.project(cell.gx + half, cell.gz - half);
      east.push({ x: p.x, y: p.y - liftOf(cell.gx + half, cell.gz - half) });
    }
    if (east.length > 1) edgeSegments.push(east);

    const north: Array<{ x: number; y: number }> = [];
    for (const cell of cells) {
      if (Math.abs(cell.gz - gz0) > step * 0.6) continue;
      const p = this.project(cell.gx - half, cell.gz - half);
      north.push({ x: p.x, y: p.y - liftOf(cell.gx - half, cell.gz - half) });
    }
    if (north.length > 1) edgeSegments.push(north);

    // 裙边分三层土色（表土 / 夯土 / 岩石），像帝国时代 2 的地图断面
    const layers: Array<[number, string]> = [
      [0, '#6d5a43'],
      [0.34, '#584734'],
      [0.68, '#463829'],
    ];
    for (const seg of edgeSegments) {
      for (let li = 0; li < layers.length; li++) {
        const [t0, color] = layers[li];
        const t1 = li + 1 < layers.length ? layers[li + 1][0] : 1;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y + slab * t0);
        for (const pt of seg) ctx.lineTo(pt.x, pt.y + slab * t0);
        for (let i = seg.length - 1; i >= 0; i--) ctx.lineTo(seg[i].x, seg[i].y + slab * t1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /**
   * 水域渲染：只画显式标记的湖/海（见转换器 WATER_LANDMARK_IDS）。
   * 绝不能用「海拔 < 0」判定——创 33 章约旦河谷 -282m 是旱地河谷。
   */
  private paintWater(): void {
    const ctx = this.ctx;
    const vp = this.viewport;
    const c = this.cartridge;
    if (!vp || !c) return;
    if (!c.landmarks.some((l) => l.isWater)) return;

    const step = vp.step;
    const gx0 = Math.floor(vp.minWx / step) * step;
    const gz0 = Math.floor(vp.minWz / step) * step;
    const cells: Array<{ gx: number; gz: number }> = [];
    for (let gz = gz0; gz <= vp.maxWz + step; gz += step) {
      for (let gx = gx0; gx <= vp.maxWx + step; gx += step) {
        if (this.water(gx, gz)) cells.push({ gx, gz });
      }
    }
    cells.sort((a, b) => a.gx + a.gz - (b.gx + b.gz));
    if (cells.length === 0) return;

    const halfW = vp.halfW;
    const halfH = vp.halfH;

    // 1) 铺满水面
    for (const { gx, gz } of cells) {
      const p = this.project(gx, gz);
      const cy = p.y - this.lift(gx, gz);
      ctx.fillStyle = '#3d7f9a';
      ctx.beginPath();
      ctx.moveTo(p.x, cy - halfH);
      ctx.lineTo(p.x + halfW, cy);
      ctx.lineTo(p.x, cy + halfH);
      ctx.lineTo(p.x - halfW, cy);
      ctx.closePath();
      ctx.fill();
    }

    // 2) 波光：沿水面撒短线，模拟涟漪
    ctx.save();
    ctx.strokeStyle = 'rgba(180,222,236,0.34)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    for (let i = 0; i < cells.length; i++) {
      if ((i * 37) % 5 > 1) continue;
      const p = this.project(cells[i].gx, cells[i].gz);
      const cy = p.y - this.lift(cells[i].gx, cells[i].gz);
      ctx.beginPath();
      ctx.moveTo(p.x - halfW * 0.34, cy + halfH * 0.1);
      ctx.lineTo(p.x + halfW * 0.22, cy + halfH * 0.1);
      ctx.stroke();
    }
    ctx.restore();

    // 3) 海岸线：水陆交界处勾浅色边，柔化网格锯齿
    ctx.save();
    ctx.strokeStyle = 'rgba(206,224,206,0.5)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const { gx, gz } of cells) {
      const p = this.project(gx, gz);
      const cy = p.y - this.lift(gx, gz);
      ctx.beginPath();
      if (!this.water(gx + step, gz)) { ctx.moveTo(p.x + halfW, cy); ctx.lineTo(p.x, cy + halfH); }
      if (!this.water(gx, gz + step)) { ctx.moveTo(p.x, cy + halfH); ctx.lineTo(p.x - halfW, cy); }
      if (!this.water(gx - step, gz)) { ctx.moveTo(p.x - halfW, cy); ctx.lineTo(p.x, cy - halfH); }
      if (!this.water(gx, gz - step)) { ctx.moveTo(p.x, cy - halfH); ctx.lineTo(p.x + halfW, cy); }
      ctx.stroke();
    }
    ctx.restore();
  }

  private paintRoutes(st: RenderState): void {
    const ctx = this.ctx;
    const c = this.cartridge;
    if (!c) return;
    const draw = (
      points: ReadonlyArray<readonly [number, number]>,
      color: string,
      dashed: boolean,
      progress: number,
    ) => {
      if (points.length < 2) return;
      // 路线贴在地面上：沿控制点细分并采样地面高度，避免被山体穿插
      const samples: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < points.length - 1; i++) {
        const [x0, z0] = points[i];
        const [x1, z1] = points[i + 1];
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.max(2, Math.ceil(segLen / 1.5));
        for (let k = 0; k < n; k++) {
          const t = k / n;
          const wx = x0 + (x1 - x0) * t;
          const wz = z0 + (z1 - z0) * t;
          const p = this.project(wx, wz);
          samples.push({ x: p.x, y: p.y - this.lift(wx, wz) });
        }
      }
      const last = points[points.length - 1];
      const lp = this.project(last[0], last[1]);
      samples.push({ x: lp.x, y: lp.y - this.lift(last[0], last[1]) });

      ctx.save();
      ctx.strokeStyle = 'rgba(28,22,14,0.42)';
      ctx.lineWidth = 6;
      ctx.setLineDash([]);
      ctx.beginPath();
      samples.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(dashed ? [7, 6] : []);
      ctx.stroke();
      // 已走过的段落高亮
      if (progress > 0 && progress < 1) {
        ctx.strokeStyle = '#fff2c8';
        ctx.lineWidth = 3;
        ctx.setLineDash([]);
        ctx.beginPath();
        const upto = Math.max(2, Math.floor(samples.length * progress) + 1);
        for (let i = 0; i < upto; i++) {
          const pt = samples[i];
          if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };
    draw(c.routes.main, '#e5bd73', false, st.routeProgress);
    draw(c.routes.secondary, '#de8757', true, 0);
  }

  /** 舞台：卡带指定的演员立牌、道具与畜群。返回名牌占位供地标避让。 */
  private paintStage(c: Cartridge, st: RenderState): Array<{ x: number; y: number }> {
    const actorLabels: Array<{ x: number; y: number }> = [];
    if (!c.stage) return actorLabels;
    const ctx = this.ctx;

    // 畜群：贴地站立，无弹跳；缓慢低头吃草摆动
    for (const herd of c.stage.herds) {
      const url = resolveAtlasSprite(herd.spriteUrl);
      if (!url) continue;
      for (let i = 0; i < herd.count; i++) {
        const a = (i / herd.count) * Math.PI * 2 + herd.cx * 0.7;
        const rx = herd.rx * ((i % 3) / 3 + 0.3);
        const rz = herd.rz * ((Math.floor(i / 3) % 3) / 3 + 0.3);
        const wx = herd.cx + Math.cos(a) * rx;
        const wz = herd.cz + Math.sin(a) * rz;
        const graze = Math.sin(st.time * 0.0011 + i * 1.7) * 0.6;
        this.drawSprite(url, wx, wz, herd.size * (1 + graze * 0.02) * 0.95, false);
      }
    }

    // 道具
    for (const prop of c.stage.props) {
      const url = resolveAtlasSprite(prop.spriteUrl) ?? kindFallbackSprite(prop.kind);
      if (!url) continue;
      this.drawSprite(url, prop.x, prop.z, prop.size, false);
    }

    // 演员
    for (const actor of c.stage.actors) {
      if (!actor.visible) continue;
      const url = resolveAtlasSprite(actor.spriteUrl);
      if (!url) continue;
      this.drawSprite(url, actor.x, actor.z, actor.size, actor.flipX);
      // 名牌
      const p = this.project(actor.x, actor.z);
      const lift = this.lift(actor.x, actor.z);
      const labelY = p.y - lift - billboardHeight(actor.size) - 8;
      ctx.font = '500 12px "PingFang SC", sans-serif';
      const tw = ctx.measureText(actor.label).width;
      ctx.fillStyle = 'rgba(20,28,40,0.88)';
      roundRect(ctx, p.x - tw / 2 - 7, labelY - 13, tw + 14, 19, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(184,137,62,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f3efe6';
      ctx.textAlign = 'center';
      ctx.fillText(actor.label, p.x, labelY);
      // 登记立牌本体占位（脚点 + 头顶），供地标名牌避让，
      // 避免地标名牌压住人物身体。
      actorLabels.push({ x: p.x, y: labelY - 10 });
      actorLabels.push({ x: p.x, y: p.y - lift });
    }

    return actorLabels;
  }

  private drawSprite(url: string, wx: number, wz: number, worldSize: number, flipX: boolean): void {
    const p = this.project(wx, wz);
    drawBillboard(this.ctx, url, p.x, p.y - this.lift(wx, wz), worldSize, flipX);
  }

  private preloadSprites(c: Cartridge): void {
    if (!c.stage) return;
    const urls: string[] = [];
    for (const a of c.stage.actors) urls.push(a.spriteUrl);
    for (const p of c.stage.props) if (p.spriteUrl) urls.push(p.spriteUrl);
    for (const h of c.stage.herds) urls.push(h.spriteUrl);
    for (const raw of urls) {
      const url = resolveAtlasSprite(raw);
      if (url) loadSprite(url);
    }
  }

  private paintCompass(): void {
    const ctx = this.ctx;
    const cx = this.cssW - 40;
    const cy = 36;
    ctx.save();
    ctx.fillStyle = 'rgba(20,28,40,0.7)';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(184,137,62,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 4, cy + 2);
    ctx.lineTo(cx - 4, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3efe6';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('北', cx, cy + 13);
    ctx.restore();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
