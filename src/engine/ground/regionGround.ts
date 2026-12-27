/**
 * 区域地面：把主沙盘的「程序化手绘地面」（草、岩、沙、水、古商道、河岸泡沫）画在一块区域裁片上。
 *
 * 来源：src/engine/terrainSplatRenderer.ts 的 buildChunk / selectLodForZoom / renderNearEastCrispSplat（逐段复制，
 *       分块网格、瓦片比例、遮罩阈值都不改，所以同一世界点画出来和主沙盘一样）。
 *       差别只有三处：①取样场来自裁片图（regionField.ts）；②只画裁片范围内的瓦片；③「宏观地貌柔合」和底图垫层用裁片图（取样用另一张无损小图）。
 * 复制处（任务 B0-4 要与主沙盘合并，届时主沙盘改用本文件，删掉主沙盘那一份）：
 *   LOD_WORLD_SIZES ≈ 主沙盘第 29 行；buildChunk ≈ 第 351–603 行；selectLodForZoom ≈ 第 616 行；
 *   renderNearEastCrispSplat ≈ 第 623 行。
 * 视图用「主沙盘世界像素」：{ wx0, wy0, zoom, w, h }，wx0/wy0 是屏幕左上角对应的世界坐标。
 */
import { TERRAIN_PLATES, plateUvToWorld } from '../../assets/terrainPlates';
import { CANAAN_REGION } from '../../data/regions/canaan';
import { NEAR_EAST_PLATE_PX, regionUv, type PlatePx, type RegionUv } from '../../data/regions/plate';
import { RegionField, smoothstep } from './regionField';

const TILE_URLS = {
  tex_grass_canaan: '/terrains/tiles/tex_grass_canaan.webp',
  tex_sand_desert: '/terrains/tiles/tex_sand_desert.webp',
  tex_rock_highland: '/terrains/tiles/tex_rock_highland.webp',
  tex_water_sea: '/terrains/tiles/tex_water_sea.webp',
} as const;
type TileId = keyof typeof TILE_URLS;

const CHUNK_PX = 512;
const MASK_RES = 88;
const MAX_CACHED_CHUNKS = 84;
const LOD_WORLD_SIZES = [256, 768, 2560, 8192] as const;
/** 每帧现算新瓦片的时间预算（毫秒）：至少算一块，超了就留到下一帧。原先按「每帧 4 块」算，手机降速后一帧 0.4–0.5 秒不动，
 *  页面 load 事件被挤到很晚；按时间切片后每帧只占一块的时间，画面和事件都能穿插进来。 */
const BUILD_BUDGET_MS = 10;

export interface GroundView { wx0: number; wy0: number; zoom: number; w: number; h: number }

interface Chunk { canvas: HTMLCanvasElement; used: number }

function loadImg(url: string, onDone: () => void): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.onload = onDone;
  img.src = url;
  return img;
}

export class RegionGround {
  readonly uv: RegionUv;
  private tiles = {} as Record<TileId, HTMLImageElement>;
  private regionImg: HTMLImageElement;
  private fieldImg: HTMLImageElement;
  private field: RegionField | null = null;
  private chunks = new Map<string, Chunk>();
  private frame = 0;
  private maskCanvas = document.createElement('canvas');
  private scratchCanvas = document.createElement('canvas');
  private patterns: Partial<Record<TileId, CanvasPattern>> = {};
  private plateLeftW: number;
  private plateTopW: number;
  private spec = TERRAIN_PLATES.near_east;

  constructor(private px: PlatePx = CANAAN_REGION.px, url: string = CANAAN_REGION.url, fieldUrl: string = CANAAN_REGION.fieldUrl) {
    this.uv = regionUv(px);
    const tl = plateUvToWorld('near_east', 0, 0);
    this.plateLeftW = tl.wx;
    this.plateTopW = tl.wy;
    this.maskCanvas.width = MASK_RES; this.maskCanvas.height = MASK_RES;
    this.scratchCanvas.width = CHUNK_PX; this.scratchCanvas.height = CHUNK_PX;
    (Object.keys(TILE_URLS) as TileId[]).forEach((k) => { this.tiles[k] = loadImg(TILE_URLS[k], () => { /* 就绪由 ready() 判断 */ }); });
    this.regionImg = loadImg(url, () => { /* 同上 */ });
    this.fieldImg = loadImg(fieldUrl, () => { /* 同上 */ });
  }

