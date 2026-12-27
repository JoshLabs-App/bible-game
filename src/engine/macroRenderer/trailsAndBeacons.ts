import { PX_PER_KM, SINAI_3D_LANDMARKS } from '../../assets/terrainPlates';
import { buildHistoricalCaravanRoute, computeGridDistanceKm } from '../../data/ancientRoadsKm';
import { SandtableTask } from '../../data/guidedCreationChapters';
import { SteleQuestItem } from '../../data/steleQuests';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { MacroWorld } from '../../game/macroWorld';
import { CameraState, gridToWorld, screenToGrid, worldToScreen } from '../isometric';
import type { MacroRenderer } from '../macroRenderer';

export const macroTrailsAndBeaconsMethods = {
  drawAoE4GuidedTrail(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    if (world.hasSuccothEscort) return;
    const nextTask = world.getNextIncompleteTask();
    if (!nextTask) return;

    // 西奈山巅降火后，沿着 3D 之字盘山石阶点亮《帝国时代 IV》金色登山引路带！
    if (
      world.creationStage === 'sinai_prologue' &&
      nextTask.id === 't_ch1_sinai_bush' &&
      world.sinaiFireTarget > 0
    ) {
      const moses = world.units.find((u) => u.kind === 'moses');
      const rawPts = [
        ...(moses ? [{ gx: moses.x, gy: moses.y }] : []),
        ...SINAI_3D_LANDMARKS.stairWaypoints,
      ];
      this.strokeAoE4GoldenRibbon(ctx, rawPts, cam, world.timeSec);
      return;
    }

    const hero =
      world.units.find((u) => u.kind === 'moses') ||
      world.units.find((u) => u.kind === 'patriarch');
    if (!hero) return;
    this.strokeAoE4GoldenRibbon(
      ctx,
      [
        { gx: hero.x, gy: hero.y },
        { gx: nextTask.gx, gy: nextTask.gy },
      ],
      cam,
      world.timeSec
    );
  },

  strokeAoE4GoldenRibbon(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    gridPts: ReadonlyArray<{ gx: number; gy: number }>,
    cam: CameraState,
    timeSec: number
  ): void {
    if (gridPts.length < 2) return;
    const screenPts = gridPts.map((g) => {
      const { wx, wy } = gridToWorld(g.gx, g.gy);
      return worldToScreen(wx, wy, cam);
    });

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 外层暖琥珀柔光底带
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)';
    ctx.lineWidth = Math.max(5, 8.5 * cam.zoom);
    ctx.beginPath();
    screenPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
    ctx.stroke();

    // 内层流动亮金虚线流光
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.lineWidth = Math.max(2.2, 3.2 * cam.zoom);
    ctx.setLineDash([10 * cam.zoom, 7 * cam.zoom]);
    ctx.lineDashOffset = -timeSec * 28 * cam.zoom;
    ctx.beginPath();
    screenPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  },

  /**
   * 渲染路旁可选「支线圣卷碑」及其悬浮积分铭牌，并记录大尺寸点击热区
   */
  drawInteractiveSteleWithBadge(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    stele: SteleQuestItem,
    sx: number,
    sy: number,
    solved: boolean
  ): void {
    const hovered = world.hoveredSteleId === stele.id;
    this.proc.drawLoreStele3D(ctx, sx, sy, cam.zoom, world.timeSec, solved, hovered);

    const isMobile = cam.viewportW <= 820;
    const floatY = sy - Math.max(58, 68 * cam.zoom) + Math.sin(world.timeSec * 3.4) * 2.5 * cam.zoom;
    const badgeText = solved
      ? `✓ 选做已得奖`
      : isMobile
        ? `✦ 选做答题 (+50分)`
        : `✦ 选做答题 +50分（不挡路）`;

    ctx.save();
    ctx.font = `700 ${isMobile ? 11.5 : 12}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const tw = ctx.measureText(badgeText).width;
    const boxW = tw + 20;
    const boxH = 26;
    const bx = Math.max(10, Math.min(cam.viewportW - boxW - 10, sx - boxW * 0.5));
    const by = floatY - boxH * 0.5;

    ctx.fillStyle = solved
      ? 'rgba(6, 78, 59, 0.92)'
      : hovered
        ? 'rgba(14, 116, 144, 0.96)'
        : 'rgba(12, 34, 62, 0.92)';
    ctx.strokeStyle = solved ? '#6ee7b7' : '#7dd3fc';
    ctx.lineWidth = hovered ? 2.1 : 1.5;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = solved ? '#ecfdf5' : '#fef9c3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + boxW * 0.5, by + boxH * 0.5 + 0.5);
    ctx.restore();

    this.steleHitbox = {
      steleId: stele.id,
      x: bx - 6,
      y: by - 6,
      w: boxW + 12,
      h: Math.max(boxH + 12, sy - by + 20 * cam.zoom),
      cx: sx,
      cy: sy - 10 * cam.zoom,
      r: Math.max(46, 36 * cam.zoom),
    };
  },

  /** 首帧底图尚未解码完成时的极速视口兜底背景 */
  drawGuidedTaskBeacons(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    isAudioPlaying: boolean
  ): void {
    const beat = world.getCurrentGuidedBeat();
    if (!beat || world.hasSuccothEscort || world.currentChapter === 33) return;

    const nextActiveTask = world.getNextIncompleteTask();
    const pulse = 0.62 + 0.38 * Math.sin(world.timeSec * 3.8);
    const isMobile = cam.viewportW <= 820;

    beat.tasks.forEach((task: SandtableTask, idx: number) => {
      if (!world.isTaskVisibleInCurrentState(task)) return;
      const done = world.completedTaskIds.has(task.id);
      // 已完成的任务不再在地面留下绿色圆环，避免人物脚下出现突兀绿圈！
      if (done) return;

      const isPrimaryNext = nextActiveTask?.id === task.id;
      const isHovered = world.hoveredTaskId === task.id;

      const { wx, wy } = gridToWorld(task.gx, task.gy);
      const rawP = worldToScreen(wx, wy, cam);
      const elevY = world.getUnitElevationPx(task.gx, task.gy) * cam.zoom;
      const p = { sx: rawP.sx, sy: rawP.sy - elevY };
      if (p.sx < -120 || p.sx > cam.viewportW + 120 || p.sy < -140 || p.sy > cam.viewportH + 120) {
        return;
      }

      ctx.save();
      const ringR = ((isPrimaryNext ? 34 : 24) + (isPrimaryNext ? pulse * 7 : 0)) * cam.zoom;

      if (isPrimaryNext || isHovered) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.72 + pulse * 0.28})`;
        ctx.fillStyle = `rgba(251, 191, 36, ${0.18 + pulse * 0.1})`;
        ctx.lineWidth = 2.6;
      } else {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.62)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.lineWidth = 1.8;
      }

      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy + 6 * cam.zoom, ringR, ringR * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const floatY =
        p.sy -
        (isPrimaryNext ? 46 : 36) * cam.zoom +
        (isPrimaryNext ? Math.sin(world.timeSec * 3.6) * 3.5 : 0);
      const badgeText = isMobile
        ? isPrimaryNext
          ? task.label
          : `${idx + 1}. ${task.label}`
        : `[${idx + 1}] ${isPrimaryNext ? task.mapPrompt : task.label}`;

      ctx.font = `${isPrimaryNext ? '700 12.5px' : '600 11.5px'} "PingFang SC", "Microsoft YaHei", sans-serif`;
      const tw = ctx.measureText(badgeText).width;
      const boxW = Math.min(cam.viewportW - 24, tw + 24);
      const boxH = isPrimaryNext ? 30 : 26;
      const minSafeX = isMobile ? 12 : 376;
      const minSafeY = isMobile ? 168 : 162;
      const maxSafeY = isMobile ? cam.viewportH - 156 : cam.viewportH - 224;
      const bx = Math.max(minSafeX, Math.min(cam.viewportW - boxW - 12, p.sx - boxW * 0.5));
      const by = Math.max(minSafeY, Math.min(maxSafeY, floatY - boxH * 0.5));
      this.tryReserveLabelRect(bx, by, boxW, boxH, 8, true);

      ctx.fillStyle = isPrimaryNext
        ? 'rgba(124, 45, 18, 0.95)'
        : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = isPrimaryNext ? '#fde047' : '#38bdf8';
      ctx.lineWidth = isPrimaryNext ? 2 : 1.2;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 999);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = isPrimaryNext ? '#fef9c3' : '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + boxW * 0.5, by + boxH * 0.5 + 0.5);
      ctx.restore();

      this.taskHitboxes.push({
        taskId: task.id,
        x: bx,
        y: by,
        w: boxW,
        h: boxH,
        cx: p.sx,
        cy: p.sy + 6 * cam.zoom,
        r: Math.max(46, ringR * 1.25),
      });
    });

    // 本幕任务全部达成后：主线 100% 畅通，无任何强制出题拦路！
    const sinaiReady = beat.visualStage !== 'sinai_prologue' || world.sinaiPhase === 'prologue_done';
    if (world.areAllCurrentBeatTasksDone() && sinaiReady) {
      const script = world.getGuidedScript();
      const isLastBeat = script ? world.guidedBeatIndex >= script.beats.length - 1 : false;
      const nextChNum = world.currentChapter + 1;
      const isLastChapter = world.currentChapter === 50;
      const availLeft = isMobile ? 12 : 376;
      const rightAreaCenter = isMobile
        ? cam.viewportW * 0.5
        : 376 + (cam.viewportW - 376) * 0.5;
      const bannerY = isMobile ? cam.viewportH - 144 : cam.viewportH - 224;

      if (isAudioPlaying || !world.beatNarrationDone) {
        const calmLabel = isMobile
          ? '圣言诵读与演化进行中 · 请静心聆听'
          : '✦ 真人圣言诵读与天地演化进行中 · 请静心聆听见证';
        ctx.save();
        ctx.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(calmLabel).width;
        const bw = Math.min(cam.viewportW - availLeft - 12, tw + 26);
        const bh = 30;
        const bx = Math.max(availLeft, Math.min(cam.viewportW - bw - 12, rightAreaCenter - bw * 0.5));

        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, bannerY, bw, bh, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde68a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(calmLabel, bx + bw * 0.5, bannerY + bh * 0.5 + 0.5);
        ctx.restore();
        return;
      }

      let label = isMobile
        ? '点此进入下一幕 ›'
        : '点击此处或按 [空格] 进入下一幕 ›';
      if (isLastBeat) {
        if (isLastChapter) {
          label = '全书完成 · 查看总结 ›';
        } else if (isMobile) {
          label = `本章完成 · 进入第 ${nextChNum} 章 ›`;
        } else {
          label = `本章完成 · 点击或按 [空格] 进入第 ${nextChNum} 章`;
        }
      }

      ctx.save();
      ctx.font = '700 12.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(label).width;
      const bw = Math.min(cam.viewportW - availLeft - 12, tw + 30);
      const bh = 34;
      const bx = Math.max(availLeft, Math.min(cam.viewportW - bw - 12, rightAreaCenter - bw * 0.5));
      const by = bannerY;

      ctx.fillStyle = 'rgba(120, 53, 15, 0.95)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#fef9c3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5 + 0.5);
      ctx.restore();

      this.nextBeatBannerHitbox = { x: bx, y: by, w: bw, h: bh };
    }
  },

  drawStageFlash(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    W: number,
    H: number
  ): void {
    if (world.stageFlashAlpha <= 0.01) return;
    ctx.save();
    ctx.fillStyle = `rgba(254, 249, 195, ${world.stageFlashAlpha * 0.34})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  },

  drawChapterJourneyTrail(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const plan = world.getPlan();
    if (plan.journeySites.length < 2) return;

    const allPts: Array<{ gx: number; gy: number }> = [];
    const milestones: Array<{ gx: number; gy: number; km: number }> = [];
    let runningKm = 0;
    const stepKm = cam.zoom >= 0.45 ? 20 : cam.zoom >= 0.14 ? 80 : 250;
    let nextMarkKm = stepKm;

    for (let i = 0; i < plan.journeySites.length - 1; i++) {
      const a = MIDDLE_EAST_SITES[plan.journeySites[i]];
      const b = MIDDLE_EAST_SITES[plan.journeySites[i + 1]];
      if (!a || !b) continue;
      const seg = buildHistoricalCaravanRoute(a.gx + 0.5, a.gy + 0.8, b.gx + 0.5, b.gy + 0.8);
      seg.waypoints.forEach((wp, idx) => {
        if (i > 0 && idx === 0) return;
        allPts.push({ gx: wp.x, gy: wp.y });
        const curTotal = runningKm + wp.cumKm;
        if (curTotal >= nextMarkKm && curTotal < runningKm + seg.totalKm - stepKm * 0.35) {
          milestones.push({ gx: wp.x, gy: wp.y, km: Math.round(curTotal) });
          nextMarkKm += stepKm;
        }
      });
      runningKm += seg.totalKm;
    }

    this.strokeAoE4GoldenRibbon(ctx, allPts, cam, world.timeSec);
    this.drawRouteMilestoneBadges(ctx, milestones, cam);
  },

  drawRouteMilestoneBadges(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    milestones: Array<{ gx: number; gy: number; km: number }>,
    cam: CameraState
  ): void {
    if (cam.zoom < 0.03) return;
    ctx.save();
    ctx.font = '600 10.5px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const m of milestones) {
      const { wx, wy } = gridToWorld(m.gx, m.gy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < 80 || sx > cam.viewportW - 80 || sy < 95 || sy > cam.viewportH - 180) continue;
      const txt = `${m.km} km`;
      const tw = ctx.measureText(txt).width + 12;
      if (!this.tryReserveLabelRect(sx - tw * 0.5, sy - 9, tw, 18, 10, false)) continue;
      ctx.fillStyle = 'rgba(28, 25, 23, 0.84)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 9, tw, 18, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillText(txt, sx, sy + 0.5);
    }
    ctx.restore();
  },

  /**
   * 当镜头处于地面/山谷视角（zoom >= 0.48）时，相邻城邑按真实数十公里距离已处于屏幕视野之外（绝不再挤成隔壁邻居！），
   * 在屏幕边缘为附近 2–3 座真实方位圣经城邑显示古驿道方向里程路牌（如「↖ 往示剑 · 41 km」）！
   */
  drawOffscreenNeighborDirectionSignposts(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    if (cam.zoom < 0.48 || this.getActivePlateId(world) !== 'near_east') return;
    if (
      world.currentChapter === 33 &&
      (world.ch33EmbraceSeqPhase === 'embracing' ||
        world.ch33EmbraceSeqPhase === 'esau_run' ||
        world.ch33EmbraceSeqPhase === 'family_bow' ||
        cam.zoom >= 1.30)
    ) {
      return;
    }
    const W = cam.viewportW;
    const H = cam.viewportH;
    const isMobile = W <= 820;
    const isCh33 = world.currentChapter === 33;
    const safeLeft = isMobile ? 16 : isCh33 ? 20 : 386;
    const safeRight = W - (isCh33 && isMobile ? 54 : 82);
    const safeTop = isCh33 ? (isMobile ? 60 : 66) : isMobile ? 108 : 212;
    const safeBot = H - (isCh33 ? (isMobile ? 174 : 168) : isMobile ? 152 : 214);
    const centerSx = (safeLeft + safeRight) * 0.5;
    const centerSy = (safeTop + safeBot) * 0.5;
    const centerG = screenToGrid(centerSx, centerSy, cam);

    const offscreenCandidates: Array<{
      name: string;
      km: number;
      days: number;
      sx: number;
      sy: number;
      priority: number;
    }> = [];

    const plan = world.getPlan();
    for (const site of Object.values(MIDDLE_EAST_SITES)) {
      const hist = this.resolveSiteHistoricalState(site, world);
      if (!hist.visible) continue;
      const { wx, wy } = gridToWorld(site.gx + 0.5, site.gy + 0.5);
      const p = worldToScreen(wx, wy, cam);
      const onScreen = p.sx >= safeLeft - 20 && p.sx <= safeRight + 20 && p.sy >= safeTop - 20 && p.sy <= safeBot + 20;
      if (onScreen) continue;

      const km = Math.round(computeGridDistanceKm(centerG.gx, centerG.gy, site.gx, site.gy));
      if (km < 8 || km > 360) continue;
      const isJourney =
        plan.journeySites.includes(site.id) ||
        (world.currentChapter === 33 && (site.id === 'succoth' || site.id === 'shechem' || site.id === 'seir'));
      offscreenCandidates.push({
        name: hist.label.split(' · ')[0].replace(/（.*）/, ''),
        km,
        days: Math.max(1, Math.round(km / 26)),
        sx: p.sx,
        sy: p.sy,
        priority: (isJourney ? 500 : 100) - km * 0.4,
      });
    }

    offscreenCandidates.sort((a, b) => b.priority - a.priority);
    const picked = offscreenCandidates.slice(0, 3);
    if (picked.length === 0) return;

    ctx.save();
    ctx.font = isCh33
      ? '600 11px "Songti SC", "STSong", "Noto Serif CJK SC", SimSun, serif'
      : '600 11px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textBaseline = 'middle';

    for (const item of picked) {
      const dx = item.sx - centerSx;
      const dy = item.sy - centerSy;
      const ang = Math.atan2(dy, dx);
      const arrow =
        Math.abs(dx) > Math.abs(dy) * 1.8
          ? dx > 0
            ? '→'
            : '←'
          : Math.abs(dy) > Math.abs(dx) * 1.8
            ? dy > 0
              ? '↓'
              : '↑'
            : dx > 0
              ? dy > 0
                ? '↘'
                : '↗'
              : dy > 0
                ? '↙'
                : '↖';

      const halfW = (safeRight - safeLeft) * 0.5 - 56;
      const halfH = (safeBot - safeTop) * 0.5 - 22;
      const scale = Math.min(
        Math.abs(Math.cos(ang)) > 0.01 ? halfW / Math.abs(Math.cos(ang)) : 9999,
        Math.abs(Math.sin(ang)) > 0.01 ? halfH / Math.abs(Math.sin(ang)) : 9999
      );
      const px = centerSx + Math.cos(ang) * scale;
      const py = centerSy + Math.sin(ang) * scale;

      const label = `${arrow} 往${item.name} · ${item.km} km（约${item.days}日）`;
      const tw = ctx.measureText(label).width + 18;
      const bh = 23;
      const bx = Math.max(safeLeft, Math.min(safeRight - tw, px - tw * 0.5));
      const by = Math.max(safeTop, Math.min(safeBot - bh, py - bh * 0.5));

      if (!this.tryReserveLabelRect(bx, by, tw, bh, 8, false)) continue;

      ctx.fillStyle = isCh33 ? 'rgba(21, 31, 41, 0.84)' : 'rgba(28, 25, 23, 0.86)';
      ctx.strokeStyle = isCh33 ? 'rgba(228, 188, 119, 0.48)' : 'rgba(245, 158, 11, 0.62)';
      ctx.lineWidth = isCh33 ? 1.0 : 1.1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, bh, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isCh33 ? '#f7edda' : '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + tw * 0.5, by + bh * 0.5 + 0.5);
    }
    ctx.restore();
  },

  /** 正在远途跋涉时，在车队上方实时跳动「已行进公里数 / 总公里数 · 古商队预计天数」里程计 */
  drawLiveCaravanOdometer(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const route = world.activeCaravanRoute;
    if (!route || route.waypoints.length < 2) return;
    const hero = world.units.find(
      (u) => u.faction === 'player' && (u.kind === 'patriarch' || u.kind === 'moses')
    );
    if (!hero || hero.path.length === 0) return;

    const startWp = route.waypoints[0];
    const heroW = gridToWorld(hero.x, hero.y);
    const doneKm = Math.min(
      route.totalKm,
      Math.max(0.5, Math.round((Math.hypot(heroW.wx - startWp.wx, heroW.wy - startWp.wy) / PX_PER_KM) * 10) / 10)
    );
    const totalKmInt = Math.round(route.totalKm);
    const curDay = Math.max(1, Math.min(route.estimatedDays, Math.ceil(doneKm / 26)));

    const p = worldToScreen(heroW.wx, heroW.wy, cam);
    const isMobile = cam.viewportW <= 820;
    const isCh33 = world.currentChapter === 33;
    const txt = `🐪 实际跋涉里程：${Math.round(doneKm)} / ${totalKmInt} 公里 · 第 ${curDay}/${route.estimatedDays} 日脚程`;
    ctx.save();
    ctx.font = '700 11.5px "PingFang SC", "Microsoft YaHei", sans-serif';
    const minLeft = isMobile ? 12 : isCh33 ? 20 : 380;
    const rightPad = isMobile ? 64 : 84;
    const tw = Math.min(cam.viewportW - minLeft - rightPad, ctx.measureText(txt).width + 20);
    const bh = 24;
    const clampedX = Math.max(minLeft, Math.min(cam.viewportW - tw - rightPad, p.sx - tw * 0.5));
    const topSafe = isCh33 ? (isMobile ? 62 : 68) : 108;
    const baseY = Math.max(topSafe, p.sy - Math.max(112, 134 * cam.zoom));
    const candidates = [
      { x: clampedX, y: baseY },
      { x: clampedX, y: Math.max(topSafe, baseY - bh - 10) },
      { x: Math.max(minLeft, Math.min(cam.viewportW - tw - rightPad, cam.viewportW * 0.5 - tw * 0.5)), y: topSafe },
    ];
    let placed: { x: number; y: number } | null = null;
    for (const c of candidates) {
      if (this.tryReserveLabelRect(c.x, c.y, tw, bh, 8, false)) {
        placed = c;
        break;
      }
    }
    if (!placed) {
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(69, 26, 3, 0.92)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(placed.x, placed.y, tw, bh, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, placed.x + tw * 0.5, placed.y + bh * 0.5 + 0.5, tw - 14);
    ctx.restore();
  },

  /** Google Maps 同款动态公里比例尺标尺（随无极缩放实时在 500米 ~ 2000公里 之间平滑切换！） */
};
