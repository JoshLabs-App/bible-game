/**
 * 《创世记》第 33 章三维透视比例尺、真实朝向校准与景深排序精灵库
 *
 * 朝向与比例硬契约（经逐张检视原始 WebP 核实）：
 * 1. 所有人物序列帧（patriarch/esau/clansman/villager/maid/matriarch/rachel/child/joseph_child）：
 *    - 原图默认面朝右（东），故 faceRight = true 时 flipX = false；面朝左（西）时 flipX = true。
 * 2. 雅各俯伏特写（jacob_bow.webp）：
 *    - 原图头朝左、脚朝右，且画幅为 512×512 宽幅跪姿。
 *    - 故雅各面朝右（东）向以扫下拜时，必须 flipX = true，且高度取站姿人高的 0.58 倍以保证头身体量 1:1！
 * 3. 示剑城门长老称银（townsman.webp）：原图右手提罐、左手高举青铜天平面朝右（flipX = false）。
 * 4. 绵羊（sheep_sheet）：行走仅取第 1、3 列（四蹄着地帧），绝不用腾空跳跃帧。
 * 5. 建筑真实比例（同景深 y 处相对于 1.72m 成年男性高度 H）：
 *    - 泥砖院落房屋 mudbrick_homestead = 3.15 * H（门洞高度恰好容人出入）
 *    - 疏割牲畜棚 succoth_booth = 1.68 * H（牛羊卧于棚下不顶棚）
 *    - 游牧黑帐棚 nomad_tent_black / bedouin_tent = 1.52 * H
 *    - 示剑城门楼 city_gatehouse = 3.45 * H
 *    - 原石祭坛 stone_altar = 0.86 * H（及胸高度）
 */

export type Ch33TerrainKey = 'jabbok' | 'eden';

export type Ch33StaticKey =
  | 'jacob_bow'
  | 'embrace_hd'
  | 'patriarch'
  | 'esau'
  | 'clansman'
  | 'townsman'
  | 'cattle_walk1'
  | 'cattle_walk2'
  | 'cattle_graze1'
  | 'cattle_graze2'
  | 'mudbrick_homestead'
  | 'succoth_booth'
  | 'nomad_tent_black'
  | 'bedouin_tent'
  | 'walled_city'
  | 'city_gatehouse'
  | 'stone_altar';

export type Ch33SheetKey =
  | 'patriarch'
  | 'esau'
  | 'clansman'
  | 'villager'
  | 'maid'
  | 'matriarch'
  | 'rachel'
  | 'child'
  | 'joseph_child'
  | 'sheep'
  | 'camel'
  | 'donkey';

const TERRAIN_PATHS: Record<Ch33TerrainKey, string> = {
  jabbok: '/terrains/jabbok_dawn.webp',
  eden: '/terrains/eden_3d.webp',
};

const STATIC_PATHS: Record<Ch33StaticKey, string> = {
  jacob_bow: '/sprites/jacob_bow.webp',
  embrace_hd: '/sprites/jacob_esau_embrace_hd.webp',
  patriarch: '/sprites/patriarch.webp',
  esau: '/sprites/esau.webp',
  clansman: '/sprites/clansman.webp',
  townsman: '/sprites/townsman.webp',
  cattle_walk1: '/sprites/cattle_walk1.webp',
  cattle_walk2: '/sprites/cattle_walk2.webp',
  cattle_graze1: '/sprites/cattle_graze1.webp',
  cattle_graze2: '/sprites/cattle_graze2.webp',
  mudbrick_homestead: '/sprites/mudbrick_homestead.webp',
  succoth_booth: '/sprites/succoth_booth.webp',
  nomad_tent_black: '/sprites/nomad_tent_black.webp',
  bedouin_tent: '/sprites/bedouin_tent.webp',
  walled_city: '/sprites/walled_city.webp',
  city_gatehouse: '/sprites/city_gatehouse.webp',
  stone_altar: '/sprites/stone_altar.webp',
};