  /** 贴图和裁片都到齐了吗。 */
  ready(): boolean {
    const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
    return ok(this.regionImg) && ok(this.fieldImg) && (Object.values(this.tiles) as HTMLImageElement[]).every(ok);
  }

  private ensureField(): RegionField | null {
    if (this.field) return this.field;
    if (!this.ready()) return null;
    this.field = new RegionField(this.fieldImg, this.px);
    return this.field;
  }

  /** 世界像素 → 水 / 草 / 岩权重（与主沙盘 getBiomeAtWorld 同口径）。 */
  biomeAtWorld(wx: number, wy: number): { water: number; grass: number; rock: number } | null {
    const f = this.ensureField();
    if (!f) return null;
    const u = (wx - this.plateLeftW) / this.spec.widthW;
    const v = (wy - this.plateTopW) / this.spec.heightW;
    const r = f.evalExactBiomeAtUv(u, v);
    return { water: r.w, grass: r.g, rock: r.r };
  }

  /** 裁片在世界像素里的矩形。 */
  worldRect(): { x0: number; y0: number; x1: number; y1: number } {
    return {
      x0: this.plateLeftW + this.uv.u0 * this.spec.widthW, y0: this.plateTopW + this.uv.v0 * this.spec.heightW,
      x1: this.plateLeftW + this.uv.u1 * this.spec.widthW, y1: this.plateTopW + this.uv.v1 * this.spec.heightW,
    };
  }

  private pattern(ctx: CanvasRenderingContext2D, id: TileId): CanvasPattern | null {
    if (this.patterns[id]) return this.patterns[id] ?? null;
    const pat = ctx.createPattern(this.tiles[id], 'repeat');
    if (pat) this.patterns[id] = pat;
    return pat;
  }

  private fillAligned(target: CanvasRenderingContext2D, id: TileId, ox: number, oy: number, scale: number): void {
    const pat = this.pattern(target, id);
    if (!pat) return;
    target.save();
    target.translate(-ox, -oy);
    target.scale(scale, scale);
    target.fillStyle = pat;
    target.fillRect(ox / scale - 2, oy / scale - 2, CHUNK_PX / scale + 4, CHUNK_PX / scale + 4);
    target.restore();
  }

