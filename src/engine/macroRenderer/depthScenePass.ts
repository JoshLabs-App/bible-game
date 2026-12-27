import { drawHdSpriteCentered } from '../../assets/hdSprites';
import { TerrainPlateId } from '../../assets/terrainPlates';
import { getAmbientUrbanTownsfolk, resolveEraAttireRegime, resolveSiteSettlementSprawl } from '../../data/historicalConstraints';
import { CreationVisualStage } from '../../data/guidedCreationChapters';
import { SteleQuestItem } from '../../data/steleQuests';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { MacroWorld, SINAI_ANCHOR_GRID } from '../../game/macroWorld';
import { SUCCOTH_CAMP, SUCCOTH_ROLES } from '../../game/succothEscort';
import { CameraState, gridToWorld, screenToGrid, worldToScreen } from '../isometric';
import { SUCCOTH_FLOCK_CULL_MARGIN } from '../succothFlockRenderer';
import { creatPos, edenPos, JABBOK_DRY_BANK } from './constantsAndState';
import type { MacroRenderer } from '../macroRenderer';

export const macroDepthSceneMethods = {
  renderDepthSortedWorld(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState,
    W: number,
    H: number,
    activePlateId: TerrainPlateId,
    stage: CreationVisualStage | null,
    activeStele?: SteleQuestItem,
    isSteleSolved = false
  ) {
    // 6. Y-Sorting 深度排序绘制（圣地奇观 / 西奈山巅奇火 / 支线圣卷碑 / 摩西与先祖角色）
    interface DrawCmd {
      depth: number;
      draw: () => void;
    }
    const drawList: DrawCmd[] = [];

    // 5b. 视口裁剪按需手绘橄榄/橡树林点缀（适用于 64,800x60,000 巨型地图，零内存占用，避开地标与河海！）
    if (activePlateId === 'near_east' && cam.zoom >= 0.72) {
      const treeAlpha = Math.min(0.92, (cam.zoom - 0.72) / 0.25);
      const corners = [
        screenToGrid(0, 0, cam),
        screenToGrid(W, 0, cam),
        screenToGrid(W, H, cam),
        screenToGrid(0, H, cam),
      ];
      const minGx = Math.max(12, Math.floor(Math.min(...corners.map((c) => c.gx)) / 5) * 5);
      const maxGx = Math.min(world.mapSize - 12, Math.ceil(Math.max(...corners.map((c) => c.gx)) / 5) * 5);
      const minGy = Math.max(12, Math.floor(Math.min(...corners.map((c) => c.gy)) / 5) * 5);
      const maxGy = Math.min(world.mapSize - 12, Math.ceil(Math.max(...corners.map((c) => c.gy)) / 5) * 5);

      if ((maxGx - minGx) * (maxGy - minGy) < 16000) {
        for (let gy = minGy; gy <= maxGy; gy += 5) {
          for (let gx = minGx; gx <= maxGx; gx += 5) {
            const h = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
            const r = h - Math.floor(h);
            if (r < 0.78) continue;
            const { wx: nwx, wy: nwy } = gridToWorld(gx + (r - 0.5) * 2.2, gy + ((r * 7) % 1 - 0.5) * 2.2);
            const { sx: nsx, sy: nsy } = worldToScreen(nwx, nwy, cam);
            if (nsx < -80 || nsx > W + 80 || nsy < -80 || nsy > H + 80) continue;
            const biome = this.splat.getBiomeAtWorld(nwx, nwy);
            if (biome.water > 0.04 || biome.grass < 0.42) continue;
            // 留空圣经城邑与外围街巷建筑群净空区（半径 12 格内不种野树遮挡城门与民居）
            let nearSite = false;
            for (const s of Object.values(MIDDLE_EAST_SITES)) {
              if (Math.abs(s.gx - gx) < 12 && Math.abs(s.gy - gy) < 12) {
                nearSite = true;
                break;
              }
            }
            if (nearSite) continue;
            const depthVal = gx + gy + 0.48;
            const flip = (gx + gy) % 2 === 0;
            drawList.push({
              depth: depthVal,
              draw: () => {
                const tSz = Math.max(44, Math.min(76, 54 * cam.zoom));
                ctx.save();
                ctx.globalAlpha = treeAlpha;
                ctx.translate(nsx, nsy);
                drawHdSpriteCentered(ctx, 'sacred_oak', {
                  sizePx: tSz,
                  flipX: flip,
                  anchorBottomRatio: 0.08,
                });
                ctx.restore();
              },
            });
          }
        }
      }
    }

    // 6a. 何烈山高处岩台荆棘火焰 / 第四日天际光体铭牌 / 伊甸双圣树微光铭牌 / 哈腓拉天然矿藏 / 常规章节城邑建筑
    if (stage === 'sinai_prologue') {
      const { wx, wy } = gridToWorld(SINAI_ANCHOR_GRID.gx, SINAI_ANCHOR_GRID.gy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      const effectiveFlame =
        world.sinaiPhase === 'prologue_done'
          ? Math.max(0.18, world.sinaiFireProgress * 0.32)
          : world.sinaiFireProgress;
      drawList.push({
        depth: SINAI_ANCHOR_GRID.gx + SINAI_ANCHOR_GRID.gy + 0.45,
        draw: () => {
          this.proc.drawSinaiSummitFire3D(
            ctx,
            sx,
            sy,
            cam.zoom,
            world.timeSec,
            effectiveFlame,
            0,
            world.sinaiHolyGround
          );
          const mtTag =
            world.sinaiPhase === 'prologue_done'
              ? '何烈山岩台 · 荆棘异象显现礼成'
              : world.sinaiFireProgress > 0.08
                ? '荒漠荆棘丛 · 被火烧着却没有烧毁（出 3:2）'
                : '神的山何烈山 · 岩台荆棘丛';
          this.drawGuidedEntityTag(
            ctx,
            mtTag,
            sx,
            sy - Math.max(62, 76 * cam.zoom),
            cam.zoom,
            world.sinaiFireProgress > 0.08 && world.sinaiPhase !== 'prologue_done'
          );
        },
      });
    } else if (stage === 'day4_luminaries') {
      const eastSun = creatPos(0.62, 0.25);
      const westMoon = creatPos(0.35, 0.22);
      for (const [pos, lbl, lit, isSun] of [
        [eastSun, '大光管昼 · 定节令日子年岁（创 1:14–16）', world.ch1Day4SunLit, true],
        [westMoon, '小光与众星管夜 · 普照地上（创 1:17–19）', world.ch1Day4StarsLit, false],
      ] as const) {
        const { wx, wy } = gridToWorld(pos.gx, pos.gy);
        const { sx, sy } = worldToScreen(wx, wy, cam);
        drawList.push({
          depth: pos.gx + pos.gy + 0.55,
          draw: () => this.drawDay4SkyLuminaryHalo(ctx, sx, sy, cam.zoom, world.timeSec, lbl, lit, isSun),
        });
      }
    }

    if (
      stage === 'ch2_eden_rivers' ||
      stage === 'ch2_covenant_cmd' ||
      stage === 'ch2_name_animals' ||
      stage === 'ch2_build_eve'
    ) {
      const lifeTreePos = edenPos(0.44, 0.42);
      const knowTreePos = edenPos(0.59, 0.42);
      drawList.push({
        depth: lifeTreePos.gx + lifeTreePos.gy + 0.5,
        draw: () =>
          this.drawEdenSacredTreeHalos3D(
            ctx,
            cam,
            lifeTreePos,
            knowTreePos,
            world.timeSec,
            stage === 'ch2_covenant_cmd'
          ),
      });

      if (world.havilahGemsRevealed) {
        const havPos = edenPos(0.31, 0.72);
        const { wx: hwx, wy: hwy } = gridToWorld(havPos.gx, havPos.gy);
        const { sx: hsx, sy: hsy } = worldToScreen(hwx, hwy, cam);
        drawList.push({
          depth: havPos.gx + havPos.gy + 0.56,
          draw: () => this.drawHavilahTreasureCluster(ctx, hsx, hsy, cam.zoom, world.timeSec),
        });
      }
    } else if (!world.isGuidedChapter() || world.currentChapter >= 3) {
      const plan = world.getPlan();
      const cp = plan.checkpoint;
      const postFlood = world.arePostFloodNationsVisible();

      for (const site of Object.values(MIDDLE_EAST_SITES)) {
        const hist = this.resolveSiteHistoricalState(site, world);
        if (!hist.visible) continue;
        if (
          !postFlood &&
          site.id !== 'eden' &&
          site.id !== 'ararat' &&
          world.activeSiteId !== site.id &&
          !plan.journeySites.includes(site.id)
        ) {
          continue;
        }

        const builtKind = world.builtSites[site.id];
        const hasSuccothCamp =
          site.id === 'succoth' && (builtKind || world.ch33GuidedBuildSiteId === 'succoth');
        const useJabbokDryBank = site.id === 'jabbok' && world.currentChapter === 33;
        const renderGrid = hasSuccothCamp
          ? SUCCOTH_CAMP
          : useJabbokDryBank
            ? { x: JABBOK_DRY_BANK.gx, y: JABBOK_DRY_BANK.gy }
            : { x: site.gx, y: site.gy };
        const { wx, wy } = gridToWorld(renderGrid.x + 0.5, renderGrid.y + 0.5);
        const { sx, sy } = worldToScreen(wx, wy, cam);
        if (sx < -240 || sx > W + 240 || sy < -240 || sy > H + 240) continue;

        const isJourneyMember = plan.journeySites.includes(site.id);
        const isActive = world.activeSiteId === site.id;
        const isCheckpointTarget =
          !world.checkpointResolved &&
          cp.siteId === site.id &&
          (world.checkpointPending ||
            world.activeBuildSiteId === site.id ||
            world.activeMarchTargetSiteId === site.id);

        const visualToDraw = hist.visual;

        const isGuidedConstructing =
          world.currentChapter === 33 && world.ch33GuidedBuildSiteId === site.id;

        if (
          !site.alwaysStanding &&
          !hist.isRuin &&
          !builtKind &&
          !isJourneyMember &&
          !isActive &&
          !isCheckpointTarget &&
          !isGuidedConstructing
        ) {
          continue;
        }

        const buildProg = visualToDraw === 'ark_construction'
          ? 25
          : isGuidedConstructing
            ? world.ch33GuidedBuildProgress
            : world.activeBuildSiteId === site.id
              ? world.activeBuildProgress
              : undefined;

        drawList.push({
          depth: renderGrid.x + renderGrid.y + 0.6,
          draw: () => {
            if (visualToDraw === 'ark_before_covenant') {
              ctx.save();
              const afloat = (world.currentChapter === 7 && world.currentVerse >= 17) ||
                (world.currentChapter === 8 && world.currentVerse < 4);
              const lift = afloat ? 8 * Math.sin(world.timeSec * 1.6) + 19 : 0;
              ctx.translate(sx, sy - lift * cam.zoom);
              const sizePx = Math.max(190, Math.min(356, 262 * cam.zoom));
              if (afloat) {
                // 保留木船本体，让贴图下缘的岩石消隐在水线下。
                ctx.beginPath();
                ctx.moveTo(-sizePx * 0.52, -sizePx * 0.94);
                ctx.lineTo(sizePx * 0.52, -sizePx * 0.94);
                ctx.lineTo(sizePx * 0.372, -sizePx * 0.431);
                ctx.lineTo(-sizePx * 0.156, -sizePx * 0.129);
                ctx.lineTo(-sizePx * 0.37, -sizePx * 0.207);
                ctx.closePath();
                ctx.clip();
              }
              drawHdSpriteCentered(ctx, 'noah_ark', { sizePx, anchorBottomRatio: 0.09 });
              ctx.restore();
              return;
            }
            this.proc.drawMacroSiteMonument(ctx, visualToDraw, sx, sy, cam.zoom, world.timeSec, {
              isTargetBeacon: isCheckpointTarget,
              isHighlighted: world.hoveredSiteId === site.id,
              buildProgress: buildProg,
              sodomBurning: site.id === 'sodom' && world.weather === 'sodom_fire',
              hasCovenantBuilt: Boolean(builtKind),
            });
          },
        });

        // 6a-2. 按圣经历史演进展开地标周边的【部落帐棚营寨 / 早期石泥村落 / 泥砖城门街巷群 / 所多玛连片焦土废墟】！
        // 彻底告别“一座所多玛大城只放一个小方框图标”的缩水表现！
        if (cam.zoom >= 0.24) {
          const sprawlAlpha = Math.min(1, (cam.zoom - 0.24) / 0.16);
          const sprawl = resolveSiteSettlementSprawl(
            site.id,
            world.currentChapter,
            world.currentVerse,
            Boolean(builtKind),
            site.id === 'sodom' && world.weather === 'sodom_fire'
          );
          for (const b of sprawl.buildings) {
            const bgx = renderGrid.x + 0.5 + b.dgx;
            const bgy = renderGrid.y + 0.5 + b.dgy;
            const { wx: bwx, wy: bwy } = gridToWorld(bgx, bgy);
            // 海岸/河道水位保护：任何附属民居、帐棚、集市严禁画进深水或河道里！
            const bBiome = this.splat.getBiomeAtWorld(bwx, bwy);
            if (bBiome.water > 0.14) continue;
            const { sx: bsx, sy: bsy } = worldToScreen(bwx, bwy, cam);
            if (bsx < -200 || bsx > W + 200 || bsy < -200 || bsy > H + 200) continue;
            drawList.push({
              depth: bgx + bgy + 0.58,
              draw: () => {
                const effMin = cam.zoom < 0.45 ? b.minPx * 0.65 : b.minPx;
                const bSz = Math.max(effMin, Math.min(b.maxPx, b.baseSizePx * cam.zoom));
                ctx.save();
                ctx.globalAlpha = sprawlAlpha;
                ctx.translate(bsx, bsy);
                // 地面柔和接触影
                ctx.save();
                ctx.translate(1.5 * cam.zoom, 2.5 * cam.zoom);
                ctx.scale(1, 0.45);
                const shR = bSz * 0.36;
                const shG = ctx.createRadialGradient(0, 0, bSz * 0.06, 0, 0, shR);
                shG.addColorStop(0, 'rgba(34, 22, 10, 0.19)');
                shG.addColorStop(0.6, 'rgba(34, 22, 10, 0.07)');
                shG.addColorStop(1, 'rgba(34, 22, 10, 0)');
                ctx.fillStyle = shG;
                ctx.beginPath();
                ctx.arc(0, 0, shR, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                drawHdSpriteCentered(ctx, b.spriteId, {
                  sizePx: bSz,
                  flipX: Boolean(b.flipX),
                  anchorBottomRatio: 0.055,
                });

                // 若所多玛正在降下硫磺与火（创 19:24–28），连片街巷民居同步升腾柔和窑烟余烬（绝不画生硬圆色块！）
                if (site.id === 'sodom' && world.weather === 'sodom_fire') {
                  for (let si = 0; si < 2; si++) {
                    const phase = ((world.timeSec * 0.45 + si * 0.5 + Math.abs(b.dgx * 0.37)) % 1);
                    const lift = phase * 38 * cam.zoom;
                    const drift = Math.sin(world.timeSec * 1.9 + b.dgx + si) * 6 * cam.zoom;
                    const smR = (10 + phase * 12) * cam.zoom;
                    const smY = -bSz * 0.36 - lift;
                    const smG = ctx.createRadialGradient(drift, smY, smR * 0.1, drift, smY, smR);
                    const alpha = Math.sin(phase * Math.PI) * 0.34;
                    smG.addColorStop(0, phase < 0.35 ? `rgba(251, 146, 60, ${alpha})` : `rgba(71, 85, 105, ${alpha})`);
                    smG.addColorStop(1, 'rgba(30, 41, 59, 0)');
                    ctx.fillStyle = smG;
                    ctx.beginPath();
                    ctx.arc(drift, smY, smR, 0, Math.PI * 2);
                    ctx.fill();
                  }
                }
                ctx.restore();
              },
            });
          }
        }
      }

      // 6a-3. 城市城门与街坊日常商贾/市民/埃及王城护卫点缀（近景可见，赋予所多玛、吾珥、哈兰、示剑、孟菲斯真实人间烟火）
      if (cam.zoom >= 0.58) {
        const folkAlpha = Math.min(1, (cam.zoom - 0.58) / 0.18);
        const folkList = getAmbientUrbanTownsfolk(world.currentChapter, world.currentVerse);
        folkList.forEach((f, idx) => {
          const hostSite = MIDDLE_EAST_SITES[f.siteId];
          if (!hostSite) return;
          const swayGx = Math.sin(world.timeSec * 0.65 + idx * 1.9) * 0.22;
          const swayGy = Math.cos(world.timeSec * 0.55 + idx * 1.3) * 0.18;
          const fgx = hostSite.gx + 0.5 + f.dgx + swayGx;
          const fgy = hostSite.gy + 0.5 + f.dgy + swayGy;
          const { wx: fwx, wy: fwy } = gridToWorld(fgx, fgy);
          if (this.splat.getBiomeAtWorld(fwx, fwy).water > 0.12) return;
          const { sx: fsx, sy: fsy } = worldToScreen(fwx, fwy, cam);
          if (fsx < -90 || fsx > W + 90 || fsy < -120 || fsy > H + 120) return;
          drawList.push({
            depth: fgx + fgy + 0.78,
            draw: () => {
              const pSz = Math.max(44, Math.min(72, 52 * cam.zoom));
              ctx.save();
              ctx.globalAlpha = folkAlpha;
              ctx.translate(fsx, fsy);
              drawHdSpriteCentered(ctx, f.spriteId, {
                sizePx: pSz,
                flipX: Boolean(f.flipX) !== (Math.cos(world.timeSec * 0.65 + idx * 1.9) < 0),
                offsetY: -Math.abs(Math.sin(world.timeSec * 3.6 + idx)) * 1.1 * cam.zoom,
                anchorBottomRatio: 0.055,
              });
              ctx.restore();
            },
          });
        });
      }
    }

    // 6b. 选做圣卷问答统一由底栏专属「✦ 圣卷问答」按钮触发，不再在古近东地面摆放发光蓝色传送门式石碑，保持考古历史地貌纯粹整洁！
    const allowPhysicalStele = false;
    if (activeStele && allowPhysicalStele) {
      const { wx, wy } = gridToWorld(activeStele.gx, activeStele.gy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx >= -140 && sx <= W + 140 && sy >= -160 && sy <= H + 160) {
        drawList.push({
          depth: activeStele.gx + activeStele.gy + 0.72,
          draw: () => this.drawInteractiveSteleWithBadge(ctx, world, cam, activeStele, sx, sy, isSteleSolved),
        });
      }
    }

    const deferredEntityTags: Array<{
      label: string;
      sx: number;
      sy: number;
      zoom: number;
      highlight: boolean;
      priority: number;
    }> = [];

    const escort = world.getSuccothEscortMap();
    // 6c. 渲染摩西、羊群、亚当夏娃、百兽与先祖车队
    for (const u of world.units) {
      if (stage === 'scripture_journey' && u.boarded) continue;
      const { wx, wy } = gridToWorld(u.x, u.y);
      const rawScreen = worldToScreen(wx, wy, cam);
      const elevY = world.getUnitElevationPx(u.x, u.y) * cam.zoom;
      const sx = rawScreen.sx;
      const sy = rawScreen.sy - elevY;
      const flockMargin = u.succothFlock ? SUCCOTH_FLOCK_CULL_MARGIN * cam.zoom : 0;
      const marginX = Math.max(120, flockMargin);
      const marginY = Math.max(190, flockMargin);
      if (sx < -marginX || sx > W + marginX || sy < -marginY || sy > H + marginY) continue;
      const responding = escort?.responding.has(u);
      const lagging = escort?.lagging.has(u);
      const escortLabel = responding ? '接应牧人'
        : u.succothRole ? SUCCOTH_ROLES[u.succothRole]
        : u.kind === 'patriarch' ? '雅各'
        : u.succothFormation === 'baggage' ? '驮运行李'
        : escort?.choices && u.succothFormation === 'family' ? '家眷'
        : null;
      const isCh33CloseUp = world.currentChapter === 33 && !escort && cam.zoom >= 1.35;
      const isCh33RankRep =
        u.squadGroupKey === 'rank1' || u.squadGroupKey === 'rank2' || u.squadGroupKey === 'rank3';
      const allowCh33CloseTag =
        !isCh33CloseUp ||
        u.kind === 'patriarch' ||
        u.kind === 'raider' ||
        (isCh33RankRep && !u.isMateCompanion && u.kind === 'villager');

      if (
        !u.isHiddenInEmbrace &&
        (!escort || escortLabel) &&
        !u.isMateCompanion &&
        allowCh33CloseTag &&
        ((world.isGuidedChapter() &&
          u.kind !== 'holy_fire' &&
          (u.kind !== 'sheep' || world.currentChapter === 33)) ||
          u.isAdam ||
          u.isFemale)
      ) {
        const isAnimalUnit = u.kind === 'ark_pair' || u.kind === 'sheep';
        const closeHumanTagMul = cam.zoom > 1.2 ? 60 + Math.min(22, (cam.zoom - 1.2) * 34) : 60;
        const tagOffset = escort && u.succothFlock
          ? Math.max(29, (u.animalSpecies === 'cattle' ? 48 : 41) * cam.zoom)
          : isAnimalUnit
          ? u.animalSpecies === 'camel'
            ? Math.max(58, 72 * cam.zoom)
            : u.animalSpecies === 'cattle'
              ? Math.max(48, 60 * cam.zoom)
              : Math.max(42, 52 * cam.zoom)
          : u.isEmbracing
            ? Math.max(88, Math.min(198, 108 * cam.zoom))
            : Math.max(49, Math.min(176, closeHumanTagMul * cam.zoom));
        const isHeroUnit =
          u.kind === 'patriarch' || u.kind === 'moses' || u.kind === 'raider' || u.isAdam || u.isFemale;
        let resolvedLabel = escort ? (escortLabel ?? u.name) : u.name;
        if (isCh33CloseUp) {
          // 近景仅保留队列代表简洁名牌，避免文字堆叠遮挡人物五官与姿态
          if (u.kind === 'patriarch') {
            resolvedLabel = u.isEmbracing ? '雅各与以扫' : '雅各';
          } else if (u.kind === 'raider') {
            resolvedLabel = '以扫';
          } else if (u.name.includes('使女和她们的孩子')) {
            resolvedLabel = '使女与孩子';
          } else if (u.name.includes('利亚和她的孩子')) {
            resolvedLabel = '利亚与孩子';
          } else if (u.name.includes('拉结和约瑟')) {
            resolvedLabel = '拉结与约瑟';
          }
        }
        deferredEntityTags.push({
          label: resolvedLabel,
          sx,
          sy: sy - (u.succothRole === 'child' ? tagOffset * 0.66 : tagOffset),
          zoom: cam.zoom,
          highlight:
            Boolean(lagging || responding) ||
            (stage === 'ch2_name_animals' && u.kind === 'ark_pair') ||
            (world.currentChapter === 33 && u.kind === 'sheep' && u.name.startsWith('待献')),
          priority: lagging || responding ? 96 : isHeroUnit ? 88 : 64,
        });
      }
      if (escort && this.succothFlocks.append(ctx, u, sx, sy, cam, world.timeSec, drawList)) {
        continue;
      }
      drawList.push({
        depth: u.x + u.y + 0.85,
        draw: () => {
          this.proc.drawUnit(
            ctx,
            u,
            sx,
            sy,
            cam.zoom,
            world.selectedUnitIds.has(u.id),
            world.timeSec,
            world.scholarRankId,
            world.currentChapter > 3 || (world.currentChapter === 3 && world.currentVerse >= 21),
            false,
            resolveEraAttireRegime(world.currentChapter, world.currentVerse)
          );
          if (world.adamLonelyRealized && u.kind === 'patriarch') {
            this.drawAdamLonelyBubble(
              ctx,
              sx,
              sy - Math.max(76, 88 * cam.zoom),
              cam.zoom,
              world.timeSec
            );
          }
        },
      });
    }

    if (world.currentChapter === 33 && world.ch33SandFootprints.length > 0) {
      this.drawCh33SandFootprints(ctx, world, cam);
    }

    drawList.sort((a, b) => a.depth - b.depth);
    for (const item of drawList) {
      item.draw();
    }

    return { deferredEntityTags, escort };
  },
};
