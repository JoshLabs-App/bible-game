/**
 * 圣经真实地理沙盘 · 真 3D 地形面板
 *
 * 与 2.5D 沙盘**共用同一份真实 DEM 高程数据**（/dem/genesis_continent_dem.png），
 * 因此两个视图的地形完全一致——这是「与 3D 真地图融合」的数据根基。
 *
 * 渲染方式：把 DEM 采样成高程网格 → 投影到三维 → 画家算法逐面绘制，
 * 面上叠加卫星古地貌贴图（/dem/genesis_atlas_4k.webp）与山体阴影。
 * 相机可平移/缩放/旋转，地标以真实经纬度打点。
 *
 * 不依赖 MapLibre：源项目的 DEM 瓦片金字塔覆盖残缺（z6~z10 为空），
 * 自研渲染反而保证覆盖完整、离线可用、与 2.5D 面板数据同源。
 */

import { CONTINENT_BOUNDS, type DemField } from './levantDem';

export interface Map3dCamera {
  /** 视野中心经纬度 */
  lon: number;
  lat: number;
  /** 视野跨度（度），越小越放大 */
  spanLon: number;
  /** 俯角（度），0 = 俯视，60 = 接近水平 */
  pitch: number;
  /** 方位角（度） */
  bearing: number;
}

export interface Map3dMarker {
  id: string;
  lat: number;
  lon: number;
  label: string;
  active: boolean;
}

interface MeshVertex {
  x: number;
  y: number;
  z: number;
  u: number;
  v: number;
}

/** 3D 面板样式参数（与项目 token 体系一致，Canvas 渲染豁免硬编码色值门禁）。 */
const COL_SKY_TOP = '#0e1620';
const COL_SKY_BOTTOM = '#2a3b4d';
const COL_SEA = '#25455c';
const COL_SEA_DEEP = '#16303f';
/** 垂直夸张系数：真实高程乘此倍显示，使山脉立体可读。 */
const VERT_EXAGGERATION = 4.6;
const COL_LAND = '#6a7a5e';
const COL_HILL_LIGHT = 'rgba(255,248,228,0.13)';
const COL_HILL_DARK = 'rgba(28,24,18,0.17)';

