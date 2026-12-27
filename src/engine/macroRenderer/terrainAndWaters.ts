import { getTerrainPlateImage, plateUvToGrid, TERRAIN_PLATES, TerrainPlateId } from '../../assets/terrainPlates';
import { SteleQuestItem } from '../../data/steleQuests';
import { MacroWorld } from '../../game/macroWorld';
import { TileTerrain } from '../../types';
import { GLOBE_PURE_ZOOM_MAX } from '../continuousGlobeRenderer';
import { SelectionBox } from '../gameRenderer';
import { CameraState, gridToWorld, TILE_W, worldToScreen } from '../isometric';
import { creatPos } from './constantsAndState';
import type { MacroRenderer } from '../macroRenderer';

export const macroTerrainAndWatersMethods = {
  renderMain(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    selBox: SelectionBox,
    isAudioPlaying = false,
    activeStele?: SteleQuestItem,
    isSteleSolved = false
  ): void {
    const W = cam.viewportW;
    const H = cam.viewportH;
    this.taskHitboxes = [];
    this.steleHitbox = null;
    this.nextBeatBannerHitbox = null;
    const isCh33Showcase = world.currentChapter === 33 && !this.panoramaView;
    this.isCh33Frame = isCh33Showcase;
    const ch33StateForSafe = isCh33Showcase ? world.getCh33ShowcaseState() : null;
    this.resetPlacedLabels(
      cam,
      world.isGuidedChapter(),
      isCh33Showcase,
      ch33StateForSafe?.phase === 'act1_embrace'
    );
    const shakeActive = world.cameraShakeTimer > 0 && world.cameraShakeIntensity > 0;
    const shakeX = shakeActive ? Math.sin(world.timeSec * 92) * world.cameraShakeIntensity : 0;
    const shakeY = shakeActive ? Math.cos(world.timeSec * 108) * world.cameraShakeIntensity * 0.75 : 0;
    if (shakeActive) {
      ctx.save();
      ctx.translate(shakeX, shakeY);
    }
    try {

    const stage = world.creationStage;

    const activePlateId = this.getActivePlateId(world);

    // 0. Google-Earth 级无极连续「3D 太空圆地球 ⟷ 大陆板块 ⟷ 近东河谷地面」同画布过渡！
    const showGlobe = this.globe.isGlobeVisibleAtZoom(cam.zoom);
    const terrainOpacity = showGlobe ? this.globe.getTerrainOpacityForZoom(cam.zoom) : 1.0;
    if (showGlobe) {
      this.globe.renderSeamlessGlobeBackdrop(
        ctx,
        cam,
        world.currentChapter,
        world.timeSec,
        activePlateId === 'near_east'
      );
      if (cam.zoom <= GLOBE_PURE_ZOOM_MAX) {
        this.drawGoogleMapsScaleBar(ctx, cam);
        this.drawStageFlash(ctx, world, W, H);
        return;
      }
    }

    // 1. 旱地尚未露出的创世前期（头一日、第二日，以及第三日尚未点击聚水露旱地之前）
    if (
      stage === 'void_waters' ||
      stage === 'day1_light' ||
      stage === 'day2_sky' ||
      (stage === 'day3_land_flora' && !world.isDryLandCreated())
    ) {
      const waterStage = stage === 'day3_land_flora' ? 'day2_sky' : stage;
      this.renderPrimordialWaters3D(ctx, world, cam, waterStage);
      this.drawAoE4GuidedTrail(ctx, world, cam);
      this.drawUnitsOnPrimordialWaters(ctx, world, cam, activeStele, isSteleSolved);
      this.drawEffects(ctx, world, cam);
      this.drawGuidedTaskBeacons(ctx, world, cam, isAudioPlaying);
      this.drawStageFlash(ctx, world, W, H);
      return;
    }

    // 2. 西奈山 45° 3D 沙盘 / 第三日聚水露陆及以后（含第 2 章伊甸四河、第 3–50 章古近东全境 3D 沙盘）
    const isDay3Staging = world.currentChapter === 1 && stage === 'day3_land_flora';

    ctx.save();
    if (terrainOpacity < 0.999) {
      ctx.globalAlpha = terrainOpacity;
    }
    const plateDrawn = this.renderTerrainBaseplate3D(
      ctx,
      activePlateId,
      world,
      cam,
      isDay3Staging,
      !showGlobe
    );
    if (!plateDrawn) {
      this.renderFallbackProceduralTiles(ctx, world, cam, isDay3Staging);
    }
    ctx.restore();

    this.drawFloodSurface(ctx, world, cam);

    // 第三日草木生长波纹光环（随真人朗读由近及远掠过 3D 大陆）
    if (isDay3Staging && world.floraWaveRadius > 1 && world.floraWaveRadius < 64) {
      const { wx: owx, wy: owy } = gridToWorld(world.floraOrigin.gx + 0.5, world.floraOrigin.gy + 0.5);
      const op = worldToScreen(owx, owy, cam);
      const rx = world.floraWaveRadius * TILE_W * 0.52 * cam.zoom;
      const ry = rx * 0.5;
      const fade = Math.max(0, 1 - world.floraWaveRadius / 64);
      ctx.save();
      ctx.strokeStyle =
        world.ch1FloraStage === 1
          ? `rgba(74, 222, 128, ${0.62 * fade})`
          : world.ch1FloraStage === 2
            ? `rgba(250, 204, 21, ${0.65 * fade})`
            : `rgba(253, 224, 71, ${0.68 * fade})`;
      ctx.lineWidth = 3 * cam.zoom;
      ctx.beginPath();
      ctx.ellipse(op.sx, op.sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 西奈山序幕：未降火前微覆静谧夜幕星光，降火后暖金天光渐透
    if (stage === 'sinai_prologue') {
      this.drawSinaiNightSkyAtmosphere(ctx, world, W, H);
    }

    // 3. 路径金带（地理水系标注移至最后按低优先级防遮挡绘制）
    if (!world.isGuidedChapter()) {
      this.drawChapterJourneyTrail(ctx, world, cam);
    } else {
      this.drawAoE4GuidedTrail(ctx, world, cam);
    }

    // 4. 创 2:8–25 绘制伊甸四道大河动态流光（叠加在 3D 瀑布河道之上，踏勘时逐条点亮）
    if (
      stage === 'ch2_eden_rivers' ||
      stage === 'ch2_covenant_cmd' ||
      stage === 'ch2_name_animals' ||
      stage === 'ch2_build_eve'
    ) {
      this.drawEdenFourRiversOverlay(ctx, world, cam);
    }

    // 5. 第三日播撒「结子菜蔬麦浪」后，在河谷梯田叠加微风摇曳金麦浪粒子
    if (world.currentChapter === 1 && world.ch1FloraStage >= 2) {
      this.drawFertileWheatPatches(ctx, world, cam);
    }

    const { deferredEntityTags, escort } = this.renderDepthSortedWorld(
      ctx,
      world,
      cam,
      W,
      H,
      activePlateId,
      stage,
      activeStele,
      isSteleSolved
    );

    // 7. 第三日果林成就徽记：展示「果子包着核 · 各从其类」微距金印
    if (isDay3Staging && world.ch1FloraStage >= 3) {
      const orchardPos = creatPos(0.56, 0.36);
      const { wx, wy } = gridToWorld(orchardPos.gx, orchardPos.gy);
      const p = worldToScreen(wx, wy, cam);
      this.drawSeedCoreCutawayBadge(ctx, p.sx, p.sy - 38 * cam.zoom, cam.zoom, world.timeSec);
    }

    // 8. 第五日及以后：深海大鱼（巨鲸）跃水与天空飞鸟翱翔
    if (
      stage === 'day5_sea_birds' ||
      stage === 'day6_animals_human' ||
      stage === 'ch2_sabbath' ||
      stage === 'ch2_name_animals'
    ) {
      this.drawWhalesFishAndBirds(
        ctx,
        world,
        cam,
        world.ch1Day5SeaLit || world.currentChapter >= 2,
        world.ch1Day5BirdsLit || world.currentChapter >= 2,
        stage === 'ch2_name_animals'
      );
    }

    // 9. 创 2:4–7 腾起水雾与吹入生气特效；创 2:21–25 夫妻一体金环特效；创 33 章《帝国时代》警戒圈/渡口浅滩/护牧状态层
    if (stage === 'ch2_form_adam') {
      this.drawGroundMistAndBreathOfLife(ctx, world, cam);
    } else if (stage === 'ch2_build_eve') {
      this.drawMarriageCovenantAura(ctx, world, cam);
    } else if (world.currentChapter === 33) {
      this.drawChapter33Atmosphere(ctx, world, W, H, cam.zoom);
      this.drawChapter33RtsTacticalOverlays(ctx, world, cam);
    }

    // 10. 第四日日月众星苍穹弧 / 第七日圣安息金光层
    if (stage === 'day4_luminaries') {
      this.drawCelestialLuminariesOverlay(ctx, world, W, H);
    } else if (stage === 'ch2_sabbath') {
      this.drawSabbathBlessingAtmosphere(ctx, world, W, H);
    }

    // 11. 粒子特效与按严格优先级排布的防碰撞标签层（引导任务 > 角色名牌 > 本章核心地标 > 远景城邑 > 海洋水系）
    this.drawEffects(ctx, world, cam);

    if (world.isGuidedChapter()) {
      this.drawGuidedTaskBeacons(ctx, world, cam, isAudioPlaying);
    }
    deferredEntityTags.sort((a, b) => b.priority - a.priority);
    for (const tag of deferredEntityTags) {
      this.drawGuidedEntityTag(ctx, tag.label, tag.sx, tag.sy, tag.zoom, tag.highlight);
    }
    if (world.currentChapter >= 3) {
      this.drawSiteNameplates(ctx, world, cam);
      if (!escort) {
        this.drawOffscreenNeighborDirectionSignposts(ctx, world, cam);
        this.drawLiveCaravanOdometer(ctx, world, cam);
      }
      this.drawGeographicLabels(ctx, world, cam);
    }
    this.drawGoogleMapsScaleBar(ctx, cam);
    if (!world.isGuidedChapter() || stage === 'scripture_journey') {
      this.drawWeatherAtmosphere(ctx, world, W, H);
    }

    this.drawStageFlash(ctx, world, W, H);

    if (selBox.active) {
      const x = Math.min(selBox.startX, selBox.curX);
      const y = Math.min(selBox.startY, selBox.curY);
      const w = Math.abs(selBox.curX - selBox.startX);
      const h = Math.abs(selBox.curY - selBox.startY);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }
    } finally {
      if (shakeActive) ctx.restore();
    }
  },

  /**
   * 渲染《帝国时代 IV》45° 预渲染高精度 3D 地形浮雕沙盘底图（含边缘柔化融合与第三日荒岩->翠绿渐变）
   */
  renderTerrainBaseplate3D(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    plateId: TerrainPlateId,
    world: MacroWorld,
    cam: CameraState,
    isDay3Staging: boolean,
    fillAmbientBg = true
  ): boolean {
    const img = getTerrainPlateImage(plateId);
    if (!img) return false;

    const W = cam.viewportW;
    const H = cam.viewportH;
    const spec = TERRAIN_PLATES[plateId];

    // 1. 远景无缝环境底色（若正在与太空圆地球叠化过渡，则保留宇宙球面背景不覆盖！）
    if (fillAmbientBg) {
      ctx.fillStyle = spec.ambientColor;
      ctx.fillRect(0, 0, W, H);
    }

    const center = gridToWorld(spec.anchorGx, spec.anchorGy);
    const topLeft = worldToScreen(center.wx - spec.widthW * 0.5, center.wy - spec.heightW * 0.5, cam);
    const dw = spec.widthW * cam.zoom;
    const dh = spec.heightW * cam.zoom;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 第三日「聚水露旱地 -> 青草 -> 菜蔬麦浪 -> 果林」多阶段 3D 演化过渡
    if (isDay3Staging) {
      const abyssImg = getTerrainPlateImage('abyss');
      if (abyssImg && world.landRevealProgress < 0.99) {
        ctx.drawImage(abyssImg, topLeft.sx, topLeft.sy, dw, dh);
      }
      const revealAlpha = Math.max(0.05, Math.min(1, world.landRevealProgress * 1.12));
      if (world.ch1FloraStage === 0) {
        // 刚露出旱地尚未长草时：呈现苍凉褐岩初露大陆质感
        ctx.save();
        ctx.globalAlpha = revealAlpha;
        try {
          ctx.filter = 'saturate(0.24) sepia(0.32) brightness(0.92)';
        } catch {
          // ignore if filter unsupported
        }
        ctx.drawImage(img, topLeft.sx, topLeft.sy, dw, dh);
        ctx.restore();
      } else {
        // 先铺初露岩层，再按草木阶数叠印生机盎然的翡翠绿野与金黄谷地
        const lushRatio =
          world.ch1FloraStage === 1 ? 0.58 : world.ch1FloraStage === 2 ? 0.84 : 1.0;
        if (lushRatio < 0.99) {
          ctx.save();
          ctx.globalAlpha = revealAlpha;
          try {
            ctx.filter = 'saturate(0.28) sepia(0.26) brightness(0.94)';
          } catch {
            // ignore
          }
          ctx.drawImage(img, topLeft.sx, topLeft.sy, dw, dh);
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = revealAlpha * lushRatio;
        ctx.drawImage(img, topLeft.sx, topLeft.sy, dw, dh);
        ctx.restore();
      }
    } else {
      ctx.drawImage(img, topLeft.sx, topLeft.sy, dw, dh);
    }

    // 2.5 原生手绘地面高精度分块渲染引擎（TerrainSplatRenderer）：
    // - 远景卫星级（zoom <= 0.085）直接展示无边框 NASA/近东全境无缝卫星底图；中近景（0.085 -> 0.16）丝滑渐显 1.6 texel/world-unit 手绘草甸/砂砾/石灰岩/清澈河滩瓦片！
    if (plateId === 'near_east') {
      const splatOpacity = Math.max(0, Math.min(1, (cam.zoom - 0.085) / 0.075));
      if (splatOpacity > 0.01) {
        this.splat.renderNearEastCrispSplat(ctx, cam, splatOpacity);
      }
    } else if (plateId === 'sinai' || plateId === 'creation' || plateId === 'eden') {
      this.splat.renderPlateZoomedDetailOverlay(
        ctx,
        plateId,
        topLeft.sx,
        topLeft.sy,
        dw,
        dh,
        cam.zoom
      );
    }

    // 2.8 四周边缘丝滑羽化融入远景环境色，缩放拖移绝无生硬图片边界
    const feather = Math.max(24, Math.min(dw, dh) * 0.055);
    const amb = spec.ambientColor;

    const topG = ctx.createLinearGradient(0, topLeft.sy, 0, topLeft.sy + feather);
    topG.addColorStop(0, amb);
    topG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topG;
    ctx.fillRect(topLeft.sx - 2, topLeft.sy - 2, dw + 4, feather + 2);

    const botG = ctx.createLinearGradient(0, topLeft.sy + dh - feather, 0, topLeft.sy + dh);
    botG.addColorStop(0, 'rgba(0,0,0,0)');
    botG.addColorStop(1, amb);
    ctx.fillStyle = botG;
    ctx.fillRect(topLeft.sx - 2, topLeft.sy + dh - feather, dw + 4, feather + 2);

    const leftG = ctx.createLinearGradient(topLeft.sx, 0, topLeft.sx + feather, 0);
    leftG.addColorStop(0, amb);
    leftG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftG;
    ctx.fillRect(topLeft.sx - 2, topLeft.sy - 2, feather + 2, dh + 4);

    const rightG = ctx.createLinearGradient(topLeft.sx + dw - feather, 0, topLeft.sx + dw, 0);
    rightG.addColorStop(0, 'rgba(0,0,0,0)');
    rightG.addColorStop(1, amb);
    ctx.fillStyle = rightG;
    ctx.fillRect(topLeft.sx + dw - feather, topLeft.sy - 2, feather + 2, dh + 4);

    // 3. 动态水面星芒波光（让 3D 河流、瀑布与海洋呈现实时水波律动）
    this.drawDynamicWaterSparkles3D(ctx, plateId, world.timeSec, topLeft.sx, topLeft.sy, dw, dh, cam.zoom);

    ctx.restore();
    return true;
  },

  drawDynamicWaterSparkles3D(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    plateId: TerrainPlateId,
    timeSec: number,
    px: number,
    py: number,
    pw: number,
    ph: number,
    zoom: number
  ): void {
    const waterUvs: Record<TerrainPlateId, Array<[number, number]>> = {
      sinai: [],
      abyss: [],
      creation: [
        [0.72, 0.22],
        [0.80, 0.62],
        [0.56, 0.84],
        [0.34, 0.92],
      ],
      eden: [
        [0.52, 0.24],
        [0.56, 0.52],
        [0.36, 0.64],
        [0.73, 0.72],
        [0.78, 0.36],
      ],
      near_east: [
        [0.18, 0.52],
        [0.15, 0.70],
        [0.33, 0.86],
        [0.65, 0.40],
        [0.88, 0.66],
      ],
    };

    const pts = waterUvs[plateId] || [];
    ctx.save();
    for (let i = 0; i < pts.length; i++) {
      const [u, v] = pts[i];
      const sx = px + u * pw + Math.sin(timeSec * 1.4 + i * 2.1) * 8 * zoom;
      const sy = py + v * ph + Math.cos(timeSec * 1.1 + i * 1.7) * 4 * zoom;
      const alpha = 0.25 + 0.38 * Math.abs(Math.sin(timeSec * 2.8 + i * 1.3));
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.lineWidth = 1.5 * zoom;
      ctx.beginPath();
      ctx.moveTo(sx - 9 * zoom, sy);
      ctx.quadraticCurveTo(sx, sy - 2.5 * zoom, sx + 9 * zoom, sy);
      ctx.stroke();
    }
    ctx.restore();
  },

  /**
   * 创 1:1–8（旱地露出以前）：渊面黑暗 -> 黑暗中显现太初真光分开光暗（无云、无陆地、无草木、无太阳）-> 第二日造空气分开上下诸水
   */
  renderPrimordialWaters3D(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    stage: 'void_waters' | 'day1_light' | 'day2_sky'
  ): void {
    const W = cam.viewportW;
    const H = cam.viewportH;
    const t = world.timeSec;
    const lightP = stage === 'day1_light' ? world.day1LightProgress : stage === 'day2_sky' ? 1 : 0;
    const skyP = stage === 'day2_sky' ? world.day2SkyProgress : 0;

    const plateDrawn = this.renderTerrainBaseplate3D(ctx, 'abyss', world, cam, false);
    if (!plateDrawn) {
      this.renderPrimordialWatersFallback(ctx, world, cam, stage);
      return;
    }

    if (stage === 'void_waters') {
      // 创 1:2「地是空虚混沌，渊面黑暗；神的灵运行在水面上」：保持真正的幽暗深渊，唯有神的灵运行其上的微弱灵波
      ctx.save();
      ctx.fillStyle = 'rgba(1, 3, 9, 0.62)';
      ctx.fillRect(0, 0, W, H);

      const spiritPos = plateUvToGrid('abyss', 0.36, 0.56);
      const { wx, wy } = gridToWorld(spiritPos.gx, spiritPos.gy);
      const center = worldToScreen(wx, wy, cam);
      for (let i = 0; i < 4; i++) {
        const phase = (t * 0.28 + i * 0.25) % 1;
        const rx = (24 + phase * 112) * cam.zoom;
        const ry = rx * 0.46;
        ctx.strokeStyle = `rgba(148, 163, 184, ${(1 - phase) * 0.32})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(center.sx, center.sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (stage === 'day1_light' && lightP > 0.01) {
      // 创 1:3–5「神说：要有光，就有了光。神看光是好的，就把光暗分开了」：在纯粹无边的黑暗深渊中显出真光，分开昼与夜！
      ctx.save();
      // 左侧深渊保持浓重夜暗，右侧由太初真光破暗而出
      const darkVeil = ctx.createLinearGradient(0, H * 0.85, W * 0.85, H * 0.12);
      darkVeil.addColorStop(0, 'rgba(1, 3, 10, 0.86)');
      darkVeil.addColorStop(0.48, 'rgba(2, 6, 18, 0.58)');
      darkVeil.addColorStop(1, 'rgba(2, 6, 18, 0.05)');
      ctx.fillStyle = darkVeil;
      ctx.fillRect(0, 0, W, H);

      ctx.globalAlpha = Math.min(1, Math.pow(lightP, 0.75));
      const lx = W * 0.64;
      const ly = H * 0.34;
      const maxR = Math.hypot(W, H) * (0.34 + 0.58 * lightP);
      const coreGlow = ctx.createRadialGradient(lx, ly, 6, lx, ly, maxR);
      coreGlow.addColorStop(0, 'rgba(255, 254, 244, 0.98)');
      coreGlow.addColorStop(0.18, 'rgba(254, 240, 138, 0.84)');
      coreGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.34)');
      coreGlow.addColorStop(0.74, 'rgba(15, 23, 42, 0.05)');
      coreGlow.addColorStop(1, 'rgba(1, 3, 10, 0)');
      ctx.fillStyle = coreGlow;
      ctx.fillRect(0, 0, W, H);

      // 水面上的太初光波反射（无陆地、无云层、无太阳圆盘）
      for (let r = 0; r < 16; r++) {
        const wy = H * (0.40 + r * 0.032);
        const shimmerW = (44 + r * 15) * lightP * (0.85 + 0.15 * Math.sin(t * 2.4 + r));
        const wx = lx - r * 11 + Math.sin(t * 1.9 + r * 1.3) * 10;
        ctx.fillStyle = `rgba(254, 243, 199, ${(0.46 - r * 0.024) * lightP})`;
        ctx.beginPath();
        ctx.ellipse(wx, wy, shimmerW, 2.5 + r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (lightP > 0.22) {
        const textAlpha = Math.min(1, (lightP - 0.22) / 0.45);
        ctx.font = '700 15px "Songti SC", serif';
        ctx.fillStyle = `rgba(255, 251, 235, ${0.96 * textAlpha})`;
        ctx.fillText('光 · 神称光为「昼」（黑暗深渊中显现的太初真光）', W * 0.52, H * 0.22);
        ctx.fillStyle = `rgba(148, 163, 184, ${0.90 * textAlpha})`;
        ctx.fillText('暗 · 神称暗为「夜」（光暗分开）', W * 0.29, H * 0.76);
      }
      ctx.restore();
    } else if (stage === 'day2_sky' && skyP > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, skyP);
      const skyBg = ctx.createLinearGradient(0, 0, 0, H * 0.52);
      skyBg.addColorStop(0, 'rgba(12, 74, 110, 0.92)');
      skyBg.addColorStop(0.62, 'rgba(14, 165, 233, 0.58)');
      skyBg.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = skyBg;
      ctx.fillRect(0, 0, W, H * 0.52);

      for (let i = 0; i < 7; i++) {
        const cx = ((i * 230 + t * (13 + (i % 3) * 5)) % (W + 260)) - 130;
        const cy = H * (0.13 + (i % 3) * 0.07) - (1 - skyP) * 32;
        ctx.fillStyle = 'rgba(240, 249, 255, 0.82)';
        ctx.beginPath();
        ctx.arc(cx, cy, 32, 0, Math.PI * 2);
        ctx.arc(cx + 26, cy - 8, 40, 0, Math.PI * 2);
        ctx.arc(cx + 56, cy + 2, 30, 0, Math.PI * 2);
        ctx.fill();
      }
      if (skyP > 0.4) {
        ctx.font = '600 14px "Songti SC", serif';
        ctx.fillStyle = `rgba(240, 249, 255, ${Math.min(0.94, (skyP - 0.4) * 1.6)})`;
        ctx.textAlign = 'center';
        ctx.fillText('空气以上的水与空气以下的水分开 · 神称空气为「天」', W * 0.52, H * 0.24);
      }
      ctx.restore();
    }
  },

  /**
   * 《帝国时代 IV》标志性流光金色历史引路丝带（指引盘山石阶与当前待勘探目标）
   */
  renderFallbackProceduralTiles(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    isDay3Staging: boolean
  ): void {
    const W = cam.viewportW;
    const H = cam.viewportH;
    ctx.fillStyle = world.creationStage === 'sinai_prologue' ? '#16110d' : '#12202f';
    ctx.fillRect(0, 0, W, H);
    void cam;
    void isDay3Staging;
    const _unusedTerrain: TileTerrain = 'sand';
    void _unusedTerrain;
  },

  renderPrimordialWatersFallback(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    stage: 'void_waters' | 'day1_light' | 'day2_sky'
  ): void {
    const W = cam.viewportW;
    const H = cam.viewportH;
    const baseBg = ctx.createLinearGradient(0, 0, 0, H);
    baseBg.addColorStop(0, stage === 'day2_sky' ? '#0c4a6e' : '#030711');
    baseBg.addColorStop(0.55, '#071426');
    baseBg.addColorStop(1, '#040a14');
    ctx.fillStyle = baseBg;
    ctx.fillRect(0, 0, W, H);
    void world;
    void cam;
  },

  drawUnitsOnPrimordialWaters(
    this: MacroRenderer,
    _ctx: CanvasRenderingContext2D,
    _world: MacroWorld,
    _cam: CameraState,
    _activeStele?: SteleQuestItem,
    _isSteleSolved = false
  ): void {
    // 空虚混沌渊面唯有神的灵运行与太初真光，无人类或石碑
  },

  /** 第三日「结种子的菜蔬」：在原始谷地野生草甸上叠加随风摇曳的野生谷穗草芒（无人工田埂） */
  drawFertileWheatPatches(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const spots = [
      creatPos(0.50, 0.56),
      creatPos(0.32, 0.65),
      creatPos(0.24, 0.24),
    ];
    const sway = Math.sin(world.timeSec * 2.4) * 2.0 * cam.zoom;
    ctx.save();
    for (const pos of spots) {
      const { wx, wy } = gridToWorld(pos.gx, pos.gy);
      const p = worldToScreen(wx, wy, cam);
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.72)';
      ctx.lineWidth = 1.4 * cam.zoom;
      for (let i = 0; i < 16; i++) {
        const ang = i * 2.39996;
        const rad = Math.sqrt(i + 1) * 4.5 * cam.zoom;
        const px = p.sx + Math.cos(ang) * rad;
        const py = p.sy + Math.sin(ang) * rad * 0.55;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + sway, py - 7.5 * cam.zoom);
        ctx.stroke();
      }
    }
    ctx.restore();
  },

  /** 第四日（创 1:14–19）：天空大小二光与众星的自然光晕与铭牌（严禁摆放人类黄铜浑天仪/石台！） */
};
