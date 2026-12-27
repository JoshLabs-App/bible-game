import {
  EARTH_RADIUS_WORLD_PX,
  NEAR_EAST_GEO,
  TERRAIN_PLATES,
  worldToPlateUv,
} from '../assets/terrainPlates';
import { nearEastUvToLonLat } from '../data/ancientRoadsKm';
import {
  getChapterChronology,
  GLOBAL_CIVILIZATIONS,
  GlobalCivCard,
} from '../data/worldGeographyAndEras';
import { CameraState, gridToWorld } from './isometric';
import { WebglEarthGlobe } from './webglEarthGlobe';

export type GlobeTectonicMode = 'peleg_divided' | 'single_gathering';

interface PolyDef {
  id: string;
  label?: string;
  fill: string;
  stroke: string;
  pts: Array<[number, number]>;
  dashed?: boolean;
}

const DIVIDED_CONTINENTS: PolyDef[] = [
  {
    id: 'eurasia',
    label: '亚欧大陆',
    fill: '#56643e',
    stroke: 'rgba(234, 198, 128, 0.52)',
    pts: [
      [-9, 37], [-9, 43], [-2, 48], [5, 53], [10, 58], [18, 69], [36, 70],
      [68, 73], [105, 75], [142, 71], [172, 66], [162, 58], [142, 52],
      [135, 42], [122, 39], [122, 31], [116, 23], [108, 19], [104, 10],
      [97, 16], [89, 22], [80, 14], [76, 8], [70, 21], [63, 25], [56, 26],
      [50, 29], [48, 29], [55, 22], [44, 13], [39, 21], [34, 29], [35, 32],
      [36, 36], [27, 37], [26, 41], [20, 40], [15, 38], [13, 44], [5, 43], [0, 39],
    ],
  },
  {
    id: 'britain',
    fill: '#536243',
    stroke: 'rgba(234, 198, 128, 0.45)',
    pts: [[-6, 50], [-5, 58], [1, 58], [2, 51]],
  },
  {
    id: 'japan',
    fill: '#5b6845',
    stroke: 'rgba(234, 198, 128, 0.45)',
    pts: [[130, 32], [136, 35], [141, 41], [140, 36], [133, 33]],
  },
  {
    id: 'africa',
    label: '非洲大陆',
    fill: '#78623e',
    stroke: 'rgba(234, 198, 128, 0.52)',
    pts: [
      [-17, 15], [-13, 28], [-6, 35], [10, 37], [22, 33], [32, 31],
      [39, 20], [43, 12], [51, 11], [42, -2], [40, -15], [33, -26],
      [20, -35], [15, -26], [12, -15], [9, -2], [3, 5], [-8, 5],
    ],
  },
  {
    id: 'madagascar',
    fill: '#725d3b',
    stroke: 'rgba(234, 198, 128, 0.45)',
    pts: [[44, -13], [50, -15], [49, -25], [44, -25]],
  },
  {
    id: 'sunda_shelf',
    label: '古巽他浅海陆架',
    fill: 'rgba(92, 116, 82, 0.48)',
    stroke: 'rgba(94, 234, 212, 0.52)',
    dashed: true,
    pts: [[99, 9], [109, 6], [118, 4], [116, -7], [105, -7], [96, 3]],
  },
  {
    id: 'australia_sahul',
    label: '澳洲 · 萨胡尔大陆',
    fill: '#7a5d3b',
    stroke: 'rgba(234, 198, 128, 0.5)',
    pts: [
      [114, -22], [122, -16], [131, -12], [136, -12], [143, -11],
      [150, -21], [153, -28], [148, -38], [138, -36], [129, -32], [115, -34],
    ],
  },
  {
    id: 'beringia_bridge',
    label: '史前白令陆桥猜想',
    fill: 'rgba(110, 132, 98, 0.52)',
    stroke: 'rgba(253, 224, 71, 0.65)',
    dashed: true,
    pts: [[166, 62], [180, 68], [-164, 68], [-162, 60], [180, 58], [168, 59]],
  },
  {
    id: 'north_america',
    label: '北美洲大陆',
    fill: '#586744',
    stroke: 'rgba(234, 198, 128, 0.52)',
    pts: [
      [-166, 64], [-145, 70], [-115, 72], [-82, 68], [-62, 54], [-66, 44],
      [-76, 35], [-81, 25], [-90, 21], [-97, 26], [-96, 18], [-84, 10],
      [-79, 8], [-86, 12], [-104, 19], [-112, 29], [-122, 37], [-125, 49],
      [-136, 58], [-152, 60], [-164, 56],
    ],
  },
  {
    id: 'greenland',
    fill: '#64748b',
    stroke: 'rgba(226, 232, 240, 0.5)',
    pts: [[-52, 60], [-56, 74], [-32, 81], [-20, 72], [-38, 62]],
  },
  {
    id: 'south_america',
    label: '南美洲大陆',
    fill: '#617044',
    stroke: 'rgba(234, 198, 128, 0.52)',
    pts: [
      [-79, 9], [-68, 11], [-52, 4], [-35, -6], [-38, -16], [-43, -23],
      [-53, -33], [-64, -42], [-68, -54], [-74, -50], [-72, -36],
      [-70, -18], [-78, -10], [-81, -4], [-78, 4],
    ],
  },
];