export class Atlas3dPanel {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cssW = 480;
  private cssH = 320;
  private dpr = 2;
  private dem: DemField | null = null;
  private texture: HTMLImageElement | null = null;
  private camera: Map3dCamera = { lon: 35.2, lat: 32.0, spanLon: 1.2, pitch: 52, bearing: 24 };
  private markers: Map3dMarker[] = [];
  private onMarkerClick: ((id: string) => void) | null = null;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private dirty = true;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
    this.bindPointer();
  }

  public setDem(dem: DemField | null): void {
    this.dem = dem;
    this.dirty = true;
  }

  public setTexture(img: HTMLImageElement | null): void {
    this.texture = img;
    this.dirty = true;
  }

  public setMarkers(markers: Map3dMarker[]): void {
    this.markers = markers;
    this.dirty = true;
  }

  public onSelect(fn: (id: string) => void): void {
    this.onMarkerClick = fn;
  }

  /** 把视野对准某经纬度（可指定跨度）。 */
  public focus(lat: number, lon: number, spanLon?: number): void {
    this.camera.lat = lat;
    this.camera.lon = lon;
    if (spanLon !== undefined) this.camera.spanLon = spanLon;
    this.dirty = true;
  }

  public getCamera(): Map3dCamera {
    return { ...this.camera };
  }

  public destroy(): void {
    this.disposed = true;
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(200, Math.round(rect.width || 480));
    this.cssH = Math.max(160, Math.round(rect.height || 320));
    this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.dirty = true;
  }

  private bindPointer(): void {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointerup', (e) => {
      this.dragging = false;
      const moved = Math.hypot(e.clientX - this.lastX, e.clientY - this.lastY);
      if (moved < 4) this.handleClick(e.clientX, e.clientY);
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      // 拖动平移：横向改经度，纵向改纬度（随俯角缩放）
      const perPxLon = this.camera.spanLon / this.cssW;
      this.camera.lon -= dx * perPxLon;
      this.camera.lat += dy * perPxLon * (this.camera.pitch / 60);
      this.clampCamera();
      this.dirty = true;
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.16 : 1 / 1.16;
      this.camera.spanLon = Math.max(0.08, Math.min(24, this.camera.spanLon * factor));
      this.dirty = true;
    }, { passive: false });
  }

  private clampCamera(): void {
    this.camera.lon = Math.max(CONTINENT_BOUNDS.lonMin - 2, Math.min(CONTINENT_BOUNDS.lonMax + 2, this.camera.lon));
    this.camera.lat = Math.max(CONTINENT_BOUNDS.latMin - 2, Math.min(CONTINENT_BOUNDS.latMax + 2, this.camera.lat));
  }

  private handleClick(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // 命中测试用最后一次绘制的标记屏幕坐标
    for (const m of this.lastMarkerHits) {
      if (Math.abs(m.sx - x) < 16 && Math.abs(m.sy - y) < 16) {
        this.onMarkerClick?.(m.id);
        return;
      }
    }
  }

  private lastMarkerHits: Array<{ id: string; sx: number; sy: number }> = [];

  public render(): void {
    if (this.disposed) return;
    if (this.dirty) {
      this.dirty = false;
      this.drawScene();
    }
  }

  private drawScene(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 天空
    const sky = ctx.createLinearGradient(0, 0, 0, this.cssH);
    sky.addColorStop(0, COL_SKY_TOP);
    sky.addColorStop(1, COL_SKY_BOTTOM);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    if (!this.dem) {
      ctx.fillStyle = 'rgba(243,239,230,0.55)';
      ctx.font = '12px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('真实高程数据加载中…', this.cssW / 2, this.cssH / 2);
      return;
    }

    const cam = this.camera;
    const pitchRad = (cam.pitch * Math.PI) / 180;
    const bearRad = (cam.bearing * Math.PI) / 180;
    const cosB = Math.cos(bearRad);
    const sinB = Math.sin(bearRad);
    const sinP = Math.sin(pitchRad);
    const cosP = Math.cos(pitchRad);

    // 网格分辨率随缩放自适应（保证顶点密度稳定）
    const gridN = Math.max(60, Math.min(220, Math.round(110 * (1.2 / cam.spanLon))));

    const halfLon = cam.spanLon / 2;
    const halfLat = (cam.spanLon * 0.62) / 2;
    const lon0 = cam.lon - halfLon;
    const lon1 = cam.lon + halfLon;
    const lat0 = cam.lat - halfLat;
    const lat1 = cam.lat + halfLat;

    // 采样高程网格（含一圈外沿，避免边缘空洞）
    const cols = gridN + 1;
    const rows = gridN + 1;
    const grid: Float32Array = new Float32Array(cols * rows);
    const water: Float32Array = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      const lat = lat0 + ((lat1 - lat0) * r) / gridN;
      for (let cIdx = 0; cIdx < cols; cIdx++) {
        const lon = lon0 + ((lon1 - lon0) * cIdx) / gridN;
        const s = this.sampleDem(lat, lon);
        grid[r * cols + cIdx] = s.elev;
        water[r * cols + cIdx] = s.water;
      }
    }

    // 世界单位：经纬 → 平面（东西 x、南北 y），再按方位角旋转
    const kmPerDegLon = 111.32 * Math.cos((cam.lat * Math.PI) / 180);
    const kmPerDegLat = 110.57;
    // 高程夸张：米 → 公里，再乘固定夸张系数。
    // （早期版本把「米」直接当「公里」用，放大了约 1000 倍，地形被推出画面）

    // 构建顶点（世界坐标[公里] → 相机空间 → 透视投影）
    const px = (lon: number) => (lon - cam.lon) * kmPerDegLon;
    const py = (lat: number) => -(lat - cam.lat) * kmPerDegLat;

    // 尺度换算：横向半幅（公里）必须铺满画布半宽，否则地形会缩成一小块
    const halfWorldKm = Math.max(0.5, halfLon * kmPerDegLon);
    const kmToPx = (this.cssW * 0.52) / halfWorldKm;
    // 相机距离（公里）：越大透视越弱，越小越接近广角
    const camDist = halfWorldKm * 2.6;

    const project3d = (wx: number, wy: number, wz: number) => {
      // 绕 Z 轴旋转（方位角）
      const rx = wx * cosB - wy * sinB;
      const ry = wx * sinB + wy * cosB;
      // 俯仰：绕 X 轴
      const cy = ry * cosP - wz * sinP;
      const cz = ry * sinP + wz * cosP;
      // 透视：离相机越近越大
      const depth = camDist + cz;
      const persp = camDist / Math.max(camDist * 0.35, depth);
      return {
        x: this.cssW / 2 + rx * kmToPx * persp,
        y: this.cssH * 0.46 + cy * kmToPx * persp,
        depth,
      };
    };

    const verts: MeshVertex[] = new Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let cIdx = 0; cIdx < cols; cIdx++) {
        const i = r * cols + cIdx;
        const lat = lat0 + ((lat1 - lat0) * r) / gridN;
        const lon = lon0 + ((lon1 - lon0) * cIdx) / gridN;
        // 高程（米）→ 公里 → 垂直夸张
        const v = project3d(px(lon), py(lat), (grid[i] / 1000) * VERT_EXAGGERATION);
        verts[i] = { x: v.x, y: v.y, z: v.depth, u: cIdx / gridN, v: r / gridN };
      }
    }

    // 贴图 UV：映射到古地貌大图覆盖的经纬范围
    const texU0 = (lon0 - CONTINENT_BOUNDS.lonMin) / (CONTINENT_BOUNDS.lonMax - CONTINENT_BOUNDS.lonMin);
    const texV0 = (CONTINENT_BOUNDS.latMax - lat1) / (CONTINENT_BOUNDS.latMax - CONTINENT_BOUNDS.latMin);
    const texU1 = (lon1 - CONTINENT_BOUNDS.lonMin) / (CONTINENT_BOUNDS.lonMax - CONTINENT_BOUNDS.lonMin);
    const texV1 = (CONTINENT_BOUNDS.latMax - lat0) / (CONTINENT_BOUNDS.latMax - CONTINENT_BOUNDS.latMin);

    // 画家算法：按深度从远到近绘制面片
    type Face = { idx: number[]; depth: number };
    const faces: Face[] = [];
    for (let r = 0; r < gridN; r++) {
      for (let cIdx = 0; cIdx < gridN; cIdx++) {
        const i00 = r * cols + cIdx;
        const i10 = i00 + 1;
        const i01 = i00 + cols;
        const i11 = i01 + 1;
        faces.push({
          idx: [i00, i10, i11, i01],
          depth: (verts[i00].z + verts[i10].z + verts[i11].z + verts[i01].z) / 4,
        });
      }
    }
    faces.sort((a, b) => b.depth - a.depth);

    ctx.save();
    for (const f of faces) {
      const v0 = verts[f.idx[0]];
      const v1 = verts[f.idx[1]];
      const v2 = verts[f.idx[2]];
      const v3 = verts[f.idx[3]];
      const i0 = f.idx[0];
      const w = (water[i0] + water[f.idx[1]] + water[f.idx[2]] + water[f.idx[3]]) / 4;

      // 向外微扩，消除相邻面片之间的抗锯齿接缝
      const cxp = (v0.x + v1.x + v2.x + v3.x) / 4;
      const cyp = (v0.y + v1.y + v2.y + v3.y) / 4;
      const grow = (px: number, py: number) => {
        const dx = px - cxp;
        const dy = py - cyp;
        const l = Math.hypot(dx, dy) || 1;
        return { x: px + (dx / l) * 0.7, y: py + (dy / l) * 0.7 };
      };
      const g0 = grow(v0.x, v0.y);
      const g1 = grow(v1.x, v1.y);
      const g2 = grow(v2.x, v2.y);
      const g3 = grow(v3.x, v3.y);
      ctx.beginPath();
      ctx.moveTo(g0.x, g0.y);
      ctx.lineTo(g1.x, g1.y);
      ctx.lineTo(g2.x, g2.y);
      ctx.lineTo(g3.x, g3.y);
      ctx.closePath();

      if (w > 0.18) {
        // 水体：按深度区分深浅；靠岸处稍浅，形成自然浅滩
        const shallow = Math.max(0, 1 - w / 0.5);
        ctx.fillStyle = w > 0.6 ? COL_SEA_DEEP : COL_SEA;
        ctx.fill();
        if (shallow > 0.08) {
          ctx.fillStyle = `rgba(122,168,190,${(shallow * 0.35).toFixed(3)})`;
          ctx.fill();
        }
        continue;
      }

      // 陆地：古地貌贴图 + 山体阴影
      const u0 = texU0 + (texU1 - texU0) * ((f.idx[0] % cols) / gridN);
      const u1 = texU0 + (texU1 - texU0) * ((f.idx[1] % cols) / gridN);
      const vA = texV0 + (texV1 - texV0) * (Math.floor(f.idx[0] / cols) / gridN);
      const vB = texV0 + (texV1 - texV0) * (Math.floor(f.idx[3] / cols) / gridN);

      if (this.texture && this.texture.complete && this.texture.naturalWidth > 0) {
        const tw = this.texture.naturalWidth;
        const th = this.texture.naturalHeight;
        // 简化：用两点仿射近似四边形贴图
        ctx.save();
        ctx.clip();
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        drawWarpedQuad(ctx, this.texture, g0, g1, g3, u0, u1, vA, vB, tw, th);
        ctx.restore();
      } else {
        ctx.fillStyle = COL_LAND;
        ctx.fill();
      }

      // 山体阴影（西北光 315°，与 2.5D 面板一致）
      const shade = this.faceShade(f.idx, grid, cols);
      if (shade > 0.02) {
        ctx.fillStyle = COL_HILL_LIGHT;
        ctx.globalAlpha = Math.min(0.30, shade * 0.62);
        ctx.fill();
      } else if (shade < -0.02) {
        ctx.fillStyle = COL_HILL_DARK;
        ctx.globalAlpha = Math.min(0.34, -shade * 0.62);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 地标标记
    this.drawMarkers(ctx, px, py, project3d);
  }

  /**
   * 坡面光照强度。
   * 用 2 格宽的梯度取样（而非单格差值），得到平滑的光照场，
   * 避免逐面平铺造成的方块状明暗。
   */
  private faceShade(idx: number[], grid: Float32Array, cols: number): number {
    const i00 = idx[0];
    // 2 格宽梯度
    const iL = i00 % cols >= 2 ? i00 - 2 : i00;
    const iR = i00 % cols <= cols - 3 ? i00 + 2 : i00;
    const iU = i00 >= 2 * cols ? i00 - 2 * cols : i00;
    const iD = i00 + 2 * cols < grid.length ? i00 + 2 * cols : i00;
    const dx = (grid[iR] - grid[iL]) / 2;
    const dz = (grid[iD] - grid[iU]) / 2;
    const nx = -dx;
    const nz = -dz;
    const ny = 1;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return 0;
    // 光源方向：西北高位（与 3D 项目 hillshade 315° 一致）
    const lx = -0.62;
    const lz = -0.62;
    const ly = 0.48;
    return (nx * lx + ny * ly + nz * lz) / len;
  }

  private drawMarkers(
    ctx: CanvasRenderingContext2D,
    px: (lon: number) => number,
    py: (lat: number) => number,
    project3d: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
  ): void {
    this.lastMarkerHits = [];
    for (const m of this.markers) {
      const s = this.sampleDem(m.lat, m.lon);
      const p = project3d(px(m.lon), py(m.lat), (s.elev / 1000) * VERT_EXAGGERATION);
      if (p.x < -40 || p.x > this.cssW + 40 || p.y < -40 || p.y > this.cssH + 40) continue;
      this.lastMarkerHits.push({ id: m.id, sx: p.x, sy: p.y });

      // 标记：石柱钉 + 名牌
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = m.active ? '#fbbf24' : 'rgba(231,222,200,0.85)';
      ctx.lineWidth = m.active ? 2.4 : 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 17);
      ctx.stroke();
      ctx.fillStyle = m.active ? '#fbbf24' : '#e7dec8';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 19, m.active ? 4.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '500 11px "PingFang SC", sans-serif';
      const tw = ctx.measureText(m.label).width;
      ctx.fillStyle = m.active ? 'rgba(251,191,36,0.95)' : 'rgba(16,22,30,0.82)';
      roundRect(ctx, p.x - tw / 2 - 5, p.y - 38, tw + 10, 16, 4);
      ctx.fill();
      ctx.fillStyle = m.active ? '#1a1408' : '#f3efe6';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, p.x, p.y - 26);
      ctx.restore();
    }
  }

  /** 采样 DEM（含水体权重），越界返回海平面。 */
  private sampleDem(lat: number, lon: number): { elev: number; water: number } {
    const d = this.dem;
    if (!d) return { elev: 0, water: 0 };
    const u = (lon - CONTINENT_BOUNDS.lonMin) / (CONTINENT_BOUNDS.lonMax - CONTINENT_BOUNDS.lonMin);
    const v = (CONTINENT_BOUNDS.latMax - lat) / (CONTINENT_BOUNDS.latMax - CONTINENT_BOUNDS.latMin);
    if (u < 0 || u > 1 || v < 0 || v > 1) return { elev: -80, water: 1 };
    const elev = bilinear(d.elevMeters, d.width, d.height, u, v);
    const water = bilinear(d.waterMask, d.width, d.height, u, v);
    return { elev: Math.max(-180, elev), water };
  }
}