  private buildChunk(lod: number, cxIdx: number, cyIdx: number, field: RegionField): HTMLCanvasElement | null {
    const maskC = this.maskCanvas, scratchC = this.scratchCanvas;
    const maskCtx = maskC.getContext('2d'), scratchCtx = scratchC.getContext('2d');
    if (!maskCtx || !scratchCtx) return null;
    const size = LOD_WORLD_SIZES[lod];
    const spec = this.spec;
    const chunkLeftW = this.plateLeftW + cxIdx * size;
    const chunkTopW = this.plateTopW + cyIdx * size;
    const ox = cxIdx * CHUNK_PX;
    const oy = cyIdx * CHUNK_PX;

    const out = document.createElement('canvas');
    out.width = CHUNK_PX; out.height = CHUNK_PX;
    const octx = out.getContext('2d');
    if (!octx) return null;
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    this.fillAligned(octx, 'tex_sand_desert', ox, oy, 0.72);

    const grassMask = maskCtx.createImageData(MASK_RES, MASK_RES);
    const rockMask = maskCtx.createImageData(MASK_RES, MASK_RES);
    const shoreMask = maskCtx.createImageData(MASK_RES, MASK_RES);
    const waterMask = maskCtx.createImageData(MASK_RES, MASK_RES);
    const foamMask = maskCtx.createImageData(MASK_RES, MASK_RES);
    let hasGrass = false, hasRock = false, hasWater = false, hasShore = false;
    const noiseFreq = 260 / size;

    for (let my = 0; my < MASK_RES; my++) {
      const wy = chunkTopW + (my / (MASK_RES - 1)) * size;
      const v = (wy - this.plateTopW) / spec.heightW;
      for (let mx = 0; mx < MASK_RES; mx++) {
        const wx = chunkLeftW + (mx / (MASK_RES - 1)) * size;
        const u = (wx - this.plateLeftW) / spec.widthW;
        const p = (my * MASK_RES + mx) * 4;
        const nOrg =
          Math.sin(wx * 0.05 * noiseFreq + wy * 0.035 * noiseFreq) * 0.055 +
          Math.cos(wx * 0.12 * noiseFreq - wy * 0.09 * noiseFreq) * 0.035;
        const e = field.evalExactBiomeAtUv(u, v);
        const trailCut = lod <= 1 ? e.trail : e.trail * 0.4;

        const gAlpha = Math.round(Math.max(0, Math.min(1, smoothstep(0.16, 0.62, e.g + nOrg) * (1 - trailCut * 0.85))) * 255);
        if (gAlpha > 2) hasGrass = true;
        grassMask.data[p] = 255; grassMask.data[p + 1] = 255; grassMask.data[p + 2] = 255; grassMask.data[p + 3] = gAlpha;

        const rAlpha = Math.round(Math.max(0, Math.min(1, smoothstep(0.24, 0.72, e.r + nOrg * 0.8) * (1 - trailCut * 0.72))) * 255);
        if (rAlpha > 2) hasRock = true;
        rockMask.data[p] = 255; rockMask.data[p + 1] = 255; rockMask.data[p + 2] = 255; rockMask.data[p + 3] = rAlpha;

        const wPert = e.w + nOrg * 0.36;
        const shA = Math.round(smoothstep(0.16, 0.36, wPert) * (1 - smoothstep(0.58, 0.78, wPert)) * 235);
        if (shA > 2) hasShore = true;
        shoreMask.data[p] = 214; shoreMask.data[p + 1] = 186; shoreMask.data[p + 2] = 138; shoreMask.data[p + 3] = shA;

        const wA = Math.round(smoothstep(0.36, 0.56, wPert) * 255);
        if (wA > 2) hasWater = true;
        waterMask.data[p] = 255; waterMask.data[p + 1] = 255; waterMask.data[p + 2] = 255; waterMask.data[p + 3] = wA;

        const fA = Math.round(smoothstep(0.35, 0.44, wPert) * (1 - smoothstep(0.46, 0.56, wPert)) * 165);
        foamMask.data[p] = 236; foamMask.data[p + 1] = 250; foamMask.data[p + 2] = 255; foamMask.data[p + 3] = fA;
      }
    }

    const layer = (mask: ImageData, tile: TileId, scale: number) => {
      maskCtx.putImageData(mask, 0, 0);
      scratchCtx.clearRect(0, 0, CHUNK_PX, CHUNK_PX);
      scratchCtx.globalCompositeOperation = 'source-over';
      scratchCtx.drawImage(maskC, 0, 0, CHUNK_PX, CHUNK_PX);
      scratchCtx.globalCompositeOperation = 'source-in';
      this.fillAligned(scratchCtx, tile, ox, oy, scale);
      octx.drawImage(scratchC, 0, 0);
    };
    if (hasGrass) layer(grassMask, 'tex_grass_canaan', 0.68);
    if (hasRock) layer(rockMask, 'tex_rock_highland', 0.74);
    if (hasShore) {
      maskCtx.putImageData(shoreMask, 0, 0);
      octx.save();
      octx.globalCompositeOperation = 'multiply';
      octx.globalAlpha = 0.45;
      octx.drawImage(maskC, 0, 0, CHUNK_PX, CHUNK_PX);
      octx.restore();
    }
    if (hasWater) {
      layer(waterMask, 'tex_water_sea', 0.66);
      maskCtx.putImageData(foamMask, 0, 0);
      octx.drawImage(maskC, 0, 0, CHUNK_PX, CHUNK_PX);
    }

    // 宏观地貌光影柔合（与主沙盘相同，只是图源换成裁片；坐标先换成整张底图的像素再与裁片范围求交）
    const R = this.px;
    const su = ((cxIdx * size) / spec.widthW) * NEAR_EAST_PLATE_PX;
    const sv = ((cyIdx * size) / spec.heightW) * NEAR_EAST_PLATE_PX;
    const sw = (size / spec.widthW) * NEAR_EAST_PLATE_PX;
    const sh = (size / spec.heightW) * NEAR_EAST_PLATE_PX;
    const clSu = Math.max(R.x, su), clSv = Math.max(R.y, sv);
    const clSw = Math.min(R.x + R.w, su + sw) - clSu, clSh = Math.min(R.y + R.h, sv + sh) - clSv;
    if (clSw > 0.5 && clSh > 0.5) {
      octx.save();
      octx.globalCompositeOperation = 'soft-light';
      octx.globalAlpha = lod >= 2 ? 0.36 : 0.20;
      octx.drawImage(this.regionImg, clSu - R.x, clSv - R.y, clSw, clSh,
        ((clSu - su) / sw) * CHUNK_PX, ((clSv - sv) / sh) * CHUNK_PX, (clSw / sw) * CHUNK_PX, (clSh / sh) * CHUNK_PX);
      octx.restore();
    }

    // 近景渡口踏水鹅卵石（雅博渡口与约旦渡口）
    if (lod === 0) {
      for (const [fu, fv] of [[0.338, 0.496], [0.321, 0.495]] as const) {
        const f = plateUvToWorld('near_east', fu, fv);
        if (f.wx >= chunkLeftW - 50 && f.wx <= chunkLeftW + size + 50 && f.wy >= chunkTopW - 50 && f.wy <= chunkTopW + size + 50) {
          const fx = ((f.wx - chunkLeftW) / size) * CHUNK_PX;
          const fy = ((f.wy - chunkTopW) / size) * CHUNK_PX;
          for (let i = -5; i <= 5; i++) {
            octx.fillStyle = i % 2 === 0 ? 'rgba(231, 213, 180, 0.85)' : 'rgba(180, 158, 124, 0.80)';
            octx.beginPath();
            octx.ellipse(fx + i * 7.5 + Math.sin(i * 2.3) * 4, fy + i * 5.2 + Math.cos(i * 1.9) * 3.5, 4.8, 3.0, 0.25, 0, Math.PI * 2);
            octx.fill();
          }
        }
      }
    }
    return out;
  }