const SHEET_SPECS: Record<Ch33SheetKey, { path: string; cols: number; rows: number }> = {
  patriarch: { path: '/sprites/patriarch_sheet.webp', cols: 6, rows: 5 },
  esau: { path: '/sprites/esau_sheet.webp', cols: 6, rows: 5 },
  clansman: { path: '/sprites/clansman_sheet.webp', cols: 6, rows: 5 },
  villager: { path: '/sprites/villager_sheet.webp', cols: 6, rows: 5 },
  maid: { path: '/sprites/maid_sheet.webp', cols: 6, rows: 5 },
  matriarch: { path: '/sprites/matriarch_sheet.webp', cols: 6, rows: 5 },
  rachel: { path: '/sprites/rachel_sheet.webp', cols: 6, rows: 5 },
  child: { path: '/sprites/child_sheet.webp', cols: 6, rows: 5 },
  joseph_child: { path: '/sprites/joseph_child_sheet.webp', cols: 6, rows: 5 },
  sheep: { path: '/sprites/sheep_sheet.webp', cols: 4, rows: 4 },
  camel: { path: '/sprites/camel_sheet.webp', cols: 4, rows: 4 },
  donkey: { path: '/sprites/donkey_sheet.webp', cols: 4, rows: 4 },
};

export interface PerspectiveProjector {
  w: number;
  h: number;
  /** 将归一化地面坐标 wy (0.46 山脚远景 .. 0.88 近景) 换算为每米像素数 */
  pxPerMeter(wy: number): number;
  /** 1.72m 成年男性在 wy 处的标准像素高度 */
  humanPx(wy: number, heightMeters?: number): number;
  /** 远景空气透视雾化度 (0 = 近景清晰, 0.45 = 远山脚薄雾) */
  hazeAt(wy: number): number;
}

export function createPerspectiveProjector(w: number, h: number, cameraZoom = 1): PerspectiveProjector {
  // 基准参考尺寸：远景山脚保持微缩纵深，中近景充分舒展至前景平原，使手机竖屏下主角清晰生动且全部比例尺 1:1 锁定
  const baseSpan = Math.max(430, Math.min(w * 1.05, h * 1.12)) * cameraZoom;
  const pxPerMeter = (wy: number): number => {
    const t = Math.max(0.05, Math.min(1.30, (wy - 0.445) / (0.82 - 0.445)));
    // 远景山脚 (wy=0.47) 约 6.5px/m（千军远山感），近景舞台 (wy=0.78) 约 28~36px/m（人物眉目衣纹清晰）
    const curve = Math.pow(t, 1.38);
    return baseSpan * (0.009 + curve * 0.058);
  };
  return {
    w,
    h,
    pxPerMeter,
    humanPx: (wy: number, heightMeters = 1.72) => pxPerMeter(wy) * heightMeters,
    hazeAt: (wy: number) => Math.max(0, Math.min(0.46, (0.575 - wy) * 3.2)),
  };
}

export class DepthDrawQueue {
  private items: Array<{ wy: number; order: number; fn: () => void }> = [];
  private seq = 0;

  public push(wy: number, fn: () => void): void {
    this.items.push({ wy, order: this.seq++, fn });
  }

  public flush(): void {
    this.items.sort((a, b) => (a.wy !== b.wy ? a.wy - b.wy : a.order - b.order));
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].fn();
    }
    this.items.length = 0;
    this.seq = 0;
  }
}

export class ImmerseSpriteBank {
  private terrains = new Map<Ch33TerrainKey, HTMLImageElement>();
  private statics = new Map<Ch33StaticKey, HTMLImageElement>();
  private sheets = new Map<Ch33SheetKey, HTMLImageElement>();
  private goatSheetCache: HTMLCanvasElement | null = null;