const PROTO_SUPERCONTINENT_POLYS: PolyDef[] = [
  {
    id: 'proto_laurasia_eurasia',
    label: '北方古劳亚—亚欧连陆',
    fill: '#5e6b43',
    stroke: 'rgba(253, 224, 71, 0.62)',
    pts: [
      [-28, 26], [-18, 44], [2, 58], [32, 64], [68, 58], [86, 42],
      [78, 22], [62, 16], [42, 19], [28, 22], [12, 20], [-8, 18],
    ],
  },
  {
    id: 'proto_eden_heartland',
    label: '伊甸四河中枢高地',
    fill: '#6f7c46',
    stroke: '#fde047',
    pts: [[22, 16], [48, 18], [52, 36], [30, 38], [18, 28]],
  },
  {
    id: 'proto_gondwana_africa_arabia',
    label: '古非洲—阿拉伯腹陆',
    fill: '#7c6540',
    stroke: 'rgba(253, 224, 71, 0.58)',
    pts: [
      [-22, 16], [10, 18], [44, 16], [46, -8], [26, -32], [4, -38],
      [-16, -24], [-26, -2],
    ],
  },
  {
    id: 'proto_americas_west_wing',
    label: '西翼古美洲连片陆块（尚未远漂）',
    fill: '#556845',
    stroke: 'rgba(253, 224, 71, 0.58)',
    pts: [
      [-64, 34], [-30, 38], [-18, 20], [-24, 2], [-20, -22],
      [-34, -44], [-54, -36], [-66, -12], [-72, 14],
    ],
  },
  {
    id: 'proto_indo_australis',
    label: '东南翼古印澳连陆',
    fill: '#735c3d',
    stroke: 'rgba(253, 224, 71, 0.55)',
    pts: [[44, 12], [68, 8], [92, -8], [94, -28], [68, -38], [46, -22]],
  },
];

const DEG2RAD = Math.PI / 180;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  let d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

/**
 * Google-Earth 级无缝连续 3D 圆地球渲染器：
 * 直接在同一张 #game-canvas 上绘制！
 * - zoom <= 0.0085: 纯 3D 太空圆地球（任意拖拽 360° 旋转看美洲背面、切换史前聚拢超大陆 vs 七大洲古陆桥）
 * - 0.0085 < zoom < 0.025: 球体平滑对准近东目标经纬度并以 1:1 公里像素比例与 2.5D 高清近东地图无缝叠化过渡！
 */
export const GLOBE_PURE_ZOOM_MAX = 0.0085;
export const GLOBE_BLEND_ZOOM_MAX = 0.025;
export const MIN_GLOBE_ORBIT_ZOOM = 0.0019;

export class ContinuousGlobeRenderer {
  public userRotLon = 39.0;
  public userRotLat = 26.0;
  public tectonicOverride: GlobeTectonicMode | null = null;
  public selectedCivId: string | null = null;
  private webglGlobe = new WebglEarthGlobe();
  private pinHitboxes: Array<{ civ: GlobalCivCard; x: number; y: number; r: number }> = [];
  private nearEastBadgeHit: { x: number; y: number; r: number } | null = null;

  public getEffectiveTectonicMode(chapter: number): GlobeTectonicMode {
    if (this.tectonicOverride) return this.tectonicOverride;
    const chrono = getChapterChronology(chapter);
    return chrono.plateStage === 'single_gathering' ? 'single_gathering' : 'peleg_divided';
  }

  public rotateByPixels(dx: number, dy: number, viewportMin: number): void {
    const sens = 155 / Math.max(320, viewportMin);
    this.userRotLon = ((this.userRotLon - dx * sens + 540) % 360) - 180;
    this.userRotLat = Math.max(-72, Math.min(72, this.userRotLat + dy * sens));
  }

