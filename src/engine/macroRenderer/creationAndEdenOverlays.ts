import { drawHdSpriteCentered } from '../../assets/hdSprites';
import { MacroWorld } from '../../game/macroWorld';
import { CameraState, gridToWorld, worldToScreen } from '../isometric';
import { creatPos, EDEN_FOUR_RIVERS, edenPos } from './constantsAndState';
import type { MacroRenderer } from '../macroRenderer';

export const macroCreationAndEdenMethods = {
  drawSinaiNightSkyAtmosphere(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    W: number,
    H: number
  ): void {
    ctx.save();
    // 未降火前微覆深邃夜幕衬托山体立体轮廓；降火后夜色渐融，凸显山巅圣火金辉
    const nightAlpha = 0.24 - world.sinaiFireProgress * 0.1;
    ctx.fillStyle = `rgba(6, 12, 28, ${Math.max(0.08, nightAlpha)})`;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 36; i++) {
      const sx = (((i * 199 + 53) % 997) / 997) * W;
      const sy = (((i * 271 + 31) % 601) / 601) * (H * 0.34);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(world.timeSec * 2.1 + i));
      ctx.fillStyle = `rgba(254, 249, 195, ${tw * 0.72})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 1.9 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /** 头一日至第二日渊面诸水：严禁在未造人、未露旱地时放置摩西、光垫或人工石碑！ */
  drawDay4SkyLuminaryHalo(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number,
    label: string,
    lit: boolean,
    isSun: boolean
  ): void {
    ctx.save();
    ctx.translate(sx, sy);
    const sz = Math.max(48, Math.min(82, 60 * zoom));
    if (lit) {
      const pulse = 0.72 + 0.28 * Math.sin(timeSec * 2.8);
      const rg = ctx.createRadialGradient(0, -sz * 0.4, 2, 0, -sz * 0.4, sz * 0.75);
      if (isSun) {
        rg.addColorStop(0, `rgba(255, 251, 235, ${0.95 * pulse})`);
        rg.addColorStop(0.45, `rgba(251, 191, 36, ${0.42 * pulse})`);
        rg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      } else {
        rg.addColorStop(0, `rgba(224, 242, 254, ${0.90 * pulse})`);
        rg.addColorStop(0.5, `rgba(125, 211, 252, ${0.32 * pulse})`);
        rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, -sz * 0.4, sz * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawGuidedEntityTag(ctx, label, 0, -sz * 0.85, zoom, lit);
    ctx.restore();
  },

  /** 创 2:11–12 哈腓拉地的三样珍宝：好金、珍珠（Bdellium）、红玛瑙动态微光与铭牌 */
  drawHavilahTreasureCluster(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number
  ): void {
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 4.2);
    ctx.save();
    ctx.translate(sx, sy);

    const sz = Math.max(56, Math.min(92, 68 * zoom));
    ctx.fillStyle = `rgba(251, 191, 36, ${0.26 * pulse})`;
    ctx.beginPath();
    ctx.ellipse(0, 2 * zoom, sz * 0.54, sz * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawn = drawHdSpriteCentered(ctx, 'havilah_gems', {
      sizePx: sz,
      anchorBottomRatio: 0.08,
    });
    if (drawn) {
      for (const [gx, gy, phase] of [
        [-0.14, -0.52, 0],
        [0.08, -0.44, 1.8],
        [0.22, -0.38, 3.4],
      ] as const) {
        const tw = Math.max(0, Math.sin(timeSec * 4.6 + phase));
        if (tw > 0.2) {
          const px = gx * sz;
          const py = gy * sz;
          const r = (2.5 + tw * 3.2) * Math.max(0.85, zoom);
          ctx.strokeStyle = `rgba(255, 255, 255, ${tw * 0.92})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px - r, py);
          ctx.lineTo(px + r, py);
          ctx.moveTo(px, py - r);
          ctx.lineTo(px, py + r);
          ctx.stroke();
        }
      }
    }

    this.drawGuidedEntityTag(ctx, '哈腓拉珍宝：好金 · 珍珠 · 红玛瑙', 0, -sz * 0.92, zoom, true);
    ctx.restore();
  },

  drawSeedCoreCutawayBadge(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number
  ): void {
    const floatY = sy + Math.sin(timeSec * 2.6) * 3;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 83, 45, 0.92)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    const text = '果子包着核 · 各从其类生生不息';
    ctx.font = `700 ${Math.max(10.5, Math.round(11.5 * zoom))}px "PingFang SC", sans-serif`;
    const w = ctx.measureText(text).width + 22;
    ctx.beginPath();
    ctx.roundRect(sx - w * 0.5, floatY - 13, w, 24, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, floatY + 3);
    ctx.restore();
  },

  drawAdamLonelyBubble(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number
  ): void {
    const bounce = Math.sin(timeSec * 3.8) * 3;
    const text = '百兽皆一公一母成双 · 唯那人独居无相配配偶！';
    ctx.save();
    ctx.font = `700 ${Math.max(11, Math.round(11.5 * zoom))}px "PingFang SC", sans-serif`;
    const w = ctx.measureText(text).width + 22;
    const by = sy + bounce;
    ctx.fillStyle = 'rgba(124, 45, 18, 0.95)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(sx - w * 0.5, by - 24, w, 25, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, by - 7);
    ctx.restore();
  },

  /**
   * 为 eden_3d.jpg 上已立体雕琢的「金色生命树」与「红果分别善恶树」叠加圣洁光环与清晰铭牌（不遮挡 3D 树冠细节）
   */
  drawEdenSacredTreeHalos3D(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    cam: CameraState,
    lifePos: { gx: number; gy: number },
    knowPos: { gx: number; gy: number },
    timeSec: number,
    highlightBoundary: boolean
  ): void {
    const lw = gridToWorld(lifePos.gx, lifePos.gy);
    const lp = worldToScreen(lw.wx, lw.wy, cam);
    const kw = gridToWorld(knowPos.gx, knowPos.gy);
    const kp = worldToScreen(kw.wx, kw.wy, cam);

    ctx.save();
    const glow = 0.24 + 0.12 * Math.sin(timeSec * 2.8);
    const lifeGrad = ctx.createRadialGradient(lp.sx, lp.sy - 18 * cam.zoom, 4, lp.sx, lp.sy - 18 * cam.zoom, 38 * cam.zoom);
    lifeGrad.addColorStop(0, `rgba(254, 240, 138, ${glow})`);
    lifeGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = lifeGrad;
    ctx.beginPath();
    ctx.arc(lp.sx, lp.sy - 18 * cam.zoom, 38 * cam.zoom, 0, Math.PI * 2);
    ctx.fill();

    if (highlightBoundary) {
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.58 + 0.34 * Math.sin(timeSec * 3.6)})`;
      ctx.lineWidth = 2.4 * cam.zoom;
      ctx.beginPath();
      ctx.ellipse(kp.sx, kp.sy + 6 * cam.zoom, 26 * cam.zoom, 12 * cam.zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    this.drawGuidedEntityTag(ctx, '生命树', lp.sx, lp.sy - 44 * cam.zoom, cam.zoom, false);
    this.drawGuidedEntityTag(
      ctx,
      highlightBoundary ? '分别善恶树（圣约界碑：不可吃）' : '分别善恶树',
      kp.sx,
      kp.sy - 44 * cam.zoom,
      cam.zoom,
      highlightBoundary
    );
    ctx.restore();
  },

  drawEdenFourRiversOverlay(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const isScoutingBeat = world.currentChapter === 2 && world.guidedBeatIndex === 2;
    ctx.save();
    for (const rv of EDEN_FOUR_RIVERS) {
      const unlocked = !isScoutingBeat || world.revealedRiverIds.has(rv.idx);
      const flowP = !isScoutingBeat
        ? 1
        : unlocked
          ? Math.max(0.05, world.riverFlowProgress[rv.idx] ?? 1)
          : 0;
      const fullPts = rv.pts.map(({ gx, gy }) => {
        const { wx, wy } = gridToWorld(gx, gy);
        return worldToScreen(wx, wy, cam);
      });

      if (unlocked && flowP > 0.01) {
        const totalSegs = fullPts.length - 1;
        const scaled = flowP * totalSegs;
        const fullCount = Math.floor(scaled);
        const frac = scaled - fullCount;
        const activePts = fullPts.slice(0, fullCount + 1);
        if (fullCount < totalSegs && frac > 0) {
          const a = fullPts[fullCount];
          const b = fullPts[fullCount + 1];
          activePts.push({
            sx: a.sx + (b.sx - a.sx) * frac,
            sy: a.sy + (b.sy - a.sy) * frac,
          });
        }

        ctx.strokeStyle = rv.color;
        ctx.lineWidth = Math.max(2, 3.2 * cam.zoom);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([10 * cam.zoom, 7 * cam.zoom]);
        ctx.lineDashOffset = -world.timeSec * 24 * cam.zoom;
        ctx.beginPath();
        activePts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (unlocked && flowP >= 0.62) {
        const labelAlpha = Math.min(1, (flowP - 0.62) / 0.38);
        ctx.save();
        ctx.globalAlpha = labelAlpha;
        const { wx, wy } = gridToWorld(rv.labelAt.gx, rv.labelAt.gy);
        const lp = worldToScreen(wx, wy, cam);
        ctx.font = `700 ${Math.max(10.5, Math.round(11.5 * cam.zoom))}px "PingFang SC", sans-serif`;
        const tw = Math.max(ctx.measureText(rv.name).width, ctx.measureText(rv.sub).width * 0.85) + 16;
        const bh = 31 * Math.min(1.08, Math.max(0.88, cam.zoom));
        ctx.fillStyle = 'rgba(11, 22, 36, 0.88)';
        ctx.strokeStyle = rv.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(lp.sx - tw * 0.5, lp.sy - bh * 0.5, tw, bh, 5);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef9c3';
        ctx.fillText(rv.name, lp.sx, lp.sy - 2);
        ctx.font = `500 ${Math.max(9, Math.round(9.5 * cam.zoom))}px "PingFang SC", sans-serif`;
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(rv.sub, lp.sx, lp.sy + 10);
        ctx.restore();
      }
    }
    ctx.restore();
  },

  drawGuidedEntityTag(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    label: string,
    sx: number,
    sy: number,
    zoom: number,
    highlightNaming: boolean
  ): void {
    const fontPx = Math.max(10, Math.min(13, Math.round(11.5 * zoom)));
    ctx.save();
    if (this.isCh33Frame) {
      const ch33FontPx = Math.max(10.5, Math.min(13.5, Math.round(12 * zoom)));
      ctx.font = `600 ${ch33FontPx}px "Songti SC", "STSong", "Noto Serif CJK SC", SimSun, serif`;
      const w = ctx.measureText(label).width + 14;
      const h = ch33FontPx + 8;
      const xform = ctx.getTransform();
      const isScreenSpace = Math.abs(xform.e) < 1 && Math.abs(xform.f) < 1;
      if (isScreenSpace) {
        if (!this.tryReserveLabelRect(sx - w * 0.5, sy - h, w, h, 5, highlightNaming)) {
          ctx.restore();
          return;
        }
      }
      ctx.fillStyle = highlightNaming ? 'rgba(21, 31, 41, 0.88)' : 'rgba(21, 31, 41, 0.74)';
      ctx.strokeStyle = highlightNaming ? 'rgba(228, 188, 119, 0.78)' : 'rgba(228, 188, 119, 0.42)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(sx - w * 0.5, sy - h, w, h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = highlightNaming ? '#f8e3b9' : '#f7edda';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sx, sy - h * 0.5 + 0.5);
      ctx.restore();
      return;
    }
    ctx.font = `600 ${fontPx}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const w = ctx.measureText(label).width + 14;
    const h = fontPx + 8;
    // 若在屏幕主坐标系下绘制，执行防重叠碰撞仲裁；局部 translate 子坐标系内直接绘制
    const xform = ctx.getTransform();
    const isScreenSpace = Math.abs(xform.e) < 1 && Math.abs(xform.f) < 1;
    if (isScreenSpace) {
      if (!this.tryReserveLabelRect(sx - w * 0.5, sy - h, w, h, 5, highlightNaming)) {
        ctx.restore();
        return;
      }
    }
    ctx.fillStyle = highlightNaming ? 'rgba(69, 26, 3, 0.94)' : 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = highlightNaming ? '#fde047' : 'rgba(251, 191, 36, 0.62)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.roundRect(sx - w * 0.5, sy - h, w, h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy - h * 0.5 + 0.5);
    ctx.restore();
  },

  /** 创 1:20–23 第五日深海大鱼（巨鲸喷水跃动）、河海银鱼与天空飞鸟群 */
  drawWhalesFishAndBirds(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    showSeaLife: boolean,
    showSkyBirds: boolean,
    showBirdNameTag: boolean
  ): void {
    const t = world.timeSec;
    const bayWhale = creatPos(0.76, 0.65);
    const westWhale = creatPos(0.18, 0.58);
    const birdCenter = world.currentChapter === 2 ? edenPos(0.50, 0.42) : creatPos(0.50, 0.34);

    ctx.save();
    if (showSeaLife && world.currentChapter === 1) {
      for (const [pos, tag, isMain] of [
        [bayWhale, '深海大鱼（受造戏水）', true],
        [westWhale, '大海巨鲸', false],
      ] as const) {
        const { wx, wy } = gridToWorld(pos.gx, pos.gy);
        const p = worldToScreen(wx, wy, cam);
        const bob = Math.sin(t * 1.8 + pos.gx) * 3.5 * cam.zoom;
        const whaleSz = Math.max(58, Math.min(98, 74 * cam.zoom));

        // 海面涌浪涟漪圈
        const rip = (t * 0.55 + (isMain ? 0 : 0.45)) % 1;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - rip) * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(
          p.sx,
          p.sy + bob,
          whaleSz * (0.28 + rip * 0.34),
          whaleSz * (0.14 + rip * 0.16),
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        ctx.save();
        ctx.translate(p.sx, p.sy + bob);
        const drawnWhale = drawHdSpriteCentered(ctx, 'whale', {
          sizePx: whaleSz,
          flipX: !isMain,
          rotationRad: Math.sin(t * 1.8 + pos.gx) * 0.05,
          anchorBottomRatio: 0.08,
        });
        ctx.restore();

        if (!drawnWhale) {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.ellipse(p.sx, p.sy + bob, 18 * cam.zoom, 7.5 * cam.zoom, -0.15, Math.PI, Math.PI * 2);
          ctx.fill();
        }

        if (world.guidedBeatIndex === 5 && isMain) {
          this.drawGuidedEntityTag(ctx, tag, p.sx, p.sy - whaleSz * 0.92 + bob, cam.zoom, true);
        }
      }

      const fishSpots = [
        creatPos(0.68, 0.62),
        creatPos(0.79, 0.69),
        creatPos(0.53, 0.56),
      ];
      for (let i = 0; i < fishSpots.length; i++) {
        const pos = fishSpots[i];
        const { wx, wy } = gridToWorld(pos.gx, pos.gy);
        const p = worldToScreen(wx, wy, cam);
        const jumpPhase = (t * 0.9 + i * 0.37) % 1;
        const arcY = Math.sin(jumpPhase * Math.PI) * 16 * cam.zoom;
        const arcX = (jumpPhase - 0.5) * 20 * cam.zoom;

        ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - jumpPhase) * 0.65})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, (6 + jumpPhase * 14) * cam.zoom, (3 + jumpPhase * 6) * cam.zoom, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.ellipse(p.sx + arcX, p.sy - arcY, 5 * cam.zoom, 2.4 * cam.zoom, (jumpPhase - 0.5) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (showSkyBirds) {
      for (let b = 0; b < 3; b++) {
        const orbitAngle = t * 0.34 + b * 2.09;
        const gx = birdCenter.gx + Math.cos(orbitAngle) * (4.2 + b * 1.4);
        const gy = birdCenter.gy + Math.sin(orbitAngle) * (3.0 + b * 1.0);
        const { wx, wy } = gridToWorld(gx, gy);
        const p = worldToScreen(wx, wy, cam);
        const skyY = p.sy - (62 + (b % 2) * 18) * cam.zoom;
        const wingPulse = Math.sin(t * 7.2 + b * 2.1);
        const birdSz = Math.max(38, Math.min(64, 46 * cam.zoom));

        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, 8 * cam.zoom, 3.8 * cam.zoom, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(p.sx, skyY + wingPulse * 2.5 * cam.zoom);
        const drawnBird = drawHdSpriteCentered(ctx, 'dove_pair', {
          sizePx: birdSz,
          flipX: Math.sin(orbitAngle) > 0,
          scaleY: 1 + wingPulse * 0.08,
          rotationRad: Math.cos(orbitAngle) * 0.07,
          anchorBottomRatio: 0.5,
        });
        ctx.restore();

        if (!drawnBird) {
          ctx.strokeStyle = '#fffbeb';
          ctx.lineWidth = 2.1 * cam.zoom;
          ctx.beginPath();
          ctx.moveTo(p.sx - 9 * cam.zoom, skyY);
          ctx.quadraticCurveTo(p.sx - 3 * cam.zoom, skyY - 5 * cam.zoom, p.sx, skyY);
          ctx.quadraticCurveTo(p.sx + 3 * cam.zoom, skyY - 5 * cam.zoom, p.sx + 9 * cam.zoom, skyY);
          ctx.stroke();
        }

        if (showBirdNameTag && b === 0) {
          this.drawGuidedEntityTag(ctx, '成双飞鸟', p.sx, skyY - birdSz * 0.52, cam.zoom, true);
        }
      }
    }
    ctx.restore();
  },

  drawGroundMistAndBreathOfLife(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const dustPos = edenPos(0.43, 0.62);
    const { wx, wy } = gridToWorld(dustPos.gx, dustPos.gy);
    const p = worldToScreen(wx, wy, cam);
    const t = world.timeSec;

    ctx.save();
    for (let i = 0; i < 7; i++) {
      const mx = p.sx + Math.sin(t * 0.7 + i * 1.4) * 84 * cam.zoom;
      const my = p.sy + ((i - 3) * 14 - ((t * 12 + i * 9) % 26)) * cam.zoom;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.beginPath();
      ctx.ellipse(mx, my, 42 * cam.zoom, 15 * cam.zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.86)';
    ctx.lineWidth = 2.3 * cam.zoom;
    ctx.beginPath();
    for (let s = 0; s <= 24; s++) {
      const ratio = s / 24;
      const sx = p.sx - (1 - ratio) * 70 * cam.zoom + Math.sin(ratio * 8 - t * 4) * 8 * cam.zoom;
      const sy = p.sy - (78 - ratio * 58) * cam.zoom;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();
  },

  drawMarriageCovenantAura(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const unionPos = edenPos(0.50, 0.41);
    const { wx, wy } = gridToWorld(unionPos.gx, unionPos.gy);
    const p = worldToScreen(wx, wy, cam);
    const pulse = 0.65 + 0.35 * Math.sin(world.timeSec * 2.5);

    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.82 * pulse})`;
    ctx.lineWidth = 2.4 * cam.zoom;
    ctx.beginPath();
    ctx.ellipse(p.sx - 38 * cam.zoom, p.sy + 3 * cam.zoom, 30 * cam.zoom, 14 * cam.zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.sx + 38 * cam.zoom, p.sy + 3 * cam.zoom, 30 * cam.zoom, 14 * cam.zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  /**
   * 创世记第 33 章《帝国时代》战术与叙事可视层：
   * ① 第一幕：以扫四百壮丁红色警戒圈（随雅各 1/7..7/7 俯伏消退为绿色和解光环）+ 兄弟相拥经文原典气泡
   * ② 第二幕：祝福礼对白、护送路线、掉队标记与疏割营地
   * ③ 第三幕：约旦河古渡口卵石浅滩波纹
   */
  /**
   * 第 33 章三幕专属天光色温：
   * 第一幕：雅博河黎明斜射晨金；第二幕：基列草谷晴朗牧野日光；第三幕：迦南示剑暮色琥珀。
   */
  drawCelestialLuminariesOverlay(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    W: number,
    H: number
  ): void {
    const t = world.timeSec;
    ctx.save();
    const topBand = ctx.createLinearGradient(0, 0, 0, H * 0.34);
    topBand.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
    topBand.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = topBand;
    ctx.fillRect(0, 0, W, H * 0.34);

    if (world.ch1Day4StarsLit) {
      for (let i = 0; i < 36; i++) {
        const sx = (((i * 193 + 61) % 991) / 991) * W;
        const sy = 58 + (((i * 127 + 29) % 401) / 401) * (H * 0.18);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.3 + i));
        ctx.fillStyle = `rgba(254, 249, 195, ${tw * 0.88})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 4 === 0 ? 2.1 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const moonX = W * 0.52;
      const moonY = 94;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(moonX + 6, moonY - 3, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    if (world.ch1Day4SunLit) {
      const sunX = W * 0.78;
      const sunY = 98;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 58);
      sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      sunGlow.addColorStop(0.45, 'rgba(251, 191, 36, 0.38)');
      sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  drawSabbathBlessingAtmosphere(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    W: number,
    H: number
  ): void {
    const t = world.timeSec;
    ctx.save();
    const grad = ctx.createRadialGradient(W * 0.55, H * 0.36, 30, W * 0.55, H * 0.45, W * 0.65);
    grad.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
    grad.addColorStop(1, 'rgba(180, 83, 9, 0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 28; i++) {
      const px = (((i * 211 + 37) % 887) / 887) * W;
      const py = H - (((t * 22 + i * 41) % (H * 0.82)) + H * 0.12);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.65)';
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * 在 45° 3D 沙盘地面直接渲染本幕所有可交互《帝国时代》行动目标圈与无阻挡下一幕横幅
   */
};
