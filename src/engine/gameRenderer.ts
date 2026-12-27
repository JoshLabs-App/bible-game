import { ProceduralRenderer } from '../assets/proceduralRenderer';
import { GameWorld } from '../game/gameWorld';
import { BUILDING_SPECS } from '../game/scenarios';
import {
  CameraState,
  gridToWorld,
  HALF_H,
  HALF_W,
  screenToGrid,
  TILE_H,
  worldToScreen,
} from './isometric';

export interface SelectionBox {
  active: boolean;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

export class GameRenderer {
  private proc: ProceduralRenderer;

  constructor() {
    this.proc = new ProceduralRenderer();
  }

  public renderMain(
    ctx: CanvasRenderingContext2D,
    world: GameWorld,
    cam: CameraState,
    hoverGrid: { gx: number; gy: number } | null,
    selBox: SelectionBox
  ): void {
    const W = cam.viewportW;
    const H = cam.viewportH;

    // 古老近东夜空/深邃边界底色
    ctx.fillStyle = '#0c1218';
    ctx.fillRect(0, 0, W, H);

    // 1. 绘制等轴测地表与战争迷雾底层
    const marginX = 90 * cam.zoom;
    const marginY = 90 * cam.zoom;

    for (let gy = 0; gy < world.mapSize; gy++) {
      for (let gx = 0; gx < world.mapSize; gx++) {
        const fogState = world.fog[gy][gx];
        const { wx, wy } = gridToWorld(gx, gy);
        const { sx, sy } = worldToScreen(wx, wy, cam);

        if (sx < -marginX || sx > W + marginX || sy < -marginY || sy > H + marginY) {
          continue;
        }

        if (fogState === 0) {
          // 未探索区域：深羊皮古卷黑褐迷雾菱形
          ctx.fillStyle = '#11161d';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + HALF_W * cam.zoom, sy + HALF_H * cam.zoom);
          ctx.lineTo(sx, sy + TILE_H * cam.zoom);
          ctx.lineTo(sx - HALF_W * cam.zoom, sy + HALF_H * cam.zoom);
          ctx.closePath();
          ctx.fill();
          continue;
        }

        this.proc.drawTile(
          ctx,
          world.terrains[gy][gx],
          gx,
          gy,
          sx,
          sy,
          cam.zoom,
          world.timeSec,
          world.floodLevel
        );

        if (fogState === 1) {
          // 已探索但不在当前视野：经典半透明战争迷雾
          ctx.fillStyle = 'rgba(12, 18, 28, 0.48)';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + HALF_W * cam.zoom, sy + HALF_H * cam.zoom);
          ctx.lineTo(sx, sy + TILE_H * cam.zoom);
          ctx.lineTo(sx - HALF_W * cam.zoom, sy + HALF_H * cam.zoom);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 2. 建筑放置 2:1 等轴测蓝图虚影（Blueprint Ghost）
    if (world.placementKind && hoverGrid) {
      const spec = BUILDING_SPECS[world.placementKind];
      const gx = Math.floor(hoverGrid.gx);
      const gy = Math.floor(hoverGrid.gy);
      const valid = world.canPlaceBuilding(world.placementKind, gx, gy) && world.canAfford(spec.cost);

      for (let y = gy; y < gy + spec.size; y++) {
        for (let x = gx; x < gx + spec.size; x++) {
          const { wx, wy } = gridToWorld(x, y);
          const { sx, sy } = worldToScreen(wx, wy, cam);
          ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.36)' : 'rgba(248, 113, 113, 0.42)';
          ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + HALF_W * cam.zoom, sy + HALF_H * cam.zoom);
          ctx.lineTo(sx, sy + TILE_H * cam.zoom);
          ctx.lineTo(sx - HALF_W * cam.zoom, sy + HALF_H * cam.zoom);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 3. Y-Sorting 画家算法深度排序（地标、树木矿石、建筑、人物百兽统一按 gx+gy 深度排列）
    interface DrawCmd {
      depth: number;
      draw: () => void;
    }
    const drawList: DrawCmd[] = [];

    for (const lm of world.landmarks) {
      if (world.fog[lm.gy]?.[lm.gx] === 0) continue;
      const { wx, wy } = gridToWorld(lm.gx, lm.gy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < -150 || sx > W + 150 || sy < -150 || sy > H + 150) continue;
      drawList.push({
        depth: lm.gx + lm.gy + 0.1,
        draw: () => this.proc.drawLandmark(ctx, lm, sx, sy, cam.zoom, world.timeSec),
      });
    }

    for (const node of world.nodes) {
      const fogState = world.fog[node.gy]?.[node.gx] ?? 0;
      if (fogState === 0) continue;
      const { wx, wy } = gridToWorld(node.gx, node.gy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < -100 || sx > W + 100 || sy < -100 || sy > H + 100) continue;
      drawList.push({
        depth: node.gx + node.gy + 0.5,
        draw: () => {
          ctx.save();
          if (fogState === 1) ctx.globalAlpha = 0.58;
          this.proc.drawResourceNode(ctx, node, sx, sy, cam.zoom, world.timeSec);
          ctx.restore();
        },
      });
    }

    for (const b of world.buildings) {
      const cgx = b.gx + b.size * 0.5;
      const cgy = b.gy + b.size * 0.5;
      const fogState = world.fog[Math.min(world.mapSize - 1, Math.floor(cgy))]?.[
        Math.min(world.mapSize - 1, Math.floor(cgx))
      ] ?? 0;
      if (fogState === 0) continue;

      const { wx, wy } = gridToWorld(cgx, cgy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < -220 || sx > W + 220 || sy < -220 || sy > H + 220) continue;

      drawList.push({
        depth: b.kind === 'farm' ? cgx + cgy - 2.0 : cgx + cgy + b.size * 0.35,
        draw: () =>
          this.proc.drawBuilding(
            ctx,
            b,
            sx,
            sy,
            cam.zoom,
            world.selectedBuildingId === b.id,
            world.timeSec,
            world.isFamine
          ),
      });
    }

    for (const u of world.units) {
      if (u.boarded) continue;
      const fgx = Math.max(0, Math.min(world.mapSize - 1, Math.floor(u.x)));
      const fgy = Math.max(0, Math.min(world.mapSize - 1, Math.floor(u.y)));
      const fogState = world.fog[fgy]?.[fgx] ?? 0;
      if (u.faction !== 'player' && fogState !== 2) continue;

      const { wx, wy } = gridToWorld(u.x, u.y);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < -90 || sx > W + 90 || sy < -90 || sy > H + 90) continue;

      drawList.push({
        depth: u.x + u.y + 0.2,
        draw: () =>
          this.proc.drawUnit(
            ctx,
            u,
            sx,
            sy,
            cam.zoom,
            world.selectedUnitIds.has(u.id),
            world.timeSec
          ),
      });
    }

    drawList.sort((a, b) => a.depth - b.depth);
    for (const item of drawList) {
      item.draw();
    }

    // 4. 地面点击环、圣坛青烟与飘字特效
    for (const fx of world.effects) {
      const { wx, wy } = gridToWorld(fx.x, fx.y);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      const alpha = Math.max(0, fx.life / fx.maxLife);

      if (fx.kind === 'click_ring') {
        const r = (1 - alpha) * 22 * cam.zoom + 5;
        ctx.save();
        ctx.strokeStyle = fx.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sx, sy, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'smoke') {
        ctx.save();
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(sx, sy - fx.z * cam.zoom, (fx.size + (1 - alpha) * 6) * cam.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (fx.kind === 'text' && fx.text) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        ctx.font = `600 ${Math.round(fx.size)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillText(fx.text, sx + 1, sy - fx.z * cam.zoom + 1);
        ctx.fillStyle = fx.color;
        ctx.fillText(fx.text, sx, sy - fx.z * cam.zoom);
        ctx.restore();
      }
    }

    // 5. 大洪水降雨氛围丝线特效（第一幕阶段2）
    if (world.floodLevel > 0.05) {
      ctx.save();
      ctx.fillStyle = `rgba(15, 32, 55, ${world.floodLevel * 0.28})`;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.2;
      const rainCount = 85;
      for (let i = 0; i < rainCount; i++) {
        const rx = ((i * 97 + world.timeSec * 360) % (W + 100)) - 50;
        const ry = ((i * 53 + world.timeSec * 680) % (H + 100)) - 50;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 9, ry + 22);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. 创 9:13 云中彩虹立约壮丽特效
    if (world.showRainbow) {
      ctx.save();
      const colors = [
        'rgba(239, 68, 68, 0.30)',
        'rgba(249, 115, 22, 0.30)',
        'rgba(250, 204, 21, 0.30)',
        'rgba(34, 197, 94, 0.30)',
        'rgba(56, 189, 248, 0.30)',
        'rgba(168, 85, 247, 0.30)',
      ];
      colors.forEach((col, idx) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.88, Math.min(W, H) * 0.72 - idx * 9, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 7. 经典《帝国时代》左键拖拽框选绿框
    if (selBox.active) {
      const x = Math.min(selBox.startX, selBox.curX);
      const y = Math.min(selBox.startY, selBox.curY);
      const w = Math.abs(selBox.curX - selBox.startX);
      const h = Math.abs(selBox.curY - selBox.startY);
      ctx.save();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  /** 绘制右下角经典 45° 菱形等轴测小地图 */
  public renderMinimap(
    mctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    world: GameWorld,
    cam: CameraState
  ): void {
    mctx.clearRect(0, 0, canvasW, canvasH);
    mctx.fillStyle = '#0b1017';
    mctx.fillRect(0, 0, canvasW, canvasH);

    const N = world.mapSize;
    const halfW = canvasW * 0.47;
    const halfH = canvasH * 0.45;
    const cx = canvasW * 0.5;
    const topY = canvasH * 0.05;

    const gridToMini = (gx: number, gy: number) => {
      const u = gx / N;
      const v = gy / N;
      return {
        mx: cx + (u - v) * halfW,
        my: topY + (u + v) * halfH,
      };
    };

    // 地貌像素点阵
    const step = 1;
    const dotW = Math.max(2.5, ( canvasW / N ) * 0.9);
    const dotH = Math.max(1.8, ( canvasH / N ) * 0.65);

    const terrainColors: Record<string, string> = {
      grass: '#4d7c32',
      fertile: '#3d6327',
      sand: '#c7a265',
      water: '#1d6385',
      shallows: '#4495b5',
      rock: '#78756e',
    };

    for (let gy = 0; gy < N; gy += step) {
      for (let gx = 0; gx < N; gx += step) {
        const f = world.fog[gy][gx];
        const { mx, my } = gridToMini(gx, gy);
        if (f === 0) {
          mctx.fillStyle = '#151c26';
        } else {
          mctx.fillStyle = terrainColors[world.terrains[gy][gx]] || '#4d7c32';
          if (f === 1) mctx.globalAlpha = 0.55;
        }
        mctx.fillRect(mx - dotW * 0.5, my, dotW, dotH);
        mctx.globalAlpha = 1;
      }
    }

    // 圣经地标亮点
    for (const lm of world.landmarks) {
      if (world.fog[lm.gy]?.[lm.gx] === 0 && !lm.discovered) continue;
      const { mx, my } = gridToMini(lm.gx, lm.gy);
      mctx.fillStyle = lm.visualKind === 'enemy_camp' ? '#ef4444' : '#fbbf24';
      mctx.beginPath();
      mctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      mctx.fill();
    }

    // 建筑方点
    for (const b of world.buildings) {
      const { mx, my } = gridToMini(b.gx + b.size * 0.5, b.gy + b.size * 0.5);
      mctx.fillStyle = '#38bdf8';
      mctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
    }

    // 单位光点
    for (const u of world.units) {
      if (u.boarded) continue;
      const fg = world.fog[Math.floor(u.y)]?.[Math.floor(u.x)] ?? 0;
      if (u.faction !== 'player' && fg !== 2) continue;
      const { mx, my } = gridToMini(u.x, u.y);
      mctx.fillStyle =
        u.faction === 'enemy'
          ? '#ef4444'
          : u.kind === 'patriarch'
          ? '#fde047'
          : '#4ade80';
      mctx.fillRect(mx - 1.8, my - 1.8, 3.6, 3.6);
    }

    // 菱形金色外框
    mctx.strokeStyle = '#b4833e';
    mctx.lineWidth = 1.6;
    mctx.beginPath();
    mctx.moveTo(cx, topY);
    mctx.lineTo(cx + halfW, topY + halfH);
    mctx.lineTo(cx, topY + halfH * 2);
    mctx.lineTo(cx - halfW, topY + halfH);
    mctx.closePath();
    mctx.stroke();

    // 当前镜头白色视口框
    const tl = screenToGrid(0, 0, cam);
    const br = screenToGrid(cam.viewportW, cam.viewportH, cam);
    const p1 = gridToMini(tl.gx, tl.gy);
    const p2 = gridToMini(br.gx, br.gy);
    const rw = Math.max(18, Math.abs(p2.mx - p1.mx));
    const rh = Math.max(12, Math.abs(p2.my - p1.my));
    const centerGrid = screenToGrid(cam.viewportW * 0.5, cam.viewportH * 0.5, cam);
    const pc = gridToMini(centerGrid.gx, centerGrid.gy);

    mctx.strokeStyle = '#ffffff';
    mctx.lineWidth = 1.3;
    mctx.strokeRect(pc.mx - rw * 0.5, pc.my - rh * 0.5, rw, rh);
  }

  /** 小地图屏幕像素反推网格坐标 */
  public minimapToGrid(
    mx: number,
    my: number,
    canvasW: number,
    canvasH: number,
    mapSize: number
  ): { gx: number; gy: number } {
    const halfW = canvasW * 0.47;
    const halfH = canvasH * 0.45;
    const cx = canvasW * 0.5;
    const topY = canvasH * 0.05;

    const dx = (mx - cx) / halfW;
    const dy = (my - topY) / halfH;
    const u = (dy + dx) * 0.5;
    const v = (dy - dx) * 0.5;

    return {
      gx: Math.max(1, Math.min(mapSize - 2, u * mapSize)),
      gy: Math.max(1, Math.min(mapSize - 2, v * mapSize)),
    };
  }
}