  constructor() {
    (Object.keys(TERRAIN_PATHS) as Ch33TerrainKey[]).forEach((k) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = TERRAIN_PATHS[k];
      this.terrains.set(k, img);
    });
    (Object.keys(STATIC_PATHS) as Ch33StaticKey[]).forEach((k) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = STATIC_PATHS[k];
      this.statics.set(k, img);
    });
    (Object.keys(SHEET_SPECS) as Ch33SheetKey[]).forEach((k) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = SHEET_SPECS[k].path;
      this.sheets.set(k, img);
    });
  }

  private getGoatSheet(sheepImg: HTMLImageElement): CanvasImageSource {
    if (this.goatSheetCache) return this.goatSheetCache;
    const c = document.createElement('canvas');
    c.width = sheepImg.naturalWidth;
    c.height = sheepImg.naturalHeight;
    const gctx = c.getContext('2d');
    if (!gctx) return sheepImg;
    gctx.drawImage(sheepImg, 0, 0);
    gctx.globalCompositeOperation = 'source-atop';
    gctx.fillStyle = 'rgba(74, 48, 28, 0.56)';
    gctx.fillRect(0, 0, c.width, c.height);
    this.goatSheetCache = c;
    return c;
  }

  public getTerrain(key: Ch33TerrainKey): HTMLImageElement | null {
    const img = this.terrains.get(key);
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  public getStatic(key: Ch33StaticKey): HTMLImageElement | null {
    const img = this.statics.get(key);
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  public drawShadow(ctx: CanvasRenderingContext2D, cx: number, y: number, rx: number, alpha = 0.24): void {
    if (rx < 1.5 || alpha <= 0.01) return;
    ctx.save();
    ctx.fillStyle = `rgba(18, 13, 9, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, y, rx, Math.max(1.4, rx * 0.27), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  public drawStatic(
    ctx: CanvasRenderingContext2D,
    key: Ch33StaticKey,
    cx: number,
    bottomY: number,
    targetH: number,
    flipX = false,
    alpha = 1,
    withShadow = true
  ): boolean {
    const img = this.getStatic(key);
    if (!img || alpha <= 0.01 || targetH < 2) return false;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const drawW = targetH * aspect;
    if (withShadow) {
      this.drawShadow(ctx, cx, bottomY - targetH * 0.03, drawW * 0.30, 0.23 * alpha);
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(cx, bottomY);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW * 0.5, -targetH, drawW, targetH);
    ctx.restore();
    return true;
  }

  /**
   * 绘制带真实朝向与可选屈膝俯拜倾角的人物序列帧
   * @param faceRight true = 面朝东方（右），false = 面朝西方（左）
   * @param bowAmount 0..1 向前屈膝俯身行礼幅度（始终朝人物所面向的一侧俯身！）
   */
  public drawPerson(
    ctx: CanvasRenderingContext2D,
    key: Ch33SheetKey,
    row: number,
    col: number,
    cx: number,
    bottomY: number,
    targetH: number,
    faceRight: boolean,
    alpha = 1,
    bowAmount = 0
  ): boolean {
    const img = this.sheets.get(key);
    if (!img || !img.complete || img.naturalWidth <= 0 || alpha <= 0.01 || targetH < 3) return false;
    const spec = SHEET_SPECS[key];
    const cw = img.naturalWidth / spec.cols;
    const ch = img.naturalHeight / spec.rows;
    const safeRow = Math.max(0, Math.min(spec.rows - 1, row));
    const safeCol = ((Math.floor(col) % spec.cols) + spec.cols) % spec.cols;
    const drawW = targetH * (cw / Math.max(1, ch));
    const flipX = !faceRight;

    if (targetH >= 14) {
      this.drawShadow(ctx, cx, bottomY - targetH * 0.04, drawW * 0.24 * (1 + bowAmount * 0.25), 0.23 * alpha);
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(cx, bottomY);
    if (flipX) ctx.scale(-1, 1);
    if (bowAmount > 0.01) {
      // 在局部坐标系中人物永远面朝 +X（右侧），故正向旋转即向前俯身敬拜！
      ctx.translate(drawW * 0.08 * bowAmount, targetH * 0.06 * bowAmount);
      ctx.rotate(bowAmount * 0.46);
      ctx.scale(1, 1 - bowAmount * 0.18);
    }
    ctx.drawImage(img, safeCol * cw, safeRow * ch, cw, ch, -drawW * 0.5, -targetH, drawW, targetH);
    ctx.restore();
    return true;
  }

  /**
   * 雅各俯伏在地特写（自动对齐站姿体量 0.58× 并翻转使头手严格朝向面朝方向）
   */
  public drawJacobBow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    bottomY: number,
    standingPersonH: number,
    faceRight: boolean,
    alpha = 1
  ): void {
    // jacob_bow.webp 原图头朝左，因此面朝右（东方以扫）时必须 flipX = true！
    this.drawStatic(ctx, 'jacob_bow', cx, bottomY + standingPersonH * 0.04, standingPersonH * 0.58, faceRight, alpha, true);
  }

  /**
   * 绘制真实比例与平稳步态的牲畜（含山羊暗褐染色、小羊羔、驼驹、牛犊、驴驹）
   */
  public drawLivestock(
    ctx: CanvasRenderingContext2D,
    species: 'sheep' | 'goat' | 'camel' | 'donkey' | 'cattle',
    cx: number,
    bottomY: number,
    pxPerMeter: number,
    faceRight: boolean,
    moving: boolean,
    awayBackView: boolean,
    timeSec: number,
    seed: number,
    scaleFactor = 1,
    alpha = 1
  ): void {
    if (alpha <= 0.01) return;
    const flipX = !faceRight;

    if (species === 'cattle') {
      const targetH = pxPerMeter * 1.44 * scaleFactor;
      const frame2 = Math.floor(timeSec * (moving ? 4.2 : 1.1) + seed) % 2 === 1;
      const key: Ch33StaticKey = moving
        ? frame2 ? 'cattle_walk2' : 'cattle_walk1'
        : frame2 ? 'cattle_graze2' : 'cattle_graze1';
      this.drawStatic(ctx, key, cx, bottomY, targetH, flipX, alpha, targetH >= 12);
      return;
    }

    const meters =
      species === 'camel' ? 2.06 :
      species === 'donkey' ? 1.20 :
      0.86; // sheep & goat
    const targetH = pxPerMeter * meters * scaleFactor;
    const sheetKey: Ch33SheetKey = species === 'goat' ? 'sheep' : species;
    const img = this.sheets.get(sheetKey);
    if (!img || !img.complete || img.naturalWidth <= 0 || targetH < 2.5) return;

    const spec = SHEET_SPECS[sheetKey];
    const cw = img.naturalWidth / spec.cols;
    const ch = img.naturalHeight / spec.rows;
    let row = 0;
    let col = 1;

    if (sheetKey === 'sheep') {
      if (moving) {
        row = awayBackView ? 2 : 1;
        // 严格锁定第 1、3 列四蹄着地平缓迈步帧（剔除 0、2 列跳跃帧）
        col = (Math.floor(timeSec * 4.4 + seed) % 2) === 0 ? 1 : 3;
      } else {
        row = awayBackView ? 3 : 0;
        const grazeCols = [1, 2, 3, 2];
        col = grazeCols[Math.floor(timeSec * 1.3 + seed) % 4];
      }
    } else {
      row = moving ? (awayBackView ? 2 : 1) : (awayBackView ? 3 : 0);
      col = Math.floor(timeSec * (moving ? 4.2 : 1.2) + seed) % 4;
    }

    const drawW = targetH * (cw / Math.max(1, ch));
    if (targetH >= 10) {
      this.drawShadow(ctx, cx, bottomY - targetH * 0.05, drawW * 0.28, 0.21 * alpha);
    }

    const sourceImg: CanvasImageSource = species === 'goat' ? this.getGoatSheet(img) : img;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(cx, bottomY);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(sourceImg, col * cw, row * ch, cw, ch, -drawW * 0.5, -targetH, drawW, targetH);
    ctx.restore();
  }
}

export function drawValleyBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  w: number,
  h: number,
  panX: number,
  zoom: number,
  focalY = 0.46,
  alpha = 1
): void {
  if (!img || alpha <= 0.01) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const maxShiftX = Math.max(0, dw - w);
  const dx = -maxShiftX * Math.max(0, Math.min(1, panX));
  const dy = (h - dh) * focalY;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}
