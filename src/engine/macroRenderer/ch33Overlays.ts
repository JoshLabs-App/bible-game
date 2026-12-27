import { drawHdSpriteCentered } from '../../assets/hdSprites';
import { MacroWorld } from '../../game/macroWorld';
import { SUCCOTH_CAMP } from '../../game/succothEscort';
import { CameraState, gridToWorld, worldToScreen } from '../isometric';
import type { MacroRenderer } from '../macroRenderer';

export const macroCh33OverlaysMethods = {
  drawChapter33Atmosphere(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    W: number,
    H: number,
    zoom = 1
  ): void {
    const act = world.guidedBeatIndex;
    const t = world.timeSec;
    ctx.save();

    if (act === 0) {
      const dawnGrad = ctx.createLinearGradient(W * 0.85, 0, W * 0.15, H);
      dawnGrad.addColorStop(0, 'rgba(255, 224, 158, 0.17)');
      dawnGrad.addColorStop(0.42, 'rgba(228, 188, 119, 0.06)');
      dawnGrad.addColorStop(1, 'rgba(21, 31, 41, 0.18)');
      ctx.fillStyle = dawnGrad;
      ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < 16; i++) {
        const px = (((i * 197 + t * 14) % (W + 40)) + W + 40) % (W + 40) - 20;
        const py = ((i * 113 + Math.sin(t * 0.8 + i) * 18) % (H * 0.72)) + H * 0.08;
        const a = 0.16 + 0.14 * Math.sin(t * 1.9 + i * 1.7);
        ctx.fillStyle = `rgba(255, 240, 198, ${a})`;
        ctx.beginPath();
        ctx.arc(px, py, i % 3 === 0 ? 1.8 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (act === 1) {
      const dayGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      dayGrad.addColorStop(0, 'rgba(254, 249, 220, 0.06)');
      dayGrad.addColorStop(0.7, 'rgba(228, 188, 119, 0.03)');
      dayGrad.addColorStop(1, 'rgba(21, 31, 41, 0.14)');
      ctx.fillStyle = dayGrad;
      ctx.fillRect(0, 0, W, H);
    } else {
      const duskGrad = ctx.createLinearGradient(0, 0, W, H);
      duskGrad.addColorStop(0, 'rgba(245, 166, 75, 0.16)');
      duskGrad.addColorStop(0.5, 'rgba(180, 110, 52, 0.06)');
      duskGrad.addColorStop(1, 'rgba(21, 31, 41, 0.24)');
      ctx.fillStyle = duskGrad;
      ctx.fillRect(0, 0, W, H);
    }

    // 近景轻微暗角氛围（zoom > 1.2 平滑渐显，突出人物交互焦点而不遮挡主体）
    if (zoom > 1.2) {
      const vigT = Math.min(1, (zoom - 1.2) / 0.6);
      const vigAlpha = 0.25 * vigT;
      const cx = W * 0.5;
      const cy = H * 0.48;
      const innerR = Math.min(W, H) * 0.34;
      const outerR = Math.max(W, H) * 0.74;
      const vig = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      vig.addColorStop(0, 'rgba(15, 22, 31, 0)');
      vig.addColorStop(0.62, `rgba(15, 22, 31, ${(vigAlpha * 0.28).toFixed(3)})`);
      vig.addColorStop(1, `rgba(12, 18, 26, ${vigAlpha.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  },

  /** 绘制第 33 章雅各慢步俯伏留下的沙地双足浅脚印 */
  drawCh33SandFootprints(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    ctx.save();
    for (const fp of world.ch33SandFootprints) {
      const { wx, wy } = gridToWorld(fp.gx, fp.gy);
      const p = worldToScreen(wx, wy, cam);
      if (p.sx < -40 || p.sx > cam.viewportW + 40 || p.sy < -40 || p.sy > cam.viewportH + 40) continue;
      const fade = Math.max(0, Math.min(1, fp.life / Math.min(2.2, fp.maxLife)));
      const side = fp.isLeft ? -1 : 1;
      const perpX = -Math.sin(fp.angle) * side * 3.8 * cam.zoom;
      const perpY = Math.cos(fp.angle) * side * 1.9 * cam.zoom;
      const fx = p.sx + perpX;
      const fy = p.sy + perpY + 2 * cam.zoom;
      const rx = Math.max(2.2, 4.2 * cam.zoom);
      const ry = Math.max(1.2, 2.0 * cam.zoom);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(Math.atan2(Math.cos(fp.angle) + Math.sin(fp.angle), (Math.cos(fp.angle) - Math.sin(fp.angle)) * 2));
      ctx.fillStyle = `rgba(92, 68, 42, ${(0.32 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 224, 184, ${(0.22 * fade).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.7, 0.9 * cam.zoom);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },

  drawChapter33RtsTacticalOverlays(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const state = world.getCh33ShowcaseState();
    if (!state) return;
    const layout = world.getCh33Layout();
    const t = world.timeSec;

    const toScreen = (gx: number, gy: number) => {
      const { wx, wy } = gridToWorld(gx, gy);
      return worldToScreen(wx, wy, cam);
    };

    const esau = world.units.find((u) => u.kind === 'raider');
    const jacob = world.units.find((u) => u.kind === 'patriarch');

    // ─── 第一幕：雅博渡口（3 处列队地坪 / 赭红紧张雾气 / 7 步发光脚印 / 抱颈金句） ───
    if (state.actIndex === 0) {
      if (state.phase === 'act1_arrange') {
        const groupLabels: Record<string, string> = {
          rank1: '使女与孩子',
          rank2: '利亚与孩子',
          rank3: '拉结与约瑟',
        };
        const activeSlot = state.rankOrder.length;
        // 未入列家眷组呈现虚线浅环（与轻微左右顾盼呼应）
        for (const grp of ['rank1', 'rank2', 'rank3'] as const) {
          if (state.rankOrder.includes(grp)) continue;
          const grpUnits = world.units.filter((u) => u.squadGroupKey === grp);
          if (grpUnits.length === 0) continue;
          let cx = 0;
          let cy = 0;
          for (const gu of grpUnits) {
            cx += gu.x;
            cy += gu.y;
          }
          cx /= grpUnits.length;
          cy /= grpUnits.length;
          const gp = toScreen(cx, cy);
          const uPulse = 0.55 + 0.45 * Math.sin(t * 2.8 + (grp === 'rank1' ? 0 : grp === 'rank2' ? 1.4 : 2.8));
          ctx.save();
          ctx.strokeStyle = `rgba(247, 237, 218, ${(0.32 + 0.26 * uPulse).toFixed(3)})`;
          ctx.fillStyle = `rgba(247, 237, 218, ${(0.04 + 0.03 * uPulse).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.ellipse(gp.sx, gp.sy + 6 * cam.zoom, 54 * cam.zoom, 24 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        layout.formationSlots.forEach((slot, idx) => {
          const sp = toScreen(slot.gx, slot.gy);
          const assigned = state.rankOrder[idx];
          const isNext = idx === activeSlot;
          const pulse = 0.65 + 0.35 * Math.sin(t * 3.6 + idx);
          ctx.save();
          ctx.fillStyle = assigned
            ? 'rgba(228, 188, 119, 0.18)'
            : isNext
              ? `rgba(228, 188, 119, ${0.11 + 0.08 * pulse})`
              : 'rgba(21, 31, 41, 0.24)';
          ctx.strokeStyle = assigned
            ? 'rgba(236, 198, 122, 0.90)'
            : isNext
              ? `rgba(247, 237, 218, ${0.55 + 0.35 * pulse})`
              : 'rgba(228, 188, 119, 0.32)';
          ctx.lineWidth = assigned ? 2.2 : isNext ? 2 : 1.3;
          if (!assigned) ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.ellipse(sp.sx, sp.sy + 6 * cam.zoom, 66 * cam.zoom, 30 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          if (assigned) {
            // 落位后晨金定格内环
            ctx.strokeStyle = 'rgba(254, 240, 178, 0.56)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(sp.sx, sp.sy + 6 * cam.zoom, 58 * cam.zoom, 25 * cam.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          const padText = assigned ? `${slot.label} · ${groupLabels[assigned]}` : `${slot.label}（待排定）`;
          ctx.font = `600 ${Math.max(11, Math.round(11.5 * cam.zoom))}px "Songti SC", "Noto Serif CJK SC", serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(21, 31, 41, 0.85)';
          ctx.fillText(padText, sp.sx + 1, sp.sy + 26 * cam.zoom + 1);
          ctx.fillStyle = assigned ? '#f7edda' : isNext ? '#e4bc77' : 'rgba(247, 237, 218, 0.72)';
          ctx.fillText(padText, sp.sx, sp.sy + 26 * cam.zoom);
          ctx.restore();
        });
      }

      if (esau && !esau.isHiddenInEmbrace && state.esauTension > 0.02) {
        const ep = toScreen(esau.x, esau.y);
        const tension = state.esauTension;
        const rx = 165 * cam.zoom;
        const ry = 82 * cam.zoom;
        ctx.save();
        ctx.translate(ep.sx, ep.sy + 8 * cam.zoom);
        ctx.scale(1, ry / Math.max(1, rx));
        const mist = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        mist.addColorStop(0, `rgba(166, 52, 42, ${0.22 * tension})`);
        mist.addColorStop(0.55, `rgba(148, 55, 40, ${0.11 * tension})`);
        mist.addColorStop(1, 'rgba(148, 55, 40, 0)');
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (state.phase === 'act1_bow') {
        ctx.save();
        ctx.strokeStyle = 'rgba(228, 188, 119, 0.36)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        layout.bowWaypoints.forEach((wp, i) => {
          const p = toScreen(wp.gx, wp.gy);
          if (i === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        layout.bowWaypoints.forEach((wp, idx) => {
          const p = toScreen(wp.gx, wp.gy);
          const done = idx < state.bowCount;
          const isNext = idx === state.bowCount;
          const pulse = 0.6 + 0.4 * Math.sin(t * 4.2);

          if (isNext) {
            ctx.strokeStyle = `rgba(228, 188, 119, ${0.45 + 0.45 * pulse})`;
            ctx.fillStyle = `rgba(228, 188, 119, ${0.14 + 0.1 * pulse})`;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.ellipse(p.sx, p.sy + 3 * cam.zoom, (19 + pulse * 5) * cam.zoom, (9 + pulse * 2.5) * cam.zoom, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          ctx.fillStyle = done
            ? 'rgba(228, 188, 119, 0.85)'
            : isNext
              ? '#f7edda'
              : 'rgba(21, 31, 41, 0.68)';
          ctx.strokeStyle = done || isNext ? '#e4bc77' : 'rgba(228, 188, 119, 0.48)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(p.sx, p.sy + 3 * cam.zoom, 10 * cam.zoom, 5 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = `700 ${Math.max(10, Math.round(10.5 * cam.zoom))}px "Songti SC", serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = done || isNext ? '#151f29' : '#e4bc77';
          ctx.fillText(String(wp.step), p.sx, p.sy + 3 * cam.zoom);
        });
        ctx.restore();
      }
    }

    // 第 33 章原典对话与高光经文已全面收归 #ch33-dialogue-stage 与 #ch33-scripture-card，画布人物头顶不再绘制气泡

    // ─── 第二幕：疏割护送 ───
    const escort = world.getSuccothEscortMap();
    if (escort) {
      const screen = ({ x, y }: { x: number; y: number }) => toScreen(x, y);
      const drawSandyRibbon = (steps: { x: number; y: number }[], coreColor: string) => {
        if (steps.length < 2) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(224, 198, 152, 0.28)';
        ctx.lineWidth = Math.max(6, 9 * cam.zoom);
        ctx.beginPath();
        steps.forEach((step, i) => {
          const { sx, sy } = screen(step);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
        ctx.setLineDash([6, 7]);
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = coreColor;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      };

      ctx.save();
      if (escort.choices && jacob) {
        const choiceLabels = { short: '河谷捷径（急行）', wide: '宽缓草谷（护幼）' };
        for (const key of ['short', 'wide'] as const) {
          const points = escort.choices[key];
          const { sx, sy } = screen(points[0]);
          const color = key === 'short' ? '#e4bc77' : '#9ed9b5';
          drawSandyRibbon([jacob, ...points], color);
          ctx.fillStyle = '#151f29';
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          this.drawGuidedEntityTag(ctx, choiceLabels[key], sx, sy - 12, cam.zoom, key === 'wide');
        }
      } else {
        drawSandyRibbon(escort.trail, 'rgba(228, 188, 119, 0.78)');
      }

      if (escort.showCamp) {
        const { sx, sy } = screen(escort.camp);
        const pulse = 0.65 + 0.35 * Math.sin(t * 3.2);
        ctx.strokeStyle = `rgba(228, 188, 119, ${0.55 + 0.35 * pulse})`;
        ctx.fillStyle = 'rgba(228, 188, 119, 0.12)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 4 * cam.zoom, 34 * cam.zoom, 16 * cam.zoom, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawGuidedEntityTag(ctx, '疏割营地', sx, sy - 20 * cam.zoom, cam.zoom, true);
      }

      for (const link of escort.rescueLinks) {
        const pFrom = screen(link.from);
        const pTo = screen(link.to);
        ctx.save();
        ctx.strokeStyle = link.stage === 'approach' ? 'rgba(228, 188, 119, 0.85)' : 'rgba(158, 217, 181, 0.88)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pFrom.sx, pFrom.sy - 8 * cam.zoom);
        ctx.lineTo(pTo.sx, pTo.sy - 8 * cam.zoom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      for (const u of escort.lagging) {
        const { sx, sy } = screen(u);
        const elevation = world.getUnitElevationPx(u.x, u.y) * cam.zoom;
        const pulse = 0.55 + 0.45 * Math.sin(t * 5.0);
        const radius = (u.succothFlock ? 22 : 16) * cam.zoom;
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + 0.45 * pulse})`;
        ctx.fillStyle = `rgba(251, 191, 36, ${0.09 + 0.08 * pulse})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy - elevation + 2 * cam.zoom, radius + pulse * 3, (radius + pulse * 3) * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      for (const u of escort.responding) {
        const { sx, sy } = screen(u);
        const elevation = world.getUnitElevationPx(u.x, u.y) * cam.zoom;
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = 'rgba(158, 217, 181, 0.86)';
        ctx.beginPath();
        ctx.ellipse(sx, sy - elevation + 2 * cam.zoom, 13 * cam.zoom, 6 * cam.zoom, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 疏割营地分步落成建筑：泥砖家屋 + 三座草棚（succoth_booth.webp · 创 33:17）
    if (state.actIndex >= 1 && (state.succothHouseBuilt || state.succothBoothsBuilt)) {
      const campP = toScreen(SUCCOTH_CAMP.x, SUCCOTH_CAMP.y);
      if (campP.sx > -160 && campP.sx < cam.viewportW + 160 && campP.sy > -160 && campP.sy < cam.viewportH + 160) {
        ctx.save();
        if (state.succothHouseBuilt) {
          ctx.save();
          ctx.translate(campP.sx - 26 * cam.zoom, campP.sy - 6 * cam.zoom);
          ctx.fillStyle = 'rgba(21, 31, 41, 0.24)';
          ctx.beginPath();
          ctx.ellipse(0, 4 * cam.zoom, 36 * cam.zoom, 15 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.fill();
          const houseSz = Math.max(66, Math.min(138, 102 * cam.zoom));
          drawHdSpriteCentered(ctx, 'mudbrick_homestead', { sizePx: houseSz, anchorBottomRatio: 0.08 });
          ctx.restore();
        }
        if (state.succothBoothsBuilt) {
          const boothOffsets = [
            { dx: 34, dy: -6, s: 1.0 },
            { dx: 12, dy: 24, s: 0.92 },
            { dx: -44, dy: 18, s: 0.88 },
          ];
          for (const b of boothOffsets) {
            ctx.save();
            ctx.translate(campP.sx + b.dx * cam.zoom, campP.sy + b.dy * cam.zoom);
            const sz = Math.max(54, Math.min(118, 84 * cam.zoom * b.s));
            drawHdSpriteCentered(ctx, 'succoth_booth', { sizePx: sz, anchorBottomRatio: 0.08 });
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    // ─── 第三幕：约旦河浅滩 / 示剑城东购地帐棚 / 未凿原石垒坛 / 圣约回响 ───
    if (state.actIndex === 2) {
      const fp = toScreen(layout.fordPt.gx, layout.fordPt.gy);
      if (fp.sx > -100 && fp.sx < cam.viewportW + 100 && fp.sy > -100 && fp.sy < cam.viewportH + 100) {
        ctx.save();
        for (let i = -2; i <= 2; i++) {
          const sx = fp.sx + i * 12 * cam.zoom;
          const sy = fp.sy + Math.sin(i * 1.3) * 4 * cam.zoom;
          ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 4.5 * cam.zoom, 2.4 * cam.zoom, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        const ripple = (t * 0.72) % 1;
        ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - ripple) * 0.72})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(fp.sx, fp.sy, (20 + ripple * 26) * cam.zoom, (9 + ripple * 12) * cam.zoom, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (state.phase === 'act3_ford') {
          const pulse = 0.6 + 0.4 * Math.sin(t * 3.8);
          ctx.strokeStyle = `rgba(228, 188, 119, ${0.55 + 0.35 * pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(fp.sx, fp.sy, 38 * cam.zoom, 17 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const sp = toScreen(layout.shechemPt.gx, layout.shechemPt.gy);
      if (sp.sx > -200 && sp.sx < cam.viewportW + 200 && sp.sy > -200 && sp.sy < cam.viewportH + 200) {
        ctx.save();
        if (state.phase === 'act3_silver') {
          const pulse = 0.55 + 0.45 * Math.sin(t * 3.6);
          ctx.strokeStyle = `rgba(228, 188, 119, ${0.5 + 0.4 * pulse})`;
          ctx.fillStyle = `rgba(228, 188, 119, ${0.08 + 0.06 * pulse})`;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.ellipse(sp.sx + 46 * cam.zoom, sp.sy + 14 * cam.zoom, 62 * cam.zoom, 29 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (state.eastTentPitched) {
          const tentOffsets = [
            { dx: 64, dy: 12, s: 0.92 },
            { dx: 36, dy: 34, s: 0.78 },
          ];
          for (const tp of tentOffsets) {
            ctx.save();
            ctx.translate(sp.sx + tp.dx * cam.zoom, sp.sy + tp.dy * cam.zoom);
            const sz = Math.max(58, Math.min(130, 96 * cam.zoom * tp.s));
            drawHdSpriteCentered(ctx, 'nomad_tent_black', { sizePx: sz, anchorBottomRatio: 0.08 }) ||
              drawHdSpriteCentered(ctx, 'bedouin_tent', { sizePx: sz, anchorBottomRatio: 0.08 });
            ctx.restore();
          }
        }

        if (state.phase === 'act3_altar_stones') {
          const pulse = 0.6 + 0.4 * Math.sin(t * 4.2);
          ctx.strokeStyle = `rgba(228, 188, 119, ${0.5 + 0.4 * pulse})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(sp.sx, sp.sy + 8 * cam.zoom, 36 * cam.zoom, 17 * cam.zoom, 0, 0, Math.PI * 2);
          ctx.stroke();

          for (let tier = 0; tier < state.altarStoneStep; tier++) {
            const ty = sp.sy + (6 - tier * 9) * cam.zoom;
            const stones = tier === 0 ? [-16, 0, 16] : [-10, 10];
            for (const ox of stones) {
              ctx.fillStyle = tier === 0 ? '#8b8378' : '#b5aba0';
              ctx.strokeStyle = '#3b352e';
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.ellipse(sp.sx + ox * cam.zoom, ty, 11 * cam.zoom, 6 * cam.zoom, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }
        }

        if (state.covenantEchoActive) {
          const glowAlpha = Math.min(1, world.ch33CovenantEchoTimer / 1.5);
          ctx.save();
          ctx.globalAlpha = glowAlpha;
          ctx.globalCompositeOperation = 'lighter';
          const beam = ctx.createRadialGradient(sp.sx, sp.sy - 28 * cam.zoom, 6, sp.sx, sp.sy - 28 * cam.zoom, 112 * cam.zoom);
          beam.addColorStop(0, 'rgba(255, 245, 200, 0.5)');
          beam.addColorStop(0.5, 'rgba(228, 188, 119, 0.22)');
          beam.addColorStop(1, 'rgba(228, 188, 119, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.arc(sp.sx, sp.sy - 28 * cam.zoom, 112 * cam.zoom, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = glowAlpha;
          const isMobile = cam.viewportW <= 820;
          const echoText = '✦ 圣约回响：亚伯兰曾在示剑摩利橡树那里筑坛（创 12:6–7）';
          ctx.font = `${isMobile ? '600 11.2px' : '600 12px'} "Songti SC", "Noto Serif CJK SC", serif`;
          const rightPad = isMobile ? 64 : 20;
          const ew = Math.min(cam.viewportW - rightPad - 16, ctx.measureText(echoText).width + 26);
          const ex = Math.max(12, Math.min(cam.viewportW - rightPad - ew, cam.viewportW * 0.5 - ew * 0.5));
          // 固定置于顶栏下方干净横幅带并注册碰撞占位，与下方地标牌「✦ 示剑 · 摩利橡树」彻底错开
          const ey = isMobile ? 74 : 78;
          this.tryReserveLabelRect(ex, ey - 14, ew, 28, 10, true);
          ctx.fillStyle = 'rgba(21, 31, 41, 0.92)';
          ctx.strokeStyle = 'rgba(228, 188, 119, 0.78)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(ex, ey - 14, ew, 28, 999);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f7edda';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(echoText, ex + ew * 0.5, ey, ew - 18);
          ctx.restore();
        }
        ctx.restore();
      }
    }
  },

};