  static lodForZoom(zoom: number): number {
    if (zoom >= 0.68) return 0;
    if (zoom >= 0.20) return 1;
    if (zoom >= 0.055) return 2;
    return 3;
  }

  /** 缩放 → 程序化地面的不透明度（主沙盘规则：0.085 起淡入，0.16 起全不透明）。 */
  static mainOpacity(zoom: number): number {
    return Math.max(0, Math.min(1, (zoom - 0.085) / (0.16 - 0.085)));
  }

  /** 先垫一层裁片原图（卫星质感）。只在程序化地面还没全不透明时需要。 */
  drawBase(ctx: CanvasRenderingContext2D, v: GroundView, alpha = 1): void {
    if (alpha <= 0.01 || !this.regionImg.complete) return;
    const r = this.worldRect();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.regionImg, (r.x0 - v.wx0) * v.zoom, (r.y0 - v.wy0) * v.zoom, (r.x1 - r.x0) * v.zoom, (r.y1 - r.y0) * v.zoom);
    ctx.restore();
  }

  /** 画程序化地面。返回 true 表示这一帧没有新瓦片要补（画面已稳定）。 */
  draw(ctx: CanvasRenderingContext2D, v: GroundView, opacity = 1): boolean {
    return this.pass(ctx, v, opacity);
  }

  /** 只算不画：把这个视图要用的瓦片先合成好（提前预热下一幕的镜头）。返回 true = 该视图的瓦片已全部就绪。 */
  warm(v: GroundView): boolean {
    return this.pass(null, v, 1);
  }

  /** 已合成并缓存的瓦片数。 */
  cachedChunks(): number { return this.chunks.size; }

  private pass(ctx: CanvasRenderingContext2D | null, v: GroundView, opacity: number): boolean {
    if (opacity <= 0.01) return true;
    const field = this.ensureField();
    if (!field) return false;
    if (ctx) this.frame++;
    const lod = RegionGround.lodForZoom(v.zoom);
    const size = LOD_WORLD_SIZES[lod];
    const spec = this.spec;
    const reg = this.worldRect();
    const m = size * 0.2;
    const left = Math.max(v.wx0 - m, reg.x0), right = Math.min(v.wx0 + v.w / v.zoom + m, reg.x1);
    const top = Math.max(v.wy0 - m, reg.y0), bottom = Math.min(v.wy0 + v.h / v.zoom + m, reg.y1);
    if (right <= left || bottom <= top) return true;
    const minCx = Math.max(0, Math.floor((left - this.plateLeftW) / size));
    const maxCx = Math.min(Math.ceil(spec.widthW / size) - 1, Math.floor((right - this.plateLeftW) / size));
    const minCy = Math.max(0, Math.floor((top - this.plateTopW) / size));
    const maxCy = Math.min(Math.ceil(spec.heightW / size) - 1, Math.floor((bottom - this.plateTopW) / size));

    let built = 0;
    let missing = 0;
    const t0 = performance.now();
    if (ctx) {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
    }
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = `${lod}_${cx}_${cy}`;
        let entry = this.chunks.get(key);
        if (!entry) {
          if (built < 1 || performance.now() - t0 < BUILD_BUDGET_MS) {
            const c = this.buildChunk(lod, cx, cy, field);
            if (c) { built++; entry = { canvas: c, used: this.frame }; this.chunks.set(key, entry); }
          } else missing++;
        } else entry.used = this.frame;
        if (!ctx) continue;
        const sx = (this.plateLeftW + cx * size - v.wx0) * v.zoom;
        const sy = (this.plateTopW + cy * size - v.wy0) * v.zoom;
        const d = size * v.zoom + 0.8;
        if (entry) { ctx.drawImage(entry.canvas, sx, sy, d, d); continue; }
        // 还没合成的瓦片：从已缓存的上一级父瓦片裁对应象限垫底（无白块）
        for (let pLod = lod + 1; pLod < LOD_WORLD_SIZES.length; pLod++) {
          const pSize = LOD_WORLD_SIZES[pLod];
          const pcx = Math.floor((cx * size) / pSize), pcy = Math.floor((cy * size) / pSize);
          const pe = this.chunks.get(`${pLod}_${pcx}_${pcy}`);
          if (pe) {
            pe.used = this.frame;
            const subU = ((cx * size - pcx * pSize) / pSize) * CHUNK_PX;
            const subV = ((cy * size - pcy * pSize) / pSize) * CHUNK_PX;
            const span = (size / pSize) * CHUNK_PX;
            ctx.drawImage(pe.canvas, subU, subV, span, span, sx, sy, d, d);
            break;
          }
        }
      }
    }
    ctx?.restore();
    // 缓存上限：至少 84 块；超大屏一屏就要 80 多块（2560 宽、近景），上限随眼前要用的块数放大，否则每帧一边补一边被挤掉，永远补不齐
    const cap = Math.max(MAX_CACHED_CHUNKS, Math.ceil((maxCx - minCx + 1) * (maxCy - minCy + 1) * 1.3) + 8);
    if (this.chunks.size > cap) {
      const old = [...this.chunks.entries()].sort((a, b) => a[1].used - b[1].used);
      for (let i = 0; i < old.length - cap + 12; i++) this.chunks.delete(old[i][0]);
    }
    return built === 0 && missing === 0;
  }
}
