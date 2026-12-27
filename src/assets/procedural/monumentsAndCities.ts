import { drawHdSpriteCentered, HdSpriteId } from '../hdSprites';
import type { ProceduralRenderer } from '../proceduralRenderer';

export const proceduralMonumentsAndCitiesMethods = {
  /**
   * 绘制真实中东宏观沙盘上的古文明城邦与列祖永久圣约地标
   */
  drawMacroSiteMonument(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    visualKind: string,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number,
    opts: {
      isTargetBeacon?: boolean;
      isHighlighted?: boolean;
      buildProgress?: number; // 0..100 when actively constructing
      sodomBurning?: boolean;
      hasCovenantBuilt?: boolean;
    } = {}
  ): void {
    ctx.save();
    ctx.translate(sx, sy);

    // 若为当前章节互动目标点：绘制匹配宏大建筑底座的金色脉冲引导光环（AoE 战役目标圈风格）
    const isGrandMonument =
      visualKind === 'babel_tower' ||
      visualKind === 'babel_ruins' ||
      visualKind === 'ziggurat' ||
      visualKind === 'ararat_ark' ||
      visualKind === 'ark_relic' ||
      visualKind === 'walled_city' ||
      visualKind === 'sodom_city' ||
      visualKind === 'sodom_ruins' ||
      visualKind === 'pyramid' ||
      visualKind === 'granary';
    const ringRx = (isGrandMonument ? 96 : 48) * zoom;
    const ringRy = (isGrandMonument ? 48 : 24) * zoom;
    if (opts.isTargetBeacon) {
      const pulse = 0.55 + 0.4 * Math.sin(timeSec * 4.8);
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.fillStyle = `rgba(250, 204, 21, ${0.14 * pulse})`;
      ctx.lineWidth = 2.8 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, 6 * zoom, ringRx, ringRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (opts.isHighlighted) {
      ctx.strokeStyle = 'rgba(229, 192, 123, 0.58)';
      ctx.lineWidth = 1.8 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, 6 * zoom, ringRx * 0.86, ringRy * 0.86, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 正在建造中的工地脚手架过渡（按纪念碑建筑宏大比例放大）
    if (opts.buildProgress !== undefined && opts.buildProgress < 100) {
      this.drawConstructionSite(ctx, 88 * zoom, 44 * zoom, opts.buildProgress, zoom * 1.45);
      ctx.restore();
      return;
    }

    // 按真实建筑体量比例放大《帝国时代》级 45° 3D 圣迹地标
    // 阴影采用真实等轴测菱形/压扁径向柔化接触影（收敛于墙基内部，边缘 alpha 100% 衰减到 0，彻底消除溢出城墙外的生硬大黑圆盘！）
    const drawMonumentShadowAndSprite = (
      id: HdSpriteId,
      baseSize: number,
      minPx: number,
      maxPx: number,
      anchorRatio = 0.08
    ): boolean => {
      const effectiveMinPx =
        zoom < 0.06
          ? Math.max(22, minPx * 0.22)
          : zoom < 0.28
            ? minPx * (0.22 + ((zoom - 0.06) / 0.22) * 0.78)
            : minPx;
      const sz = Math.max(effectiveMinPx, Math.min(maxPx, baseSize * zoom));
      ctx.save();
      ctx.translate(2 * zoom, 3 * zoom);
      ctx.scale(1, 0.46);
      const shR = sz * 0.34;
      const shG = ctx.createRadialGradient(0, 0, sz * 0.08, 0, 0, shR);
      shG.addColorStop(0, 'rgba(34, 22, 10, 0.20)');
      shG.addColorStop(0.62, 'rgba(34, 22, 10, 0.08)');
      shG.addColorStop(1, 'rgba(34, 22, 10, 0)');
      ctx.fillStyle = shG;
      ctx.beginPath();
      ctx.arc(0, 0, shR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return drawHdSpriteCentered(ctx, id, {
        sizePx: sz,
        anchorBottomRatio: anchorRatio,
      });
    };

    switch (visualKind) {
      case 'burning_bush': {
        const flick = 0.85 + 0.15 * Math.sin(timeSec * 8.2);
        const sz = Math.max(76, Math.min(132, 98 * zoom));
        const glow = ctx.createRadialGradient(0, -sz * 0.35, 3, 0, -sz * 0.35, sz * 0.56);
        glow.addColorStop(0, `rgba(254, 240, 138, ${0.42 * flick})`);
        glow.addColorStop(0.55, `rgba(249, 115, 22, ${0.22 * flick})`);
        glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -sz * 0.35, sz * 0.56, 0, Math.PI * 2);
        ctx.fill();
        if (!drawMonumentShadowAndSprite('burning_bush', 98, 76, 132, 0.08)) {
          this.drawBurningBushMonument(ctx, zoom * 1.15, timeSec);
        }
        break;
      }
      case 'ziggurat':
        if (!drawMonumentShadowAndSprite('ur_ziggurat', 220, 162, 304, 0.09)) {
          this.drawZiggurat(ctx, zoom * 1.85);
        }
        break;
      case 'babel_ruins': {
        // 创 11:8–9「他们就止工，不造那城了」：第 12–50 章展示风沙掩埋、半截坍塌的巴别砖塔废墟旧址！
        if (!drawMonumentShadowAndSprite('babel_ruins', 248, 182, 340, 0.09)) {
          this.drawBabelTower(ctx, zoom * 1.9, timeSec);
        }
        break;
      }
      case 'babel_tower': {
        const babelSz = Math.max(195, Math.min(365, 268 * zoom));
        if (drawMonumentShadowAndSprite('babel_tower', 268, 195, 365, 0.09)) {
          const drift = Math.sin(timeSec * 1.4) * 10 * zoom;
          ctx.fillStyle = 'rgba(241, 245, 249, 0.68)';
          ctx.beginPath();
          ctx.ellipse(-18 * zoom + drift, -babelSz * 0.72, 34 * zoom, 9.5 * zoom, 0, 0, Math.PI * 2);
          ctx.ellipse(22 * zoom - drift, -babelSz * 0.78, 28 * zoom, 8 * zoom, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          this.drawBabelTower(ctx, zoom * 2.1, timeSec);
        }
        break;
      }
      case 'pyramid':
        if (!drawMonumentShadowAndSprite('memphis_pyramid', 238, 174, 326, 0.09)) {
          this.drawEgyptianPyramid(ctx, zoom * 1.85);
        }
        break;
      case 'granary':
        if (!drawMonumentShadowAndSprite('royal_granary', 206, 152, 286, 0.09)) {
          this.drawGranary(ctx, zoom * 1.85);
        }
        break;
      case 'walled_city':
        if (!drawMonumentShadowAndSprite('walled_city', 224, 164, 310, 0.09)) {
          this.drawWalledCity(ctx, zoom * 1.85, false);
        }
        break;
      case 'sodom_ruins': {
        // 创 19:24–28 所多玛与蛾摩拉倾覆后的焦黑硫磺盐柱废墟遗址（第 19 章 24 节后至第 50 章永久显示废墟，绝不再立完好城池！）
        if (drawMonumentShadowAndSprite('sodom_ruins', 218, 160, 298, 0.09)) {
          // 微弱残烟袅袅如烧窑余烬
          for (let i = 0; i < 3; i++) {
            const lift = ((timeSec * 14 + i * 24) % 58) * zoom;
            const sway = Math.sin(timeSec * 2.2 + i * 1.7) * 8 * zoom;
            ctx.fillStyle = `rgba(71, 85, 105, ${Math.max(0, 0.28 - lift / (220 * zoom))})`;
            ctx.beginPath();
            ctx.arc(sway + (i - 1) * 18 * zoom, -52 * zoom - lift, (8 + i * 2.5) * zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          this.drawWalledCity(ctx, zoom * 1.65, true, timeSec);
        }
        break;
      }
      case 'sodom_city':
        if (drawMonumentShadowAndSprite('walled_city', 224, 164, 310, 0.09)) {
          if (opts.sodomBurning) {
            for (let i = 0; i < 6; i++) {
              const lift = ((timeSec * 28 + i * 16) % 86) * zoom;
              const sway = Math.sin(timeSec * 4.2 + i) * 14 * zoom;
              ctx.fillStyle =
                i % 2 === 0 ? 'rgba(239, 68, 68, 0.78)' : 'rgba(30, 41, 59, 0.74)';
              ctx.beginPath();
              ctx.arc(
                sway + (i - 2.5) * 14 * zoom,
                -82 * zoom - lift,
                (11 + i * 3.4) * zoom,
                0,
                Math.PI * 2
              );
              ctx.fill();
            }
          }
        } else {
          this.drawWalledCity(ctx, zoom * 1.85, Boolean(opts.sodomBurning), timeSec);
        }
        break;
      case 'eden_tree':
        if (!drawMonumentShadowAndSprite('sacred_oak', 196, 142, 268, 0.08)) {
          this.drawEdenSanctuary(ctx, zoom * 1.75, timeSec);
        }
        break;
      case 'ark_relic':
        // 创 8:4 后历代停留在亚拉腊雪峰岩脊上的方舟风化古木圣迹旧址
        if (!drawMonumentShadowAndSprite('ark_relic', 238, 174, 324, 0.09)) {
          this.drawNoahsArk(ctx, 100, true, zoom * 1.15, timeSec);
        }
        break;
      case 'ararat_ark':
        if (!drawMonumentShadowAndSprite('noah_ark', 262, 190, 356, 0.09)) {
          this.drawNoahsArk(ctx, 100, true, zoom * 1.25, timeSec);
        }
        this.drawRainbowArc(ctx, zoom * 1.45, timeSec);
        break;
      case 'stone_pillar':
        if (!drawMonumentShadowAndSprite('covenant_pillar', 96, 70, 134, 0.07)) {
          this.drawAnointedPillar(ctx, zoom * 1.2, timeSec);
        }
        break;
      case 'sacred_oak':
        if (!drawMonumentShadowAndSprite('sacred_oak', 178, 130, 246, 0.08)) {
          this.drawMacroSacredOak(ctx, zoom * 1.35, timeSec);
        }
        if (opts.hasCovenantBuilt) {
          ctx.save();
          ctx.translate(46 * zoom, 16 * zoom);
          if (!drawMonumentShadowAndSprite('stone_altar', 84, 62, 114, 0.08)) {
            this.drawStoneAltar(ctx, zoom * 0.95, timeSec);
          }
          ctx.restore();
        }
        break;
      case 'altar': {
        const flick = 0.8 + 0.2 * Math.sin(timeSec * 9.5);
        if (drawMonumentShadowAndSprite('stone_altar', 108, 78, 148, 0.08)) {
          const effMin = zoom < 0.06 ? 18 : zoom < 0.28 ? 78 * (0.22 + ((zoom - 0.06) / 0.22) * 0.78) : 78;
          const sz = Math.max(effMin, Math.min(148, 108 * zoom));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const fg = ctx.createRadialGradient(0, -sz * 0.68, 2, 0, -sz * 0.68, sz * 0.44);
          fg.addColorStop(0, `rgba(255, 248, 220, ${0.62 * flick})`);
          fg.addColorStop(0.45, `rgba(251, 146, 60, ${0.32 * flick})`);
          fg.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(0, -sz * 0.68, sz * 0.44, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          this.drawStoneAltar(ctx, zoom * 1.3, timeSec);
        }
        break;
      }
      case 'well':
        if (!drawMonumentShadowAndSprite('stone_well', 118, 86, 160, 0.08)) {
          this.drawStoneWell(ctx, zoom * 1.32);
        }
        break;
      case 'succoth_booth':
        if (!drawMonumentShadowAndSprite('succoth_booth', 134, 92, 186, 0.08)) {
          this.drawNomadTent(ctx, zoom * 1.15);
        }
        break;
      case 'camp_tent':
        if (
          !drawMonumentShadowAndSprite('nomad_tent_black', 164, 118, 226, 0.06) &&
          !drawMonumentShadowAndSprite('bedouin_tent', 158, 114, 218, 0.08)
        ) {
          this.drawMainTent(ctx, zoom * 1.12, timeSec);
        }
        break;
      default:
        // 温润古驿站石标
        ctx.fillStyle = 'rgba(120, 113, 108, 0.78)';
        ctx.strokeStyle = '#e5c07b';
        ctx.lineWidth = 1.2 * zoom;
        ctx.beginPath();
        ctx.ellipse(0, 2 * zoom, 10 * zoom, 5.5 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
    }

    ctx.restore();
  },

  drawZiggurat(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number): void {
    // 美索不达米亚三层阶梯泥砖大塔庙（乌尔/巴比伦风格）
    const tiers = [
      { w: 38, h: 16, y: 8, light: '#d9a066', dark: '#9a6332', top: '#e4b781' },
      { w: 27, h: 13, y: -6, light: '#c98d52', dark: '#885326', top: '#dcab73' },
      { w: 16, h: 11, y: -18, light: '#2563eb', dark: '#1e3a8a', top: '#3b82f6' }, // 顶层青金石蓝釉神殿（伊什塔尔门/南纳神庙釉色）
    ];
    for (const t of tiers) {
      const hw = t.w * zoom;
      const hh = hw * 0.5;
      const by = t.y * zoom;
      const th = t.h * zoom;

      // 左受光坡面
      ctx.fillStyle = t.light;
      ctx.beginPath();
      ctx.moveTo(-hw, by);
      ctx.lineTo(0, by + hh);
      ctx.lineTo(0, by + hh - th);
      ctx.lineTo(-hw * 0.88, by - th);
      ctx.closePath();
      ctx.fill();

      // 右背光坡面
      ctx.fillStyle = t.dark;
      ctx.beginPath();
      ctx.moveTo(hw, by);
      ctx.lineTo(0, by + hh);
      ctx.lineTo(0, by + hh - th);
      ctx.lineTo(hw * 0.88, by - th);
      ctx.closePath();
      ctx.fill();

      // 平台顶面
      ctx.fillStyle = t.top;
      ctx.beginPath();
      ctx.moveTo(0, by - hh * 0.88 - th);
      ctx.lineTo(hw * 0.88, by - th);
      ctx.lineTo(0, by + hh - th);
      ctx.lineTo(-hw * 0.88, by - th);
      ctx.closePath();
      ctx.fill();
    }

    // 中轴登塔大石阶
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 3.2 * zoom;
    ctx.beginPath();
    ctx.moveTo(0, 26 * zoom);
    ctx.lineTo(0, -14 * zoom);
    ctx.stroke();
  },

  drawBabelTower(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 创11章示拿平原螺旋盘升烧砖高塔 + 缭绕云层
    const levels = 5;
    for (let i = 0; i < levels; i++) {
      const r = (34 - i * 5.2) * zoom;
      const yBase = (10 - i * 10.5) * zoom;
      const h = 11 * zoom;

      ctx.fillStyle = i % 2 === 0 ? '#b45309' : '#92400e';
      ctx.beginPath();
      ctx.ellipse(0, yBase, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#c26a1b';
      ctx.fillRect(-r, yBase - h, r * 2, h);

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(0, yBase - h, r * 0.94, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // 拱门壁龛纹理
      ctx.fillStyle = '#451a03';
      for (let k = -2; k <= 2; k++) {
        ctx.fillRect((k * r * 0.32) - 1.5 * zoom, yBase - h * 0.65, 3 * zoom, 5 * zoom);
      }
    }

    // 塔顶盘旋云雾（象征创11:5–8耶和华降临止工分散）
    const drift = Math.sin(timeSec * 1.4) * 5 * zoom;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.68)';
    ctx.beginPath();
    ctx.ellipse(-8 * zoom + drift, -44 * zoom, 18 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
    ctx.ellipse(10 * zoom - drift, -49 * zoom, 15 * zoom, 5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  drawEgyptianPyramid(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number): void {
    // 古埃及孟菲斯/吉萨双金字塔与金顶方尖碑
    const drawOne = (ox: number, oy: number, w: number, h: number) => {
      const bx = ox * zoom;
      const by = oy * zoom;
      const rw = w * zoom;
      const rh = rw * 0.52;
      const peakY = by - h * zoom;

      // 迎光金黄石灰岩面
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(bx - rw, by);
      ctx.lineTo(bx, by + rh);
      ctx.lineTo(bx, peakY);
      ctx.closePath();
      ctx.fill();

      // 背光暖赭石面
      ctx.fillStyle = '#a16207';
      ctx.beginPath();
      ctx.moveTo(bx + rw, by);
      ctx.lineTo(bx, by + rh);
      ctx.lineTo(bx, peakY);
      ctx.closePath();
      ctx.fill();

      // 闪耀金顶帽石 (Pyramidion)
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(bx - rw * 0.16, peakY + h * zoom * 0.16);
      ctx.lineTo(bx, peakY + h * zoom * 0.24);
      ctx.lineTo(bx + rw * 0.16, peakY + h * zoom * 0.16);
      ctx.lineTo(bx, peakY);
      ctx.closePath();
      ctx.fill();
    };

    drawOne(-20, -4, 22, 28);
    drawOne(8, 5, 32, 42);

    // 安城太阳神庙方尖碑（创41:45 安城祭司）
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-34 * zoom, 12 * zoom);
    ctx.lineTo(-31 * zoom, -16 * zoom);
    ctx.lineTo(-28 * zoom, 12 * zoom);
    ctx.closePath();
    ctx.fill();
  },

  drawWalledCity(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    zoom: number,
    burning: boolean,
    timeSec = 0
  ): void {
    const hw = 28 * zoom;
    const hh = 14 * zoom;
    const wallH = 16 * zoom;

    // 城内石屋群顶
    ctx.fillStyle = burning ? '#451a03' : '#b45309';
    ctx.fillRect(-14 * zoom, -22 * zoom, 13 * zoom, 12 * zoom);
    ctx.fillStyle = burning ? '#7f1d1d' : '#d97706';
    ctx.fillRect(2 * zoom, -26 * zoom, 14 * zoom, 15 * zoom);

    // 左南外城墙
    ctx.fillStyle = burning ? '#57534e' : '#d6c7a9';
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(0, hh - wallH);
    ctx.lineTo(-hw, -wallH);
    ctx.closePath();
    ctx.fill();

    // 右南外城墙
    ctx.fillStyle = burning ? '#44403c' : '#b5a485';
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(0, hh - wallH);
    ctx.lineTo(hw, -wallH);
    ctx.closePath();
    ctx.fill();

    // 拱形城门洞
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.arc(-hw * 0.42, hh * 0.58 - 2 * zoom, 4.5 * zoom, Math.PI, 0);
    ctx.lineTo(-hw * 0.42 + 4.5 * zoom, hh * 0.58 + 3 * zoom);
    ctx.lineTo(-hw * 0.42 - 4.5 * zoom, hh * 0.58 + 1 * zoom);
    ctx.closePath();
    ctx.fill();

    // 四角箭塔墩
    const towers = [
      [-hw, -wallH],
      [0, hh - wallH],
      [hw, -wallH],
    ];
    for (const [tx, ty] of towers) {
      ctx.fillStyle = burning ? '#78716c' : '#e7dcc6';
      ctx.fillRect(tx - 4.5 * zoom, ty - 7 * zoom, 9 * zoom, 11 * zoom);
    }

    if (burning) {
      // 创19:28 平原上的烟气上腾，如同烧窑一般
      for (let i = 0; i < 4; i++) {
        const lift = ((timeSec * 18 + i * 11) % 36) * zoom;
        const sway = Math.sin(timeSec * 4 + i) * 6 * zoom;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(239, 68, 68, 0.75)' : 'rgba(30, 41, 59, 0.68)';
        ctx.beginPath();
        ctx.arc(sway + (i - 1.5) * 7 * zoom, -18 * zoom - lift, (6 + i * 2) * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },

  drawEdenSanctuary(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 四道活水泉源底座
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(0, 4 * zoom, 26 * zoom, 13 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 生命树金褐主干
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-4 * zoom, -24 * zoom, 8 * zoom, 28 * zoom);

    // 璀璨翠金树冠与柔和生命微光
    const glow = 0.25 + 0.12 * Math.sin(timeSec * 2.5);
    ctx.fillStyle = `rgba(250, 204, 21, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, -30 * zoom, 28 * zoom, 0, Math.PI * 2);
    ctx.fill();

    const crowns = [
      { x: -12, y: -26, r: 13, c: '#15803d' },
      { x: 12, y: -26, r: 13, c: '#166534' },
      { x: 0, y: -35, r: 16, c: '#22c55e' },
    ];
    for (const c of crowns) {
      ctx.fillStyle = c.c;
      ctx.beginPath();
      ctx.arc(c.x * zoom, c.y * zoom, c.r * zoom, 0, Math.PI * 2);
      ctx.fill();
    }

    // 生命树金果
    ctx.fillStyle = '#fde047';
    for (const [fx, fy] of [
      [-8, -28],
      [7, -25],
      [0, -37],
      [-4, -33],
      [9, -33],
    ]) {
      ctx.beginPath();
      ctx.arc(fx * zoom, fy * zoom, 2.2 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  drawAnointedPillar(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 伯特利/基列山竖立石柱 + 天梯柔和金光束
    const beamAlpha = 0.14 + 0.08 * Math.sin(timeSec * 2.4);
    const grad = ctx.createLinearGradient(0, -68 * zoom, 0, 6 * zoom);
    grad.addColorStop(0, 'rgba(253, 224, 71, 0)');
    grad.addColorStop(1, `rgba(253, 224, 71, ${beamAlpha})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-16 * zoom, -68 * zoom);
    ctx.lineTo(16 * zoom, -68 * zoom);
    ctx.lineTo(24 * zoom, 6 * zoom);
    ctx.lineTo(-24 * zoom, 6 * zoom);
    ctx.closePath();
    ctx.fill();

    // 基座碎石堆
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(0, 4 * zoom, 15 * zoom, 7.5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 竖立石灰岩柱与顶端膏油光泽
    ctx.fillStyle = '#e7e5e4';
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 1.4 * zoom;
    ctx.beginPath();
    ctx.moveTo(-6.5 * zoom, 4 * zoom);
    ctx.lineTo(-5 * zoom, -26 * zoom);
    ctx.quadraticCurveTo(0, -32 * zoom, 5 * zoom, -26 * zoom);
    ctx.lineTo(6.5 * zoom, 4 * zoom);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, -25 * zoom, 4.2 * zoom, 2.5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  drawMacroSacredOak(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 示剑摩利橡树 / 希伯仑幔利古橡树
    const sway = Math.sin(timeSec * 1.8) * 1.5 * zoom;
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(-4.5 * zoom, -20 * zoom, 9 * zoom, 24 * zoom);
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(-11 * zoom + sway, -24 * zoom, 13 * zoom, 0, Math.PI * 2);
    ctx.arc(11 * zoom + sway, -23 * zoom, 13 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(sway, -31 * zoom, 16 * zoom, 0, Math.PI * 2);
    ctx.fill();
  },

  drawRainbowArc(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    const alpha = 0.42 + 0.15 * Math.sin(timeSec * 1.6);
    const colors = [
      `rgba(239, 68, 68, ${alpha})`,
      `rgba(250, 204, 21, ${alpha})`,
      `rgba(34, 197, 94, ${alpha})`,
      `rgba(56, 189, 248, ${alpha})`,
    ];
    colors.forEach((c, idx) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.2 * zoom;
      ctx.beginPath();
      ctx.arc(0, -14 * zoom, (48 - idx * 2.6) * zoom, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    });
  },

  /** 绘制悬浮引路的「圣言烈火 / 荆棘圣火」单位 */
  drawHolyFireUnit(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    const hover = Math.sin(timeSec * 4.2) * 3.5 * zoom;
    const pulse = 0.74 + 0.26 * Math.sin(timeSec * 6.5);

    // 地面暖金光晕投影
    const gGrad = ctx.createRadialGradient(0, 2 * zoom, 2 * zoom, 0, 2 * zoom, 32 * zoom);
    gGrad.addColorStop(0, `rgba(251, 191, 36, ${0.52 * pulse})`);
    gGrad.addColorStop(0.55, `rgba(249, 115, 22, ${0.22 * pulse})`);
    gGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2 * zoom, 32 * zoom, 16 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    const fireSz = Math.max(46, Math.min(76, 56 * zoom));
    if (
      drawHdSpriteCentered(ctx, 'holy_fire', {
        sizePx: fireSz,
        offsetY: hover,
        scaleX: 1 + Math.sin(timeSec * 9.5) * 0.035,
        scaleY: 1 + Math.cos(timeSec * 8.2) * 0.045,
        anchorBottomRatio: 0.06,
      })
    ) {
      for (let i = 0; i < 4; i++) {
        const p = (timeSec * 1.3 + i * 0.25) % 1;
        const sx = Math.sin(timeSec * 5 + i * 2.1) * 9 * zoom;
        const sy = hover - fireSz * (0.65 + p * 0.42);
        ctx.fillStyle = `rgba(254, 240, 138, ${(1 - p) * 0.9})`;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1.4, (2.2 - p * 1.1) * zoom), 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // 外层赤橙烈焰光轮
    const fY = -18 * zoom + hover;
    const aura = ctx.createRadialGradient(0, fY, 2 * zoom, 0, fY, 22 * zoom);
    aura.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    aura.addColorStop(0.35, 'rgba(251, 191, 36, 0.75)');
    aura.addColorStop(0.7, 'rgba(234, 88, 12, 0.35)');
    aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, fY, 22 * zoom, 0, Math.PI * 2);
    ctx.fill();

    // 三重跃动火舌
    const flick1 = Math.sin(timeSec * 11) * 3 * zoom;
    const flick2 = Math.cos(timeSec * 9.5) * 2.5 * zoom;

    ctx.fillStyle = 'rgba(234, 88, 12, 0.92)';
    ctx.beginPath();
    ctx.moveTo(-9 * zoom, fY + 8 * zoom);
    ctx.quadraticCurveTo(-11 * zoom, fY - 8 * zoom, flick1, fY - 22 * zoom);
    ctx.quadraticCurveTo(11 * zoom, fY - 8 * zoom, 9 * zoom, fY + 8 * zoom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.beginPath();
    ctx.moveTo(-6 * zoom, fY + 6 * zoom);
    ctx.quadraticCurveTo(-6 * zoom, fY - 6 * zoom, -flick2, fY - 16 * zoom);
    ctx.quadraticCurveTo(6 * zoom, fY - 6 * zoom, 6 * zoom, fY + 6 * zoom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(0, fY, 3.6 * zoom, 6.5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 升腾火星微粒
    for (let i = 0; i < 4; i++) {
      const p = ((timeSec * 1.4 + i * 0.25) % 1);
      const sx = Math.sin(timeSec * 5 + i * 2.1) * 8 * zoom;
      const sy = fY - (8 + p * 22) * zoom;
      ctx.fillStyle = `rgba(254, 240, 138, ${(1 - p) * 0.9})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (2.1 - p * 1.2) * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  },

};
