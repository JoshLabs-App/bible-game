import { drawHdSpriteCentered } from '../hdSprites';
import type { ProceduralRenderer } from '../proceduralRenderer';

export const proceduralSinaiAndStelesMethods = {
  /**
   * 立体直立耸立的「西奈山 · 神的山何烈」（2.5D《帝国时代》三叠红花岗岩断崖大山 + 盘山石阶 + 山巅动态降火荆棘丛）
   * @param fireProgress 0 = 山巅幽暗无火（仅有荆棘丛）；0..1 = 山巅荆棘烈火燃起并映亮整座山崖
   * @param heavenBeamProgress 1 -> 0 = 天降圣火光柱劈落山巅的瞬间异象特效
   * @param holyGroundHalo 是否在山巅摩西脚下点亮「脱鞋站立圣地」金环
   */
  drawToweringMountSinai(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number,
    fireProgress: number,
    heavenBeamProgress = 0,
    holyGroundHalo = false
  ): void {
    const fp = Math.max(0, Math.min(1, fireProgress));
    const flicker = 0.84 + 0.16 * Math.sin(timeSec * 8.5);

    ctx.save();
    ctx.translate(sx, sy);

    // 0. 山体底部旷野乱石裙边阴影
    ctx.fillStyle = 'rgba(4, 9, 20, 0.58)';
    ctx.beginPath();
    ctx.ellipse(0, 26 * zoom, 152 * zoom, 62 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. 后景双主峰耸立岩脊（直插星空的何烈双峰，高达 -164px）
    // 左后最高峰（迎星光面）
    ctx.fillStyle = fp > 0 ? '#5c3828' : '#3b2b26';
    ctx.beginPath();
    ctx.moveTo(-118 * zoom, 18 * zoom);
    ctx.lineTo(-76 * zoom, -88 * zoom);
    ctx.lineTo(-30 * zoom, -164 * zoom);
    ctx.lineTo(-4 * zoom, -118 * zoom);
    ctx.lineTo(-18 * zoom, 28 * zoom);
    ctx.closePath();
    ctx.fill();

    // 左后最高峰背光暗面
    ctx.fillStyle = '#251c1a';
    ctx.beginPath();
    ctx.moveTo(-30 * zoom, -164 * zoom);
    ctx.lineTo(8 * zoom, -124 * zoom);
    ctx.lineTo(14 * zoom, -60 * zoom);
    ctx.lineTo(-12 * zoom, -60 * zoom);
    ctx.closePath();
    ctx.fill();

    // 右后次高峰（峻峭花岗岩棱角）
    ctx.fillStyle = fp > 0 ? '#4f3022' : '#332521';
    ctx.beginPath();
    ctx.moveTo(-6 * zoom, -96 * zoom);
    ctx.lineTo(36 * zoom, -148 * zoom);
    ctx.lineTo(88 * zoom, -74 * zoom);
    ctx.lineTo(126 * zoom, 20 * zoom);
    ctx.lineTo(12 * zoom, 32 * zoom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1f1716';
    ctx.beginPath();
    ctx.moveTo(36 * zoom, -148 * zoom);
    ctx.lineTo(92 * zoom, -72 * zoom);
    ctx.lineTo(136 * zoom, 22 * zoom);
    ctx.lineTo(74 * zoom, 36 * zoom);
    ctx.lineTo(32 * zoom, -68 * zoom);
    ctx.closePath();
    ctx.fill();

    // 2. 中段险峻三叠断崖山腰（直立拔地而起的立体岩壁）
    // 中层左迎光岩壁
    ctx.fillStyle = fp > 0 ? '#74452f' : '#4b372f';
    ctx.beginPath();
    ctx.moveTo(-136 * zoom, 26 * zoom);
    ctx.lineTo(-92 * zoom, -52 * zoom);
    ctx.lineTo(-34 * zoom, -108 * zoom);
    ctx.lineTo(0, -104 * zoom);
    ctx.lineTo(-12 * zoom, 52 * zoom);
    ctx.lineTo(-96 * zoom, 56 * zoom);
    ctx.closePath();
    ctx.fill();

    // 中层右背光陡崖
    ctx.fillStyle = fp > 0 ? '#4d2d20' : '#2d221f';
    ctx.beginPath();
    ctx.moveTo(0, -104 * zoom);
    ctx.lineTo(44 * zoom, -106 * zoom);
    ctx.lineTo(94 * zoom, -42 * zoom);
    ctx.lineTo(138 * zoom, 28 * zoom);
    ctx.lineTo(84 * zoom, 60 * zoom);
    ctx.lineTo(-12 * zoom, 52 * zoom);
    ctx.closePath();
    ctx.fill();

    // 下层前麓厚重山基（与地面自然衔接，山脚宽阔稳重）
    ctx.fillStyle = fp > 0 ? '#683f2c' : '#44332b';
    ctx.beginPath();
    ctx.moveTo(-108 * zoom, 44 * zoom);
    ctx.lineTo(-56 * zoom, -8 * zoom);
    ctx.lineTo(16 * zoom, -12 * zoom);
    ctx.lineTo(62 * zoom, 6 * zoom);
    ctx.lineTo(92 * zoom, 54 * zoom);
    ctx.lineTo(8 * zoom, 82 * zoom);
    ctx.lineTo(-58 * zoom, 72 * zoom);
    ctx.closePath();
    ctx.fill();

    // 竖向花岗岩节理裂隙纹理（强化「直立高山」的体块感与高度感）
    ctx.strokeStyle = 'rgba(15, 12, 12, 0.46)';
    ctx.lineWidth = 1.6 * zoom;
    const cliffCracks: Array<[number, number, number, number]> = [
      [-74, -44, -88, 28],
      [-48, -82, -56, 8],
      [-28, -148, -22, -96],
      [34, -138, 46, -78],
      [58, -68, 76, 18],
      [24, -46, 36, 36],
    ];
    for (const [x1, y1, x2, y2] of cliffCracks) {
      ctx.beginPath();
      ctx.moveTo(x1 * zoom, y1 * zoom);
      ctx.lineTo(x2 * zoom, y2 * zoom);
      ctx.stroke();
    }

    // 若山巅圣火已燃起，为山体峭壁罩上一层温暖跃动的火光映照！
    if (fp > 0.01) {
      const cliffGlow = ctx.createRadialGradient(
        8 * zoom,
        -118 * zoom,
        8 * zoom,
        4 * zoom,
        -60 * zoom,
        148 * zoom
      );
      cliffGlow.addColorStop(0, `rgba(251, 191, 36, ${0.42 * fp * flicker})`);
      cliffGlow.addColorStop(0.45, `rgba(234, 88, 12, ${0.22 * fp * flicker})`);
      cliffGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = cliffGlow;
      ctx.beginPath();
      ctx.ellipse(4 * zoom, -56 * zoom, 138 * zoom, 118 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 山顶圣地石台（海拔 -108px 的平坦山巅祭台面）
    ctx.fillStyle = fp > 0 ? '#8c583a' : '#57443b';
    ctx.strokeStyle = fp > 0 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.5 * zoom;
    ctx.beginPath();
    ctx.ellipse(2 * zoom, -106 * zoom, 44 * zoom, 17 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. 清晰可见的「盘山石阶古道」（从山脚 (0, +77) 蜿蜒攀升至山顶 (-10, -107)，与摩西真实爬山轨迹严丝合缝！）
    const trailPts: Array<[number, number]> = [
      [0, 77],
      [-20, 36],
      [-38, -10],
      [-8, -32],
      [19, -53],
      [4, -82],
      [-10, -107],
    ];
    ctx.strokeStyle = fp > 0 ? 'rgba(245, 208, 144, 0.78)' : 'rgba(168, 152, 134, 0.58)';
    ctx.lineWidth = 7.5 * zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    trailPts.forEach(([px, py], i) =>
      i === 0 ? ctx.moveTo(px * zoom, py * zoom) : ctx.lineTo(px * zoom, py * zoom)
    );
    ctx.stroke();

    // 石阶横纹刻线（让玩家一眼看出这是一级级向上的登山石阶）
    ctx.strokeStyle = 'rgba(41, 29, 20, 0.65)';
    ctx.lineWidth = 1.5 * zoom;
    for (let s = 0; s < trailPts.length - 1; s++) {
      const [ax, ay] = trailPts[s];
      const [bx, by] = trailPts[s + 1];
      for (let k = 1; k <= 4; k++) {
        const r = k / 5;
        const mx = (ax + (bx - ax) * r) * zoom;
        const my = (ay + (by - ay) * r) * zoom;
        ctx.beginPath();
        ctx.moveTo(mx - 4.2 * zoom, my);
        ctx.lineTo(mx + 4.2 * zoom, my);
        ctx.stroke();
      }
    }

    // 山脚旷野巨石与低矮皂荚灌木点缀
    for (const [bx, by, br] of [
      [-64, 58, 9],
      [54, 62, 10],
      [-28, 72, 7],
      [28, 74, 8],
    ] as const) {
      ctx.fillStyle = '#57473f';
      ctx.beginPath();
      ctx.ellipse(bx * zoom, by * zoom, br * zoom, br * 0.58 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 山顶圣地金环（摩西登顶脱鞋侍立时亮起）
    if (holyGroundHalo) {
      const pulse = 0.55 + 0.35 * Math.sin(timeSec * 3.4);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 2.2 * zoom;
      ctx.beginPath();
      ctx.ellipse(-2 * zoom, -105 * zoom, 36 * zoom, 13.5 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 6. 山巅荆棘丛（始终长在山顶 (+10, -111) 处；未降火前为幽暗旷野荆棘，降火后烈焰熊熊却枝叶青翠不毁！）
    const bushX = 10 * zoom;
    const bushY = -111 * zoom;

    ctx.save();
    ctx.translate(bushX, bushY);

    // 荆棘山石小基座
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.ellipse(0, 3 * zoom, 16 * zoom, 7 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 苍劲荆棘枝干
    ctx.strokeStyle = fp > 0.1 ? '#452c1e' : '#29221e';
    ctx.lineWidth = 2.3 * zoom;
    const branches: Array<[number, number, number, number]> = [
      [0, 2, -14, -16],
      [0, 2, -5, -24],
      [0, 2, 6, -25],
      [0, 2, 15, -15],
      [-7, -10, -17, -22],
      [7, -10, 17, -21],
    ];
    for (const [x1, y1, x2, y2] of branches) {
      ctx.beginPath();
      ctx.moveTo(x1 * zoom, y1 * zoom);
      ctx.lineTo(x2 * zoom, y2 * zoom);
      ctx.stroke();
    }

    // 荆棘叶片（无火时为暗夜深绿，起火后在火光中青翠欲滴、毫发无损！）
    ctx.fillStyle = fp > 0.2 ? '#22c55e' : '#1e3a2f';
    for (const [lx, ly] of [
      [-14, -16],
      [-6, -24],
      [6, -25],
      [15, -15],
      [-17, -22],
      [17, -21],
      [0, -15],
    ]) {
      ctx.beginPath();
      ctx.arc(lx * zoom, ly * zoom, 3.3 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }

    // 天降圣火光柱特效（在火刚出现的瞬间从高天直落山巅荆棘丛！）
    if (heavenBeamProgress > 0.01) {
      const bp = Math.min(1, heavenBeamProgress);
      const beamGrad = ctx.createLinearGradient(0, -260 * zoom, 0, 6 * zoom);
      beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0)');
      beamGrad.addColorStop(0.45, `rgba(253, 224, 71, ${0.65 * bp})`);
      beamGrad.addColorStop(1, `rgba(255, 251, 235, ${0.95 * bp})`);
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-14 * bp * zoom, -260 * zoom);
      ctx.lineTo(14 * bp * zoom, -260 * zoom);
      ctx.lineTo(24 * bp * zoom, 4 * zoom);
      ctx.lineTo(-24 * bp * zoom, 4 * zoom);
      ctx.closePath();
      ctx.fill();

      // 落点金色冲击光环
      const ringScale = 1 + (1 - bp) * 2.2;
      ctx.strokeStyle = `rgba(254, 240, 138, ${bp * 0.9})`;
      ctx.lineWidth = 2.6 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, 2 * zoom, 22 * ringScale * zoom, 9 * ringScale * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 山巅荆棘烈火（仅当 fireProgress > 0 时才在山顶燃起！）
    if (fp > 0.01) {
      const fScale = 0.35 + 0.65 * fp;
      const flick = Math.sin(timeSec * 10.5) * 3.4 * zoom;

      const fireGrad = ctx.createRadialGradient(0, -16 * zoom, 2 * zoom, 0, -16 * zoom, 34 * fScale * zoom);
      fireGrad.addColorStop(0, `rgba(255, 251, 235, ${0.95 * fp})`);
      fireGrad.addColorStop(0.38, `rgba(251, 191, 36, ${0.82 * fp})`);
      fireGrad.addColorStop(0.75, `rgba(234, 88, 12, ${0.44 * fp})`);
      fireGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = fireGrad;
      ctx.beginPath();
      ctx.arc(0, -16 * zoom, 34 * fScale * zoom, 0, Math.PI * 2);
      ctx.fill();

      for (const [ox, hScale] of [
        [-9, 0.85],
        [0, 1.22],
        [9, 0.88],
      ] as const) {
        ctx.fillStyle = `rgba(249, 115, 22, ${0.88 * fp})`;
        ctx.beginPath();
        ctx.moveTo((ox - 6.5) * zoom, -3 * zoom);
        ctx.quadraticCurveTo(
          (ox - 4) * zoom,
          -22 * hScale * fScale * zoom,
          ox * zoom + flick * 0.55,
          -34 * hScale * fScale * zoom
        );
        ctx.quadraticCurveTo(
          (ox + 5) * zoom,
          -20 * hScale * fScale * zoom,
          (ox + 6.5) * zoom,
          -3 * zoom
        );
        ctx.closePath();
        ctx.fill();
      }

      // 焰心亮金火苗
      ctx.fillStyle = `rgba(254, 249, 195, ${0.92 * fp})`;
      ctx.beginPath();
      ctx.moveTo(-4 * zoom, -4 * zoom);
      ctx.quadraticCurveTo(-2 * zoom, -18 * fScale * zoom, -flick * 0.35, -25 * fScale * zoom);
      ctx.quadraticCurveTo(3 * zoom, -18 * fScale * zoom, 4 * zoom, -4 * zoom);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  },

  /**
   * 出埃及记 3:2–5 何烈山花岗岩台上的荒漠荆棘丛火焰：
   * - fireProgress === 0 时，完全展露 sinai_3d.webp 上未燃的天然荆棘灌木（seneh）；
   * - fireProgress > 0 时，在荆棘枝刺之中燃起柔和温暖的火焰（无天降激光柱、无漫山大火，荆棘枝刺不被烧毁）。
   */
  drawSinaiSummitFire3D(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number,
    fireProgress: number,
    _heavenBeamProgress: number,
    holyGroundHalo: boolean
  ): void {
    const fp = Math.max(0, Math.min(1, fireProgress));
    if (fp <= 0.005 && !holyGroundHalo) return;

    ctx.save();
    ctx.translate(sx, sy);

    // 1. 荆棘周围花岗岩台面受火光局部温润映照（克制真实，绝非火山大火）
    if (fp > 0.01) {
      const flicker = 0.9 + 0.1 * Math.sin(timeSec * 6.8);
      const rockGlow = ctx.createRadialGradient(0, 4 * zoom, 2 * zoom, 0, 5 * zoom, 56 * zoom);
      rockGlow.addColorStop(0, `rgba(254, 240, 138, ${0.34 * fp * flicker})`);
      rockGlow.addColorStop(0.5, `rgba(249, 115, 22, ${0.18 * fp * flicker})`);
      rockGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = rockGlow;
      ctx.beginPath();
      ctx.ellipse(0, 5 * zoom, 56 * zoom, 26 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 摩西脱鞋侍立时的「所站之地是圣地」柔和金圈
    if (holyGroundHalo) {
      const pulse = 0.48 + 0.25 * Math.sin(timeSec * 2.8);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 1.8 * zoom;
      ctx.beginPath();
      ctx.ellipse(-18 * zoom, 12 * zoom, 36 * zoom, 15 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. 烧在荒漠荆棘枝刺之中的火焰（却没有烧毁荆棘）
    if (fp > 0.01) {
      const fScale = 0.72 + 0.28 * fp;
      const bushSz = Math.max(62, Math.min(104, 78 * zoom)) * fScale;

      const aura = ctx.createRadialGradient(0, -bushSz * 0.42, 2, 0, -bushSz * 0.42, bushSz * 0.48);
      aura.addColorStop(0, `rgba(255, 251, 235, ${0.58 * fp})`);
      aura.addColorStop(0.5, `rgba(251, 191, 36, ${0.32 * fp})`);
      aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -bushSz * 0.42, bushSz * 0.48, 0, Math.PI * 2);
      ctx.fill();

      drawHdSpriteCentered(ctx, 'burning_bush', {
        sizePx: bushSz,
        alpha: fp,
        scaleX: 1 + Math.sin(timeSec * 6.5) * 0.014,
        scaleY: 1 + Math.cos(timeSec * 7.8) * 0.018,
        anchorBottomRatio: 0.1,
      });
    }

    ctx.restore();
  },

  /**
   * 45°《帝国时代 IV》3D 路旁支线「圣卷碑」（可选深度读经与有奖问答石碑）：
   * - 未答题：绽放青金双色呼吸光环，碑面铭文闪烁，邀请探索者随时点击答题赢 +50/+70 圣言积分；
   * - 已盖印：化作温润翡翠金冠圣碑，不遮挡主线视野。
   */
  drawLoreStele3D(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number,
    solved: boolean,
    hovered: boolean
  ): void {
    ctx.save();
    ctx.translate(sx, sy);

    const pulse = 0.58 + 0.42 * Math.sin(timeSec * 3.6);
    const scale = hovered ? 1.08 : 1.0;
    ctx.scale(scale, scale);

    // 1. 地面柔和接触投影 + 悬停微光（消除原本未缩放径向渐变切出的生硬椭圆暗圈）
    ctx.save();
    ctx.translate(0, 3 * zoom);
    ctx.scale(1, 0.46);
    const steleHaloR = (hovered ? 28 : 22) * zoom;
    const haloGrad = ctx.createRadialGradient(0, 0, 2 * zoom, 0, 0, steleHaloR);
    if (solved) {
      haloGrad.addColorStop(0, 'rgba(52, 211, 153, 0.22)');
      haloGrad.addColorStop(0.6, 'rgba(250, 204, 21, 0.08)');
      haloGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    } else {
      haloGrad.addColorStop(0, `rgba(34, 22, 10, 0.20)`);
      haloGrad.addColorStop(0.55, `rgba(56, 189, 248, ${0.14 * pulse})`);
      haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, steleHaloR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (hovered) {
      ctx.strokeStyle = solved
        ? 'rgba(110, 231, 183, 0.65)'
        : `rgba(125, 211, 252, ${0.45 + 0.35 * pulse})`;
      ctx.lineWidth = 1.6 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, 3 * zoom, 20 * zoom, 9.2 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. 超清 3D 青金石圣卷石碑与铜火盆微缩雕像（加载完成时直接替代平面几何体）
    const steleSz = Math.max(54, Math.min(88, 66 * zoom));
    if (
      drawHdSpriteCentered(ctx, 'lore_stele', {
        sizePx: steleSz,
        anchorBottomRatio: 0.08,
      })
    ) {
      const floatY = -steleSz * 0.96 + Math.sin(timeSec * 3.8) * 2.5 * zoom;
      ctx.fillStyle = solved ? '#fde047' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(0, floatY - 5 * zoom);
      ctx.lineTo(4 * zoom, floatY);
      ctx.lineTo(0, floatY + 5 * zoom);
      ctx.lineTo(-4 * zoom, floatY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // 2b. 首帧异步解码兜底阴影与几何体
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(9 * zoom, 6 * zoom, 14 * zoom, 6 * zoom, 0.18, 0, Math.PI * 2);
    ctx.fill();

    // 3. 双层立体石阶基座
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.moveTo(-15 * zoom, 4 * zoom);
    ctx.lineTo(0, -3 * zoom);
    ctx.lineTo(15 * zoom, 4 * zoom);
    ctx.lineTo(0, 11 * zoom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.moveTo(-12 * zoom, 1 * zoom);
    ctx.lineTo(0, -5 * zoom);
    ctx.lineTo(12 * zoom, 1 * zoom);
    ctx.lineTo(0, 7 * zoom);
    ctx.closePath();
    ctx.fill();

    // 4. 直立拱顶石碑主体（受光面 + 背光侧棱，极具 3D 体积感）
    // 背光右侧厚棱
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.moveTo(6.5 * zoom, 1 * zoom);
    ctx.lineTo(10 * zoom, -1 * zoom);
    ctx.lineTo(10 * zoom, -27 * zoom);
    ctx.lineTo(6.5 * zoom, -25 * zoom);
    ctx.closePath();
    ctx.fill();

    // 正面受光碑身
    const bodyGrad = ctx.createLinearGradient(-8 * zoom, -32 * zoom, 7 * zoom, 2 * zoom);
    bodyGrad.addColorStop(0, '#e7e5e4');
    bodyGrad.addColorStop(0.5, '#d6d3d1');
    bodyGrad.addColorStop(1, '#78716c');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = solved ? '#fde047' : '#bae6fd';
    ctx.lineWidth = 1.2 * zoom;
    ctx.beginPath();
    ctx.moveTo(-8 * zoom, 2 * zoom);
    ctx.lineTo(-8 * zoom, -24 * zoom);
    ctx.quadraticCurveTo(-0.5 * zoom, -34 * zoom, 7 * zoom, -24 * zoom);
    ctx.lineTo(7 * zoom, 2 * zoom);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5. 碑面发光古希伯来圣卷刻痕
    ctx.strokeStyle = solved ? '#d97706' : `rgba(14, 165, 233, ${0.75 + 0.25 * pulse})`;
    ctx.lineWidth = 1.5 * zoom;
    for (let row = 0; row < 4; row++) {
      const ry = (-20 + row * 5) * zoom;
      ctx.beginPath();
      ctx.moveTo(-4.5 * zoom, ry);
      ctx.lineTo(3.8 * zoom, ry);
      ctx.stroke();
    }

    // 6. 碑顶悬浮微晶星徽（未答为青金星芒，已答为黄金冠冕印记）
    const floatY = (-39 + Math.sin(timeSec * 3.8) * 2.4) * zoom;
    ctx.fillStyle = solved ? '#fde047' : '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(0, floatY - 5 * zoom);
    ctx.lineTo(4 * zoom, floatY);
    ctx.lineTo(0, floatY + 5 * zoom);
    ctx.lineTo(-4 * zoom, floatY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  },

  /** 西奈山·何烈山岩「烧着却没有烧毁的荆棘丛」（出 3:2） */
  drawBurningBushMonument(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 花岗岩山石底座
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.ellipse(0, 5 * zoom, 24 * zoom, 11 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(-4 * zoom, 2 * zoom, 18 * zoom, 8.5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 地面圣洁光环（当脱鞋站立圣地）
    const glow = 0.55 + 0.35 * Math.sin(timeSec * 3.8);
    ctx.strokeStyle = `rgba(251, 146, 60, ${glow})`;
    ctx.lineWidth = 2 * zoom;
    ctx.beginPath();
    ctx.ellipse(0, 4 * zoom, 30 * zoom, 14.5 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 苍劲荆棘枝干（未被火烧毁）
    ctx.strokeStyle = '#3f2e21';
    ctx.lineWidth = 2.2 * zoom;
    const branches: Array<[number, number, number, number]> = [
      [0, 2, -13, -16],
      [0, 2, -5, -22],
      [0, 2, 6, -23],
      [0, 2, 14, -15],
      [-7, -10, -16, -21],
      [7, -10, 16, -20],
    ];
    for (const [x1, y1, x2, y2] of branches) {
      ctx.beginPath();
      ctx.moveTo(x1 * zoom, y1 * zoom);
      ctx.lineTo(x2 * zoom, y2 * zoom);
      ctx.stroke();
    }

    // 翠绿荆棘叶片（火中依然青翠不毁！）
    ctx.fillStyle = '#22c55e';
    for (const [lx, ly] of [
      [-13, -16],
      [-6, -22],
      [6, -23],
      [14, -15],
      [-15, -21],
      [15, -20],
      [0, -14],
    ]) {
      ctx.beginPath();
      ctx.arc(lx * zoom, ly * zoom, 3.2 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }

    // 熊熊燃烧却不吞噬枝叶的圣火
    const flick = Math.sin(timeSec * 10) * 3.2 * zoom;
    const fireGrad = ctx.createRadialGradient(0, -15 * zoom, 3 * zoom, 0, -15 * zoom, 26 * zoom);
    fireGrad.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
    fireGrad.addColorStop(0.4, 'rgba(251, 191, 36, 0.78)');
    fireGrad.addColorStop(0.75, 'rgba(234, 88, 12, 0.42)');
    fireGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.arc(0, -15 * zoom, 26 * zoom, 0, Math.PI * 2);
    ctx.fill();

    for (const [ox, hScale] of [
      [-8, 0.82],
      [0, 1.12],
      [8, 0.85],
    ] as const) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.beginPath();
      ctx.moveTo((ox - 6) * zoom, -4 * zoom);
      ctx.quadraticCurveTo((ox - 4) * zoom, -20 * hScale * zoom, ox * zoom + flick * 0.5, -30 * hScale * zoom);
      ctx.quadraticCurveTo((ox + 5) * zoom, -18 * hScale * zoom, (ox + 6) * zoom, -4 * zoom);
      ctx.closePath();
      ctx.fill();
    }
  },
};