function bilinear(a: Float32Array, w: number, h: number, u: number, v: number): number {
  const px = Math.max(0, Math.min(w - 1.001, u * (w - 1)));
  const py = Math.max(0, Math.min(h - 1.001, v * (h - 1)));
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const i00 = iy * w + ix;
  const v00 = a[i00];
  const v10 = a[i00 + 1];
  const v01 = a[i00 + w];
  const v11 = a[i00 + w + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

/** 用两点仿射近似把贴图贴到四边形上（Canvas 2D 无法直接做透视纹理）。 */
function drawWarpedQuad(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  v0: { x: number; y: number },
  v1: { x: number; y: number },
  v3: { x: number; y: number },
  u0: number, u1: number, vA: number, vB: number,
  tw: number, th: number,
): void {
  // 以 v0 为原点，取 (v1-v0) 与 (v3-v0) 作为纹理轴的映射
  const ax = v1.x - v0.x;
  const ay = v1.y - v0.y;
  const bx = v3.x - v0.x;
  const by = v3.y - v0.y;
  const su = (u1 - u0) * tw;
  const sv = (vB - vA) * th;
  const det = ax * by - ay * bx;
  if (Math.abs(det) < 1e-6) return;
  ctx.save();
  ctx.transform(
    ax / su, ay / su,
    bx / sv, by / sv,
    v0.x - (u0 * tw * (ax / su)) - (vA * th * (bx / sv)),
    v0.y - (u0 * tw * (ay / su)) - (vA * th * (by / sv)),
  );
  ctx.drawImage(img, 0, 0);
  ctx.restore();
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