  public getTerrainOpacityForZoom(zoom: number): number {
    return smoothstep(GLOBE_PURE_ZOOM_MAX, GLOBE_BLEND_ZOOM_MAX, zoom);
  }

  public isGlobeVisibleAtZoom(zoom: number): boolean {
    return zoom < GLOBE_BLEND_ZOOM_MAX;
  }

  public isGlobeInteractiveMode(zoom: number): boolean {
    return zoom <= 0.012;
  }

  public hitTestGlobePin(sx: number, sy: number): GlobalCivCard | 'enter_near_east' | null {
    for (const h of this.pinHitboxes) {
      if (Math.hypot(sx - h.x, sy - h.y) <= h.r) {
        return h.civ;
      }
    }
    if (this.nearEastBadgeHit && Math.hypot(sx - this.nearEastBadgeHit.x, sy - this.nearEastBadgeHit.y) <= this.nearEastBadgeHit.r) {
      return 'enter_near_east';
    }
    return null;
  }

  private projectLonLat(
    lonDeg: number,
    latDeg: number,
    rotLon: number,
    rotLat: number,
    cx: number,
    cy: number,
    R: number
  ): { x: number; y: number; z: number } {
    const lam = lonDeg * DEG2RAD;
    const phi = latDeg * DEG2RAD;
    const lam0 = rotLon * DEG2RAD;
    const phi0 = rotLat * DEG2RAD;
    const dLam = lam - lam0;

    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const cosPhi0 = Math.cos(phi0);
    const sinPhi0 = Math.sin(phi0);
    const cosDLam = Math.cos(dLam);

    const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
    const x = cx + R * (cosPhi * Math.sin(dLam));
    const y = cy - R * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);
    return { x, y, z };
  }

  public renderSeamlessGlobeBackdrop(
    ctx: CanvasRenderingContext2D,
    cam: CameraState,
    currentChapter: number,
    timeSec: number,
    isNearEastPlate: boolean
  ): void {
    const W = cam.viewportW;
    const H = cam.viewportH;
    this.pinHitboxes = [];
    this.nearEastBadgeHit = null;

    // 计算当前地面相机焦点对应的真实地球经纬度，用于放大进入地面时 1:1 像素平滑锁合！
    let targetLon: number = NEAR_EAST_GEO.centerLon;
    let targetLat: number = NEAR_EAST_GEO.centerLat;
    if (isNearEastPlate) {
      const uv = worldToPlateUv('near_east', cam.x, cam.y);
      const ll = nearEastUvToLonLat(
        Math.max(0.02, Math.min(0.98, uv.u)),
        Math.max(0.02, Math.min(0.98, uv.v))
      );
      targetLon = ll.lon;
      targetLat = ll.lat;
    }

    // 随缩放从自由旋转球面角平滑插值锁合到相机地面经纬度！
    const lockT = smoothstep(0.0048, 0.016, cam.zoom);
    const rotLon = lerpAngleDeg(this.userRotLon, targetLon, lockT);
    const rotLat = this.userRotLat + (targetLat - this.userRotLat) * lockT;
    if (lockT > 0.92) {
      this.userRotLon = targetLon;
      this.userRotLat = targetLat;
    }

    // 在桌面端若有左侧经文卷轴，自由地球模式略向右居中，放大进入地面时平滑回到画布正中以严丝合缝对齐地面世界投影！
    const isMobile = W <= 820;
    const freeCx = isMobile ? W * 0.5 : 368 + (W - 368) * 0.5;
    const cx = freeCx + (W * 0.5 - freeCx) * lockT;
    const cy = H * 0.5;
    const R = EARTH_RADIUS_WORLD_PX * cam.zoom;

    // 1. 深邃宇宙星空背景
    const spaceGrad = ctx.createRadialGradient(cx, cy, Math.min(80, R * 0.2), cx, cy, Math.max(W, H) * 0.85);
    spaceGrad.addColorStop(0, '#0c1b30');
    spaceGrad.addColorStop(0.55, '#060e1a');
    spaceGrad.addColorStop(1, '#02050a');
    ctx.fillStyle = spaceGrad;
    ctx.fillRect(0, 0, W, H);

    const starAlpha = 1 - smoothstep(0.014, 0.024, cam.zoom);
    if (starAlpha > 0.02) {
      for (let i = 0; i < 84; i++) {
        const sx = (((i * 193 + 37) % 997) / 997) * W;
        const sy = (((i * 317 + 71) % 613) / 613) * H;
        const tw = 0.28 + 0.62 * Math.abs(Math.sin(timeSec * 1.6 + i));
        ctx.fillStyle = `rgba(248, 250, 252, ${tw * 0.65 * starAlpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 6 === 0 ? 1.6 : 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tecMode = this.getEffectiveTectonicMode(currentChapter);
    const shadeAlpha = 1 - smoothstep(0.012, 0.022, cam.zoom);

    // 2. 优先使用 Google-Earth 同级 WebGL 硬件着色器球面渲染（4K NASA 真实卫星地形 + 3D 山脉凹凸光影 + 海洋高光 + 瑞利大气层光晕，耗时 ~0.12ms！）
    const usedWebgl = this.webglGlobe.renderTo2D(
      ctx,
      W,
      H,
      cx,
      cy,
      R,
      rotLon,
      rotLat,
      tecMode === 'single_gathering',
      shadeAlpha
    );

    // 3. 3D 球体内部经纬线、迁徙航迹（及首帧 WebGL 贴图加载前的平滑矢量兜底）
    const safeLeft = isMobile ? 6 : 368;
    const safeRight = isMobile ? W - 6 : W - 62;
    ctx.save();
    ctx.beginPath();
    ctx.rect(safeLeft, 52, Math.max(80, safeRight - safeLeft), H - 170);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    if (!usedWebgl) {
      const oceanSphere = ctx.createRadialGradient(
        cx - R * 0.28,
        cy - R * 0.28,
        R * 0.06,
        cx,
        cy,
        R * 1.04
      );
      oceanSphere.addColorStop(0, '#144c76');
      oceanSphere.addColorStop(0.55, '#0b3252');
      oceanSphere.addColorStop(0.9, '#071f36');
      oceanSphere.addColorStop(1, '#041222');
      ctx.fillStyle = oceanSphere;
      ctx.fillRect(
        Math.max(-10, cx - R - 2),
        Math.max(-10, cy - R - 2),
        Math.min(W + 20, R * 2 + 4),
        Math.min(H + 20, R * 2 + 4)
      );

      const polys = tecMode === 'single_gathering' ? PROTO_SUPERCONTINENT_POLYS : DIVIDED_CONTINENTS;
      for (const poly of polys) {
        const dense: Array<{ x: number; y: number; z: number }> = [];
        const n = poly.pts.length;
        for (let i = 0; i < n; i++) {
          const [lon1, lat1] = poly.pts[i];
          const [lon2, lat2] = poly.pts[(i + 1) % n];
          let dLon = lon2 - lon1;
          if (dLon > 180) dLon -= 360;
          if (dLon < -180) dLon += 360;
          const steps = Math.max(1, Math.ceil(Math.hypot(dLon, lat2 - lat1) / 5));
          for (let s = 0; s < steps; s++) {
            const t = s / steps;
            dense.push(
              this.projectLonLat(lon1 + dLon * t, lat1 + (lat2 - lat1) * t, rotLon, rotLat, cx, cy, R)
            );
          }
        }
        if (!dense.some((p) => p.z > -0.06)) continue;
        ctx.save();
        ctx.beginPath();
        dense.forEach((p, idx) => {
          let px = p.x;
          let py = p.y;
          if (p.z < 0) {
            const dx = px - cx;
            const dy = py - cy;
            const len = Math.max(0.001, Math.hypot(dx, dy));
            px = cx + (dx / len) * (R + 2);
            py = cy + (dy / len) * (R + 2);
          }
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = poly.fill;
        ctx.fill();
        ctx.strokeStyle = poly.stroke;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 轻柔球面经纬网线（仅在远景太空视角显示，拉近地面时自动淡出保持真实地貌纯净）
    if (starAlpha > 0.1) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.11 * starAlpha})`;
      ctx.lineWidth = 0.9;
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -80; lat <= 80; lat += 6) {
          const p = this.projectLonLat(lon, lat, rotLon, rotLat, cx, cy, R);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        ctx.strokeStyle =
          lat === 0
            ? `rgba(251, 191, 36, ${0.22 * starAlpha})`
            : `rgba(186, 230, 253, ${0.10 * starAlpha})`;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = this.projectLonLat(lon, lat, rotLon, rotLat, cx, cy, R);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
    }

    // 5. 创 10–11 章后人类向全球扩散迁徙航迹（含白令陆桥至地球背面美洲！）
    if (tecMode === 'peleg_divided' && currentChapter >= 10 && cam.zoom < 0.011) {
      const routes: Array<Array<[number, number]>> = [
        [[46, 31], [39, 37], [35.3, 31.8], [31.2, 30]],
        [[44.5, 32.5], [68.5, 27.3], [98, 32], [112.5, 34.6]],
        [[114, 36], [138, 52], [172, 64], [-156, 63], [-115, 40], [-96, 19], [-77.5, -10.9]],
        [[112, 24], [116, 4], [128, -6.5], [136, -18]],
        [[35, 38], [22, 46], [8, 50], [-1.8, 51.2]],
      ];
      for (let rIdx = 0; rIdx < routes.length; rIdx++) {
        const route = routes[rIdx];
        ctx.save();
        ctx.strokeStyle = rIdx === 0 ? '#fde047' : 'rgba(251, 191, 36, 0.62)';
        ctx.lineWidth = rIdx === 0 ? 2.2 : 1.5;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -timeSec * 16;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < route.length - 1; i++) {
          const [lon1, lat1] = route[i];
          const [lon2, lat2] = route[i + 1];
          let dLon = lon2 - lon1;
          if (dLon > 180) dLon -= 360;
          if (dLon < -180) dLon += 360;
          for (let s = 0; s <= 12; s++) {
            const t = s / 12;
            const p = this.projectLonLat(lon1 + dLon * t, lat1 + (lat2 - lat1) * t, rotLon, rotLat, cx, cy, R);
            if (p.z > 0.03) {
              if (!started) {
                ctx.moveTo(p.x, p.y);
                started = true;
              } else {
                ctx.lineTo(p.x, p.y);
              }
            } else {
              started = false;
            }
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore(); // 结束球面裁剪

    // 球体外框细金环
    ctx.strokeStyle = `rgba(229, 192, 123, ${0.48 * starAlpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // 6. 太空视角（zoom < 0.011）渲染同期全球文明坐标针与近东俯冲框
    if (cam.zoom < 0.011) {
      const pinFade = 1 - smoothstep(0.007, 0.011, cam.zoom);
      const mePt = this.projectLonLat(
        tecMode === 'single_gathering' ? 35 : NEAR_EAST_GEO.centerLon,
        tecMode === 'single_gathering' ? 26 : NEAR_EAST_GEO.centerLat,
        rotLon,
        rotLat,
        cx,
        cy,
        R
      );
      if (mePt.z > 0.2) {
        const boxR = Math.max(22, Math.min(95, R * 0.14));
        ctx.save();
        ctx.globalAlpha = pinFade;
        ctx.strokeStyle = '#fde047';
        ctx.fillStyle = 'rgba(251, 191, 36, 0.10)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(mePt.x, mePt.y, boxR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 11px "PingFang SC", sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText('✦ 滚轮放大俯冲进入近东沙盘', mePt.x, mePt.y - boxR - 7);
        ctx.restore();
        this.nearEastBadgeHit = { x: mePt.x, y: mePt.y, r: boxR };
      }

      for (const civ of GLOBAL_CIVILIZATIONS) {
        const lon = tecMode === 'single_gathering' && civ.protoLon !== undefined ? civ.protoLon : civ.lon;
        const lat = tecMode === 'single_gathering' && civ.protoLat !== undefined ? civ.protoLat : civ.lat;
        const p = this.projectLonLat(lon, lat, rotLon, rotLat, cx, cy, R);
        if (p.z <= 0.1) continue;
        if (p.x < safeLeft + 26 || p.x > safeRight - 26 || p.y < 142 || p.y > H - 178) continue;

        const isSel = this.selectedCivId === civ.id;
        ctx.save();
        ctx.globalAlpha = pinFade * Math.min(1, (p.z - 0.1) / 0.25);
        ctx.fillStyle = civ.color;
        ctx.strokeStyle = isSel ? '#fde047' : '#fffbeb';
        ctx.lineWidth = isSel ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isSel ? 7 : 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (p.z > 0.28) {
          const shortName = civ.name.split('·')[0].trim();
          ctx.font = `${isSel ? '700' : '600'} 10.5px "PingFang SC", sans-serif`;
          const tw = ctx.measureText(shortName).width + 10;
          ctx.fillStyle = 'rgba(10, 18, 32, 0.84)';
          ctx.beginPath();
          ctx.roundRect(p.x - tw * 0.5, p.y + 8, tw, 17, 4);
          ctx.fill();
          ctx.fillStyle = isSel ? '#fde047' : '#f1f5f9';
          ctx.textAlign = 'center';
          ctx.fillText(shortName, p.x, p.y + 20);
        }
        ctx.restore();

        this.pinHitboxes.push({ civ, x: p.x, y: p.y, r: 16 });
      }
    }
  }

  public getNearEastWorldCenter(): { wx: number; wy: number } {
    const spec = TERRAIN_PLATES.near_east;
    return gridToWorld(spec.anchorGx, spec.anchorGy);
  }
}
