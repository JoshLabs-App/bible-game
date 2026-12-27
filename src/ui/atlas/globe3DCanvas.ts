import { GLOBAL_CIVILIZATIONS } from '../../data/worldGeographyAndEras';
import {
  DIVIDED_CONTINENTS,
  PROTO_SUPERCONTINENT_POLYS,
  TectonicMode,
} from './continentsData';

const DEG2RAD = Math.PI / 180;

export interface GlobeDrawParams {
  canvas: HTMLCanvasElement;
  rotLon: number;
  rotLat: number;
  globeZoom: number;
  tectonicMode: TectonicMode;
  selectedCivId: string;
  timeSec: number;
}

export interface GlobeHitRegions {
  pinHitboxes: Array<{ id: string; x: number; y: number; r: number }>;
  meBoxHit: { x: number; y: number; r: number } | null;
}

/** 正射球面投影：将球面 (lon, lat) 投影到 3D 球体屏幕坐标 (x, y, z)，z > 0 表示在地球正面可见！ */
export function projectLonLat(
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

export function renderOrthographicGlobe({
  canvas,
  rotLon,
  rotLat,
  globeZoom,
  tectonicMode,
  selectedCivId,
  timeSec,
}: GlobeDrawParams): GlobeHitRegions {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 10 || rect.height <= 10) {
    return { pinHitboxes: [], meBoxHit: null };
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(rect.width);
  const h = Math.floor(rect.height);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return { pinHitboxes: [], meBoxHit: null };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. 深邃宇宙星空背景
  const spaceGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  spaceGrad.addColorStop(0, '#0c192c');
  spaceGrad.addColorStop(0.6, '#060d18');
  spaceGrad.addColorStop(1, '#02050a');
  ctx.fillStyle = spaceGrad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 68; i++) {
    const sx = (((i * 193 + 37) % 997) / 997) * w;
    const sy = (((i * 317 + 71) % 613) / 613) * h;
    const tw = 0.28 + 0.62 * Math.abs(Math.sin(timeSec * 1.6 + i));
    ctx.fillStyle = `rgba(248, 250, 252, ${tw * 0.65})`;
    ctx.beginPath();
    ctx.arc(sx, sy, i % 6 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = w * 0.5;
  const cy = h * 0.5;
  const R = Math.min(w, h) * 0.41 * globeZoom;

  // 2. 地球外层蔚蓝大气层辉光圈（Atmospheric Limb Glow）
  const atmo = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.15);
  atmo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
  atmo.addColorStop(0.55, 'rgba(14, 165, 233, 0.12)');
  atmo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // 3. 圆地球主体球面裁剪与立体海洋球体光影
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  const oceanSphere = ctx.createRadialGradient(
    cx - R * 0.32,
    cy - R * 0.32,
    R * 0.08,
    cx,
    cy,
    R * 1.05
  );
  oceanSphere.addColorStop(0, '#164e78');
  oceanSphere.addColorStop(0.52, '#0c3150');
  oceanSphere.addColorStop(0.88, '#071d33');
  oceanSphere.addColorStop(1, '#04101e');
  ctx.fillStyle = oceanSphere;
  ctx.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

  // 4. 球面经纬网线（每 30° 经线与纬线随 3D 球体真实弯曲！）
  ctx.strokeStyle = 'rgba(148, 197, 235, 0.14)';
  ctx.lineWidth = 1;
  for (let lon = -180; lon < 180; lon += 30) {
    ctx.beginPath();
    let started = false;
    for (let lat = -80; lat <= 80; lat += 5) {
      const p = projectLonLat(lon, lat, rotLon, rotLat, cx, cy, R);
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
    ctx.strokeStyle = lat === 0 ? 'rgba(251, 191, 36, 0.24)' : 'rgba(148, 197, 235, 0.13)';
    for (let lon = -180; lon <= 180; lon += 5) {
      const p = projectLonLat(lon, lat, rotLon, rotLat, cx, cy, R);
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

  // 5. 绘制当前地图样式
  const polys =
    tectonicMode === 'single_gathering' ? PROTO_SUPERCONTINENT_POLYS : DIVIDED_CONTINENTS;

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
          projectLonLat(lon1 + dLon * t, lat1 + (lat2 - lat1) * t, rotLon, rotLat, cx, cy, R)
        );
      }
    }

    const anyVisible = dense.some((p) => p.z > -0.06);
    if (!anyVisible) continue;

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
    if (poly.dashed) {
      ctx.setLineDash([5, 4]);
    }
    ctx.strokeStyle = poly.stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    if (poly.label) {
      const avgLon = poly.pts.reduce((acc, p) => acc + p[0], 0) / poly.pts.length;
      const avgLat = poly.pts.reduce((acc, p) => acc + p[1], 0) / poly.pts.length;
      const lp = projectLonLat(avgLon, avgLat, rotLon, rotLat, cx, cy, R);
      if (lp.z > 0.35) {
        ctx.save();
        ctx.font = '600 10.5px "PingFang SC", sans-serif';
        ctx.fillStyle = `rgba(254, 243, 199, ${Math.min(0.75, lp.z * 0.85)})`;
        ctx.textAlign = 'center';
        ctx.fillText(poly.label, lp.x, lp.y);
        ctx.restore();
      }
    }
  }

  // 6. 大河水系和跨区域动效示意
  if (tectonicMode === 'peleg_divided') {
    const migrationRoutes: Array<Array<[number, number]>> = [
      [[46, 31], [39, 37], [35.3, 31.8], [31.2, 30]],
      [[44.5, 32.5], [68.5, 27.3], [98, 32], [112.5, 34.6]],
      [[114, 36], [138, 52], [172, 64], [-156, 63], [-115, 40], [-96, 19], [-77.5, -10.9]],
      [[112, 24], [116, 4], [128, -6.5], [136, -18]],
      [[35, 38], [22, 46], [8, 50], [-1.8, 51.2]],
    ];

    for (let rIdx = 0; rIdx < migrationRoutes.length; rIdx++) {
      const route = migrationRoutes[rIdx];
      ctx.save();
      ctx.strokeStyle = rIdx === 0 ? '#fde047' : 'rgba(251, 191, 36, 0.58)';
      ctx.lineWidth = rIdx === 0 ? 2.4 : 1.6;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -timeSec * 18;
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
          const p = projectLonLat(
            lon1 + dLon * t,
            lat1 + (lat2 - lat1) * t,
            rotLon,
            rotLat,
            cx,
            cy,
            R
          );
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
  } else {
    const edenCenter = projectLonLat(22, 18, rotLon, rotLat, cx, cy, R);
    if (edenCenter.z > 0.1) {
      const fourStreams: Array<[number, number]> = [
        [42, 6],
        [12, 2],
        [38, 28],
        [4, 28],
      ];
      for (const [tlon, tlat] of fourStreams) {
        const tp = projectLonLat(tlon, tlat, rotLon, rotLat, cx, cy, R);
        if (tp.z > 0.05) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(edenCenter.x, edenCenter.y);
          ctx.quadraticCurveTo((edenCenter.x + tp.x) * 0.5, edenCenter.y - 8, tp.x, tp.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    const backOcean = projectLonLat(-155, 5, rotLon, rotLat, cx, cy, R);
    if (backOcean.z > 0.35) {
      ctx.save();
      ctx.font = '700 13px "Songti SC", serif';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.textAlign = 'center';
      ctx.fillText('太古聚水大洋（创 1:9「天下的水聚在一处」）', backOcean.x, backOcean.y);
      ctx.font = '11px "PingFang SC", sans-serif';
      ctx.fillStyle = 'rgba(148, 197, 235, 0.62)';
      ctx.fillText('地球另一侧皆为渊洋 · 向右或向左继续转动可回到古大陆', backOcean.x, backOcean.y + 18);
      ctx.restore();
    }
  }

  // 7. 球体边缘立体昼夜晨昏暗角
  const shade = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.45, cx, cy, R);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(0.78, 'rgba(2, 8, 20, 0.18)');
  shade.addColorStop(1, 'rgba(1, 5, 14, 0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

  ctx.restore();

  // 球体外圈金铜星盘细环
  ctx.strokeStyle = 'rgba(229, 192, 123, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  // 8. 创世记中东核心沙盘金色高亮圈
  let meBoxHit: { x: number; y: number; r: number } | null = null;
  const meLon = tectonicMode === 'single_gathering' ? 21 : 38;
  const meLat = tectonicMode === 'single_gathering' ? 17 : 31.5;
  const mePt = projectLonLat(meLon, meLat, rotLon, rotLat, cx, cy, R);
  if (mePt.z > 0.18) {
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 3.8);
    const boxR = Math.max(20, R * 0.15);
    ctx.save();
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.11)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(mePt.x, mePt.y, boxR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    meBoxHit = { x: mePt.x, y: mePt.y, r: boxR };
  }

  // 9. 绘制全球 9 大文明/区域可点击球面坐标针
  const pinHitboxes: Array<{ id: string; x: number; y: number; r: number }> = [];
  for (const civ of GLOBAL_CIVILIZATIONS) {
    const lon =
      tectonicMode === 'single_gathering' && civ.protoLon !== undefined ? civ.protoLon : civ.lon;
    const lat =
      tectonicMode === 'single_gathering' && civ.protoLat !== undefined ? civ.protoLat : civ.lat;
    const p = projectLonLat(lon, lat, rotLon, rotLat, cx, cy, R);
    if (p.z <= 0.08) continue;

    const isSel = civ.id === selectedCivId;
    const alpha = Math.min(1, (p.z - 0.08) / 0.25);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (isSel) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12 + Math.sin(timeSec * 4.5) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = civ.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, isSel ? 7.5 : 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const rawFirst = civ.name.split(' · ')[0];
    const shortName = rawFirst === '地球另一侧' ? '美洲卡拉尔圣城' : rawFirst;
    ctx.font = `${isSel ? '700 12px' : '600 11px'} "PingFang SC", "Microsoft YaHei", sans-serif`;
    const tw = ctx.measureText(shortName).width;
    const bx = p.x + 11;
    const by = p.y - 10;
    ctx.fillStyle = isSel ? 'rgba(120, 53, 15, 0.94)' : 'rgba(11, 18, 28, 0.86)';
    ctx.strokeStyle = isSel ? '#fde047' : 'rgba(229, 192, 123, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + 12, 20, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSel ? '#fffbeb' : '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortName, bx + 6, by + 10.5);
    ctx.restore();

    pinHitboxes.push({ id: civ.id, x: p.x, y: p.y, r: 24 });
  }

  // 左下角实时朝向提示
  ctx.save();
  ctx.font = '600 11.5px "PingFang SC", sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  const facingText =
    Math.abs(rotLon) > 105
      ? '当前球面视角：太平洋与美洲背面半球'
      : rotLon > 72
        ? '当前球面视角：东亚黄河长江与西太平洋半球'
        : rotLon < -25
          ? '当前球面视角：大西洋与美洲半球'
          : '当前球面视角：迦南 · 两河 · 尼罗河圣经核心半球';
  ctx.fillText(`🌐 按住地球左右上下拖动可 360° 旋转看背面 · ${facingText}`, 14, h - 12);
  ctx.restore();

  return { pinHitboxes, meBoxHit };
}
