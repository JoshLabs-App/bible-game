import { HALF_H, HALF_W } from '../../engine/isometric';
import { Building } from '../../types';
import { drawHdSpriteCentered } from '../hdSprites';
import type { ProceduralRenderer } from '../proceduralRenderer';

export const proceduralCampBuildingMethods = {
  drawBuilding(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    b: Building,
    centerSx: number,
    centerSy: number,
    zoom: number,
    selected: boolean,
    timeSec: number,
    isFamine = false
  ): void {
    ctx.save();
    ctx.translate(centerSx, centerSy);

    const footprintW = b.size * HALF_W * zoom;
    const footprintH = b.size * HALF_H * zoom;

    // 选中绿框菱形底座
    if (selected) {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.2 * zoom;
      ctx.beginPath();
      ctx.moveTo(0, -footprintH);
      ctx.lineTo(footprintW, 0);
      ctx.lineTo(0, footprintH);
      ctx.lineTo(-footprintW, 0);
      ctx.closePath();
      ctx.stroke();
    }

    // 尚未完工且不是挪亚方舟（方舟有专属三阶段宏大造船过程）
    if (!b.completed && b.kind !== 'ark') {
      this.drawConstructionSite(ctx, footprintW, footprintH, b.progress, zoom);
      ctx.restore();
      return;
    }

    // 底部等轴测柔和环境阴影（先压扁坐标系再画径向渐变，避免硬边黑椭圆）
    if (b.kind !== 'farm') {
      ctx.save();
      ctx.translate(3 * zoom, 3 * zoom);
      ctx.scale(1, 0.48);
      const bShR = footprintW * 0.72;
      const bGrad = ctx.createRadialGradient(0, 0, bShR * 0.15, 0, 0, bShR);
      bGrad.addColorStop(0, 'rgba(30, 20, 10, 0.22)');
      bGrad.addColorStop(0.65, 'rgba(30, 20, 10, 0.09)');
      bGrad.addColorStop(1, 'rgba(30, 20, 10, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(0, 0, bShR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    switch (b.kind) {
      case 'main_tent':
        if (
          !drawHdSpriteCentered(ctx, 'bedouin_tent', {
            sizePx: Math.max(126, Math.min(238, 174 * zoom)),
            anchorBottomRatio: 0.08,
          })
        ) {
          this.drawMainTent(ctx, zoom * 1.18, timeSec);
        }
        break;
      case 'tent':
        if (
          !drawHdSpriteCentered(ctx, 'bedouin_tent', {
            sizePx: Math.max(92, Math.min(176, 128 * zoom)),
            anchorBottomRatio: 0.08,
          })
        ) {
          this.drawNomadTent(ctx, zoom * 1.12);
        }
        break;
      case 'altar':
        if (
          !drawHdSpriteCentered(ctx, 'stone_altar', {
            sizePx: Math.max(82, Math.min(156, 114 * zoom)),
            anchorBottomRatio: 0.08,
          })
        ) {
          this.drawStoneAltar(ctx, zoom * 1.25, timeSec);
        }
        break;
      case 'well':
        if (
          !drawHdSpriteCentered(ctx, 'stone_well', {
            sizePx: Math.max(88, Math.min(168, 124 * zoom)),
            anchorBottomRatio: 0.08,
          })
        ) {
          this.drawStoneWell(ctx, zoom * 1.25);
        }
        break;
      case 'farm':
        this.drawWheatFarm(ctx, footprintW, footprintH, zoom, timeSec, isFamine);
        break;
      case 'granary':
        if (
          !drawHdSpriteCentered(ctx, 'royal_granary', {
            sizePx: Math.max(148, Math.min(286, 206 * zoom)),
            anchorBottomRatio: 0.09,
          })
        ) {
          this.drawGranary(ctx, zoom * 1.75);
        }
        break;
      case 'barracks':
        this.drawBarracks(ctx, zoom * 1.35);
        break;
      case 'ark':
        if (
          b.completed &&
          drawHdSpriteCentered(ctx, 'noah_ark', {
            sizePx: Math.max(210, Math.min(390, 290 * zoom)),
            offsetY: Math.sin(timeSec * 2) * 2.0 * zoom,
            anchorBottomRatio: 0.09,
          })
        ) {
          break;
        }
        this.drawNoahsArk(ctx, b.progress, b.completed, zoom * 1.32, timeSec);
        break;
    }

    // 生产队列进度条
    if (b.trainQueue.length > 0) {
      const q = b.trainQueue[0];
      const pct = Math.min(1, q.progress / q.duration);
      const barW = 48 * zoom;
      const barY = -56 * zoom;
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(-barW * 0.5, barY, barW, 5 * zoom);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-barW * 0.5 + 1, barY + 1, (barW - 2) * pct, 3 * zoom);
    }

    ctx.restore();
  },

  drawConstructionSite(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    fw: number,
    fh: number,
    progress: number,
    zoom: number
  ): void {
    // 平整黄土地基
    ctx.fillStyle = 'rgba(146, 108, 62, 0.72)';
    ctx.strokeStyle = '#d99b26';
    ctx.lineWidth = 1.2 * zoom;
    ctx.beginPath();
    ctx.moveTo(0, -fh * 0.85);
    ctx.lineTo(fw * 0.85, 0);
    ctx.lineTo(0, fh * 0.85);
    ctx.lineTo(-fw * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 四角木桩与脚手架横梁
    const postH = (10 + (progress / 100) * 18) * zoom;
    const posts = [
      [0, -fh * 0.65],
      [fw * 0.65, 0],
      [0, fh * 0.65],
      [-fw * 0.65, 0],
    ];
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3 * zoom;
    for (const [px, py] of posts) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - postH);
      ctx.stroke();
    }

    if (progress > 25) {
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.6 * zoom;
      ctx.beginPath();
      ctx.moveTo(posts[0][0], posts[0][1] - postH * 0.8);
      ctx.lineTo(posts[1][0], posts[1][1] - postH * 0.8);
      ctx.lineTo(posts[2][0], posts[2][1] - postH * 0.8);
      ctx.lineTo(posts[3][0], posts[3][1] - postH * 0.8);
      ctx.closePath();
      ctx.stroke();
    }

    // 进度条
    const barW = 46 * zoom;
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(-barW * 0.5, -postH - 18 * zoom, barW, 6 * zoom);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-barW * 0.5 + 1, -postH - 18 * zoom + 1, (barW - 2) * (progress / 100), 4 * zoom);
  },

  drawMainTent(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 挂毯地席底座
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.moveTo(0, -34 * zoom);
    ctx.lineTo(68 * zoom, 0);
    ctx.lineTo(0, 34 * zoom);
    ctx.lineTo(-68 * zoom, 0);
    ctx.closePath();
    ctx.fill();

    // 立体族长双脊金纹深蓝大帐
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.moveTo(-48 * zoom, 4 * zoom);
    ctx.lineTo(-22 * zoom, -38 * zoom);
    ctx.lineTo(22 * zoom, -38 * zoom);
    ctx.lineTo(48 * zoom, 4 * zoom);
    ctx.lineTo(0, 24 * zoom);
    ctx.closePath();
    ctx.fill();

    // 迎光面暖金披毡
    ctx.fillStyle = '#295282';
    ctx.beginPath();
    ctx.moveTo(-48 * zoom, 4 * zoom);
    ctx.lineTo(-22 * zoom, -38 * zoom);
    ctx.lineTo(0, -28 * zoom);
    ctx.lineTo(0, 24 * zoom);
    ctx.closePath();
    ctx.fill();

    // 金色圣约纹饰横带
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.4 * zoom;
    ctx.beginPath();
    ctx.moveTo(-22 * zoom, -38 * zoom);
    ctx.lineTo(22 * zoom, -38 * zoom);
    ctx.stroke();

    // 大帐门帘暖火光
    const glow = 0.75 + 0.25 * Math.sin(timeSec * 4);
    ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
    ctx.beginPath();
    ctx.moveTo(-10 * zoom, 19 * zoom);
    ctx.lineTo(0, -4 * zoom);
    ctx.lineTo(10 * zoom, 19 * zoom);
    ctx.closePath();
    ctx.fill();

    // 帐顶旌旗
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.8 * zoom;
    ctx.beginPath();
    ctx.moveTo(0, -38 * zoom);
    ctx.lineTo(0, -52 * zoom);
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(0, -52 * zoom);
    ctx.lineTo(12 * zoom, -48 * zoom);
    ctx.lineTo(0, -44 * zoom);
    ctx.closePath();
    ctx.fill();
  },

  drawNomadTent(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number): void {
    // 黑山羊绒游牧帐棚（歌 1:5 基达的帐棚）
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.moveTo(-32 * zoom, 4 * zoom);
    ctx.lineTo(-10 * zoom, -24 * zoom);
    ctx.lineTo(14 * zoom, -22 * zoom);
    ctx.lineTo(32 * zoom, 4 * zoom);
    ctx.lineTo(0, 16 * zoom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.moveTo(-32 * zoom, 4 * zoom);
    ctx.lineTo(-10 * zoom, -24 * zoom);
    ctx.lineTo(2 * zoom, 15 * zoom);
    ctx.closePath();
    ctx.fill();

    // 赭红织带与门洞
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2 * zoom;
    ctx.beginPath();
    ctx.moveTo(-10 * zoom, -24 * zoom);
    ctx.lineTo(14 * zoom, -22 * zoom);
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(4 * zoom, 14 * zoom);
    ctx.lineTo(12 * zoom, -4 * zoom);
    ctx.lineTo(20 * zoom, 9 * zoom);
    ctx.closePath();
    ctx.fill();
  },

  drawStoneAltar(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number, timeSec: number): void {
    // 创世记天然原石叠砌祭坛（出 20:25 不可用凿成的石头）
    const stones = [
      { x: -16, y: 2, rx: 10, ry: 6, c: '#78716c' },
      { x: 0, y: 6, rx: 12, ry: 6.5, c: '#a8a29e' },
      { x: 15, y: 2, rx: 10, ry: 6, c: '#57534e' },
      { x: -9, y: -5, rx: 10, ry: 5.5, c: '#a8a29e' },
      { x: 9, y: -5, rx: 10, ry: 5.5, c: '#78716c' },
      { x: 0, y: -11, rx: 12, ry: 6, c: '#d6d3d1' },
    ];
    for (const s of stones) {
      ctx.fillStyle = s.c;
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1 * zoom;
      ctx.beginPath();
      ctx.ellipse(s.x * zoom, s.y * zoom, s.rx * zoom, s.ry * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 燔祭柴薪
    ctx.strokeStyle = '#5c3a21';
    ctx.lineWidth = 2.5 * zoom;
    ctx.beginPath();
    ctx.moveTo(-7 * zoom, -13 * zoom);
    ctx.lineTo(7 * zoom, -16 * zoom);
    ctx.moveTo(7 * zoom, -12 * zoom);
    ctx.lineTo(-7 * zoom, -16 * zoom);
    ctx.stroke();

    // 实时跃动的圣坛火焰
    const flicker = Math.sin(timeSec * 11) * 2.5 * zoom;
    ctx.fillStyle = 'rgba(249, 115, 22, 0.92)';
    ctx.beginPath();
    ctx.moveTo(-6 * zoom, -15 * zoom);
    ctx.quadraticCurveTo(-2 * zoom, -32 * zoom + flicker, 0, -34 * zoom - flicker);
    ctx.quadraticCurveTo(5 * zoom, -28 * zoom, 6 * zoom, -15 * zoom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, -20 * zoom, 3.2 * zoom, 6 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  },

  drawStoneWell(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number): void {
    // 石砌活水井与饮羊水槽
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(0, 3 * zoom, 18 * zoom, 10 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(0, -3 * zoom, 18 * zoom, 9 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 井口活水
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(0, -3 * zoom, 12 * zoom, 5.5 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    // 木制轱辘立架
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6 * zoom;
    ctx.beginPath();
    ctx.moveTo(-11 * zoom, -4 * zoom);
    ctx.lineTo(-11 * zoom, -25 * zoom);
    ctx.lineTo(11 * zoom, -25 * zoom);
    ctx.lineTo(11 * zoom, -4 * zoom);
    ctx.stroke();

    // 饮羊石槽
    ctx.fillStyle = '#78716c';
    ctx.fillRect(14 * zoom, 2 * zoom, 14 * zoom, 6 * zoom);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(15.5 * zoom, 3 * zoom, 11 * zoom, 3 * zoom);
  },

  drawWheatFarm(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    fw: number,
    fh: number,
    zoom: number,
    timeSec: number,
    isFamine: boolean
  ): void {
    // 耕地底座
    ctx.fillStyle = isFamine ? '#6b5335' : '#4a3520';
    ctx.beginPath();
    ctx.moveTo(0, -fh * 0.92);
    ctx.lineTo(fw * 0.92, 0);
    ctx.lineTo(0, fh * 0.92);
    ctx.lineTo(-fw * 0.92, 0);
    ctx.closePath();
    ctx.fill();

    // 整齐的金黄麦浪条垄
    const sway = Math.sin(timeSec * 2.5) * 1.6 * zoom;
    const rows = isFamine ? 4 : 7;
    for (let r = -rows; r <= rows; r += 2) {
      for (let c = -rows; c <= rows; c += 2) {
        const u = r / (rows + 2);
        const v = c / (rows + 2);
        const px = (u - v) * fw * 0.42;
        const py = (u + v) * fh * 0.42;
        ctx.strokeStyle = isFamine ? '#a16207' : '#facc15';
        ctx.lineWidth = 1.6 * zoom;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + sway, py - (isFamine ? 5 : 10) * zoom);
        ctx.stroke();
      }
    }
  },

  drawGranary(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number): void {
    // 埃及与古近东三圆顶泥砖王室粮仓
    const domes = [
      { x: -12, y: 2, w: 13, h: 24, c: '#b45309' },
      { x: 12, y: 2, w: 13, h: 24, c: '#92400e' },
      { x: 0, y: 7, w: 15, h: 30, c: '#d97706' },
    ];
    for (const d of domes) {
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.moveTo((d.x - d.w) * zoom, d.y * zoom);
      ctx.quadraticCurveTo((d.x - d.w) * zoom, (d.y - d.h) * zoom, d.x * zoom, (d.y - d.h) * zoom);
      ctx.quadraticCurveTo((d.x + d.w) * zoom, (d.y - d.h) * zoom, (d.x + d.w) * zoom, d.y * zoom);
      ctx.closePath();
      ctx.fill();

      // 顶部投粮口
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(d.x * zoom, (d.y - d.h + 3) * zoom, 3.5 * zoom, 2 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 侧靠木梯
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.4 * zoom;
    ctx.beginPath();
    ctx.moveTo(-14 * zoom, 9 * zoom);
    ctx.lineTo(-4 * zoom, -18 * zoom);
    ctx.moveTo(-10 * zoom, 10 * zoom);
    ctx.lineTo(0, -17 * zoom);
    ctx.stroke();
  },

  drawBarracks(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, zoom: number): void {
    // 318精练壮丁军帐
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-42 * zoom, 4 * zoom);
    ctx.lineTo(-14 * zoom, -32 * zoom);
    ctx.lineTo(18 * zoom, -30 * zoom);
    ctx.lineTo(42 * zoom, 4 * zoom);
    ctx.lineTo(0, 20 * zoom);
    ctx.closePath();
    ctx.fill();

    // 青铜圆盾纹章与武器矛架
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5 * zoom;
    ctx.beginPath();
    ctx.arc(-8 * zoom, -8 * zoom, 6.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.8 * zoom;
    for (let i = 0; i < 3; i++) {
      const lx = (18 + i * 6) * zoom;
      ctx.beginPath();
      ctx.moveTo(lx, 12 * zoom);
      ctx.lineTo(lx - 3 * zoom, -18 * zoom);
      ctx.stroke();
    }
  },

  drawNoahsArk(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    progress: number,
    completed: boolean,
    zoom: number,
    timeSec: number
  ): void {
    const bob = completed ? Math.sin(timeSec * 2) * 2.0 * zoom : 0;
    ctx.save();
    ctx.translate(0, bob);

    // 创 6:14–16 歌斐木长方体箱形方舟（Tebah：300x50x30肘，平直木板、内外抹松香、无弯翘帆船船头！）
    ctx.fillStyle = '#3b2314';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.0 * zoom;
    ctx.fillRect(-84 * zoom, -10 * zoom, 168 * zoom, 24 * zoom);
    ctx.strokeRect(-84 * zoom, -10 * zoom, 168 * zoom, 24 * zoom);

    if (progress >= 35 || completed) {
      ctx.fillStyle = '#29180e';
      ctx.fillRect(-84 * zoom, -42 * zoom, 168 * zoom, 34 * zoom);
      ctx.strokeStyle = '#5c3a21';
      ctx.strokeRect(-84 * zoom, -42 * zoom, 168 * zoom, 34 * zoom);
    }

    if (progress >= 75 || completed) {
      // 低坡长方体顶盖与上边留一肘透光处（创 6:16）
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(-76 * zoom, -52 * zoom, 152 * zoom, 10 * zoom);
      ctx.fillStyle = '#5d4037';
      ctx.beginPath();
      ctx.moveTo(-82 * zoom, -52 * zoom);
      ctx.lineTo(0, -64 * zoom);
      ctx.lineTo(82 * zoom, -52 * zoom);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      for (let i = -5; i <= 5; i++) {
        ctx.fillRect((i * 12 - 3) * zoom, -49 * zoom, 6 * zoom, 3.5 * zoom);
      }

      // 侧面方舟木门（关闭状态）
      ctx.fillStyle = '#1c1008';
      ctx.fillRect(-9 * zoom, -26 * zoom, 18 * zoom, 24 * zoom);
    }

    if (!completed) {
      const barW = 90 * zoom;
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(-barW * 0.5, -78 * zoom, barW, 8 * zoom);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-barW * 0.5 + 1, -78 * zoom + 1, (barW - 2) * (progress / 100), 6 * zoom);
    }

    ctx.restore();
  },

};
