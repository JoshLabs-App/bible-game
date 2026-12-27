import { getTerrainPlateImage, PX_PER_KM, TERRAIN_PLATES } from '../../assets/terrainPlates';
import { SteleQuestItem } from '../../data/steleQuests';
import { MIDDLE_EAST_SITES } from '../../data/worldGeographyAndEras';
import { MacroWorld } from '../../game/macroWorld';
import { SUCCOTH_CAMP } from '../../game/succothEscort';
import { CameraState, gridToWorld, screenToGrid, worldToScreen } from '../isometric';
import { GEOGRAPHY_WATER_LABELS, JABBOK_DRY_BANK } from './constantsAndState';
import type { MacroRenderer } from '../macroRenderer';

export const macroLabelsEffectsAndMinimapMethods = {
  drawGeographicLabels(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    if (cam.zoom < 0.36) return;
    const isCreationEarly = world.currentChapter <= 2;

    ctx.save();
    ctx.textAlign = 'center';

    for (const lbl of GEOGRAPHY_WATER_LABELS) {
      if (isCreationEarly && (lbl.kind === 'desert' || lbl.text.includes('死 海'))) {
        continue;
      }
      const { wx, wy } = gridToWorld(lbl.gx, lbl.gy);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < -120 || sx > cam.viewportW + 120 || sy < -60 || sy > cam.viewportH + 60) continue;

      const fSize =
        lbl.kind === 'river'
          ? Math.max(10, Math.min(13, Math.round(11 * cam.zoom)))
          : Math.max(11, Math.min(15, Math.round(13 * cam.zoom)));
      ctx.font =
        lbl.kind === 'river'
          ? `600 ${fSize}px "PingFang SC", sans-serif`
          : `600 ${fSize}px "Songti SC", "Noto Serif SC", serif`;
      const tw = ctx.measureText(lbl.text).width;
      const th = lbl.sub && cam.zoom >= 0.65 ? fSize + 18 : fSize + 6;
      // 若海洋/河流文字与任何人物名牌或城邑铭牌重叠，自动让位隐藏！
      if (!this.tryReserveLabelRect(sx - tw * 0.5, sy - fSize, tw, th, 8, false)) {
        continue;
      }

      if (lbl.kind === 'sea') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
        ctx.shadowBlur = 4;
        ctx.fillText(lbl.text, sx, sy);
        if (lbl.sub && cam.zoom >= 0.65) {
          ctx.font = `italic ${Math.max(9, Math.min(12, Math.round(10 * cam.zoom)))}px Georgia, serif`;
          ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
          ctx.fillText(lbl.sub, sx, sy + 13);
        }
        ctx.shadowBlur = 0;
      } else if (lbl.kind === 'river') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.88)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
        ctx.shadowBlur = 4;
        ctx.fillText(lbl.text, sx, sy);
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
        ctx.shadowBlur = 4;
        ctx.fillText(lbl.text, sx, sy);
        if (lbl.sub && cam.zoom >= 0.6) {
          ctx.font = `${Math.max(9, Math.min(12, Math.round(10 * cam.zoom)))}px "PingFang SC", sans-serif`;
          ctx.fillStyle = 'rgba(253, 230, 138, 0.58)';
          ctx.fillText(lbl.sub, sx, sy + 14);
        }
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  },

  drawGoogleMapsScaleBar(this: MacroRenderer, ctx: CanvasRenderingContext2D, cam: CameraState): void {
    const pxPerKmOnScreen = PX_PER_KM * cam.zoom;
    if (pxPerKmOnScreen <= 0.0001) return;

    const targetBarPx = 96;
    const rawKm = targetBarPx / pxPerKmOnScreen;
    const niceSteps = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
    let niceKm = niceSteps[0];
    for (const s of niceSteps) {
      if (s <= rawKm * 1.35) niceKm = s;
    }
    const barPx = Math.max(38, Math.min(148, Math.round(niceKm * pxPerKmOnScreen)));
    const label = niceKm < 1 ? `${Math.round(niceKm * 1000)} 米` : `${niceKm} 公里`;

    const isMobile = cam.viewportW <= 820;
    if (this.isCh33Frame && isMobile) return;
    const rightX = cam.viewportW - (isMobile ? 64 : 84);
    const botY = cam.viewportH - (this.isCh33Frame ? 168 : isMobile ? 96 : 182);
    const leftX = rightX - barPx;

    ctx.save();
    ctx.fillStyle = this.isCh33Frame ? 'rgba(21, 31, 41, 0.82)' : 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = this.isCh33Frame ? 'rgba(228, 188, 119, 0.44)' : 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(leftX - 10, botY - 22, barPx + 20, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = this.isCh33Frame ? '#e4bc77' : '#f8fafc';
    ctx.lineWidth = this.isCh33Frame ? 1.6 : 2;
    ctx.beginPath();
    ctx.moveTo(leftX, botY - 4);
    ctx.lineTo(leftX, botY);
    ctx.lineTo(rightX, botY);
    ctx.lineTo(rightX, botY - 4);
    ctx.stroke();

    ctx.font = this.isCh33Frame
      ? '600 10.5px "Songti SC", "STSong", "Noto Serif CJK SC", SimSun, serif'
      : '700 10.5px "PingFang SC", sans-serif';
    ctx.fillStyle = this.isCh33Frame ? '#f7edda' : '#fde68a';
    ctx.textAlign = 'center';
    ctx.fillText(label, (leftX + rightX) * 0.5, botY - 8);
    ctx.restore();
  },

  drawSiteNameplates(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    cam: CameraState
  ): void {
    const plan = world.getPlan();
    const cp = plan.checkpoint;
    const postFlood = world.arePostFloodNationsVisible();
    const isGuided = world.isGuidedChapter();
    const ch33CoreIds = new Set(['jabbok', 'succoth', 'shechem', 'seir']);

    const candidates = Object.values(MIDDLE_EAST_SITES)
      .map((site) => {
        const hist = this.resolveSiteHistoricalState(site, world);
        const isBuilt = Boolean(world.builtSites[site.id]);
        const isJourney = !isGuided || world.creationStage === 'scripture_journey'
          ? plan.journeySites.includes(site.id)
          : world.currentChapter === 33 && ch33CoreIds.has(site.id);
        const isActive = world.activeSiteId === site.id;
        const isHovered = world.hoveredSiteId === site.id;
        const isTarget = !isGuided && !world.checkpointResolved && cp.siteId === site.id && world.checkpointPending;
        const priority = isTarget
          ? 95
          : isHovered
            ? 90
            : isActive
              ? 82
              : isJourney
                ? 72
                : hist.isRuin
                  ? 52
                  : site.baseVisual !== 'oasis_marker'
                    ? 36
                    : 20;
        return { site, hist, isBuilt, isJourney, isActive, isHovered, isTarget, priority };
      })
      .sort((a, b) => b.priority - a.priority);

    ctx.save();
    ctx.textAlign = 'center';

    for (const item of candidates) {
      const { site, hist, isBuilt, isJourney, isActive, isHovered, isTarget } = item;
      if (!hist.visible) continue;
      if (!postFlood && site.id !== 'eden' && site.id !== 'ararat' && !isJourney && !isActive) {
        continue;
      }

      if (!site.alwaysStanding && !hist.isRuin && !isBuilt && !isJourney && !isActive && !isTarget) continue;
      if (cam.zoom < 0.56 && !isJourney && !isActive && !isBuilt && !hist.isRuin && site.baseVisual === 'oasis_marker') {
        continue;
      }

      const labelGrid =
        site.id === 'succoth' && isBuilt
          ? SUCCOTH_CAMP
          : site.id === 'jabbok' && world.currentChapter === 33
            ? { x: JABBOK_DRY_BANK.gx, y: JABBOK_DRY_BANK.gy }
            : { x: site.gx, y: site.gy };
      const { wx, wy } = gridToWorld(labelGrid.x + 0.5, labelGrid.y + 0.5);
      const { sx, sy } = worldToScreen(wx, wy, cam);
      if (sx < -80 || sx > cam.viewportW + 80 || sy < 72 || sy > cam.viewportH - 72) continue;

      const effVis = hist.visual;
      const topOffset =
        effVis === 'babel_tower' || effVis === 'babel_ruins'
          ? Math.max(146, Math.min(248, 198 * cam.zoom))
          : effVis === 'ziggurat' ||
              effVis === 'ararat_ark' ||
              effVis === 'ark_before_covenant' ||
              effVis === 'ark_relic' ||
              effVis === 'walled_city' ||
              effVis === 'sodom_city' ||
              effVis === 'sodom_ruins' ||
              effVis === 'pyramid' ||
              effVis === 'granary' ||
              effVis === 'sacred_oak'
            ? Math.max(122, Math.min(208, 162 * cam.zoom))
            : effVis === 'camp_tent'
              ? Math.max(88, Math.min(156, 118 * cam.zoom))
              : Math.max(68, Math.min(122, 92 * cam.zoom));
      const labelY = sy - topOffset;
      const fontSize = Math.max(11, Math.min(13.5, Math.round(12 * cam.zoom)));
      ctx.font = `600 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;

      // 非本章核心背景地标采用精炼主名（悬停或放大充裕时显示全名），画面清爽利落！
      const conciseBase =
        isTarget || isActive || isHovered || isJourney || hist.isRuin || cam.zoom >= 1.38
          ? hist.label
          : hist.label.split(' · ')[0].replace(/（.*）/, '');

      const displayText = hist.isRuin
        ? `⚱ ${conciseBase}`
        : isBuilt && isJourney
          ? `✦ ${conciseBase}`
          : conciseBase;
      const padX = 8;
      const textW = ctx.measureText(displayText).width;
      const boxW = textW + padX * 2;
      const boxH = fontSize + 7;
      const bx = sx - boxW * 0.5;
      const by = labelY - boxH * 0.75;

      // 屏幕防碰撞：若与当前人物名牌、任务提示或更高优先级地标重叠，自动让位隐藏！
      if (!this.tryReserveLabelRect(bx, by, boxW, boxH, 7, isTarget || isHovered)) {
        continue;
      }

      if (world.currentChapter === 33) {
        ctx.save();
        ctx.font = `600 ${Math.max(12, Math.min(15, Math.round(13.5 * cam.zoom)))}px "Songti SC", "Noto Serif CJK SC", SimSun, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(21, 31, 41, 0.86)';
        ctx.lineJoin = 'round';
        ctx.strokeText(displayText, sx, by + boxH * 0.5);
        ctx.fillStyle = isActive || isJourney ? '#f7edda' : 'rgba(247, 237, 218, 0.78)';
        ctx.fillText(displayText, sx, by + boxH * 0.5);
        ctx.restore();
        continue;
      }

      ctx.fillStyle = isTarget
        ? 'rgba(146, 64, 14, 0.94)'
        : isActive || isJourney
          ? 'rgba(30, 41, 59, 0.92)'
          : 'rgba(15, 23, 34, 0.78)';
      ctx.strokeStyle = isTarget
        ? '#fde047'
        : isActive || isJourney
          ? '#f59e0b'
          : hist.isRuin
            ? 'rgba(248, 113, 113, 0.55)'
            : 'rgba(203, 213, 225, 0.32)';
      ctx.lineWidth = isTarget || isActive || isJourney ? 1.5 : 1;

      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTarget
        ? '#fef9c3'
        : isActive || isJourney
          ? '#fde68a'
          : hist.isRuin
            ? '#fecaca'
            : '#e2e8f0';
      ctx.fillText(displayText, sx, by + boxH - 5);

      if (isTarget) {
        const pulseY = Math.sin(world.timeSec * 5) * 2.5;
        ctx.font = `700 11px "PingFang SC", sans-serif`;
        ctx.fillStyle = '#fde047';
        ctx.fillText('▼ 点击此处见证圣经事件', sx, by - 6 + pulseY);
      }
    }

    ctx.restore();
  },

  drawEffects(this: MacroRenderer, ctx: CanvasRenderingContext2D, world: MacroWorld, cam: CameraState): void {
    for (const fx of world.effects) {
      const { wx, wy } = gridToWorld(fx.x, fx.y);
      const raw = worldToScreen(wx, wy, cam);
      const elevY = world.getUnitElevationPx(fx.x, fx.y) * cam.zoom;
      const sx = raw.sx;
      const sy = raw.sy - elevY;
      const alpha = Math.max(0, fx.life / fx.maxLife);

      ctx.save();
      ctx.globalAlpha = alpha;
      if (fx.kind === 'click_ring') {
        const r = (1 - alpha) * 24 * cam.zoom + 6 * cam.zoom;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sx, sy, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'golden_ripple') {
        const prog = 1 - alpha;
        const r = (10 + prog * 34) * cam.zoom;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(1.2, 2.2 * alpha);
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2 * cam.zoom, r, r * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(228, 188, 119, 0.18)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2 * cam.zoom, r * 0.65, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'water_ripple') {
        const prog = 1 - alpha;
        const r = (12 + prog * 36) * cam.zoom;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2 * cam.zoom, r, r * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'dust_puff') {
        const prog = 1 - alpha;
        const r = (fx.size * (0.65 + prog * 1.15)) * cam.zoom;
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = alpha * 0.46;
        ctx.beginPath();
        ctx.arc(sx, sy - fx.z * cam.zoom, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'altar_ember') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(sx, sy - fx.z * cam.zoom, Math.max(1.4, fx.size * alpha * cam.zoom), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'particle') {
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(sx, sy - fx.z * cam.zoom, fx.size * cam.zoom, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'text' && fx.text) {
        const isCh33Text = world.currentChapter === 33;
        const fontPx = 13;
        ctx.font = isCh33Text
          ? `600 ${fontPx}px "Songti SC", "STSong", "Noto Serif CJK SC", SimSun, serif`
          : `700 ${fontPx}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        const tw = ctx.measureText(fx.text).width;
        const bw = tw + 20;
        const bh = 26;
        const minX = isCh33Text || cam.viewportW <= 820 ? 16 : 380;
        const minY = isCh33Text ? 76 : 216;
        const maxY = Math.max(minY, cam.viewportH - (cam.viewportW <= 820 ? 168 : 140) - bh);
        const bx = Math.max(minX, Math.min(cam.viewportW - bw - 16, sx - bw * 0.5));
        const baseBy = Math.max(minY, Math.min(maxY, sy - fx.z * 0.55 - 48));
        let by = baseBy;
        if (isCh33Text) {
          const candidatesY = [
            baseBy,
            Math.max(minY, baseBy - 34),
            Math.max(minY, baseBy - 68),
            Math.min(maxY, baseBy + 34),
            Math.min(maxY, baseBy + 68),
          ];
          for (const cy of candidatesY) {
            if (this.tryReserveLabelRect(bx, cy, bw, bh, 6, false)) {
              by = cy;
              break;
            }
          }
        }
        ctx.fillStyle = isCh33Text ? 'rgba(21, 31, 41, 0.88)' : 'rgba(28, 25, 23, 0.88)';
        ctx.strokeStyle = isCh33Text ? 'rgba(228, 188, 119, 0.72)' : 'rgba(253, 224, 71, 0.78)';
        ctx.lineWidth = isCh33Text ? 1.1 : 1.3;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 999);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isCh33Text ? '#f8e3b9' : '#fef08a';
        ctx.fillText(fx.text, bx + bw * 0.5, by + bh * 0.5 + 0.5);
      }
      ctx.restore();
    }
  },

  drawFloodSurface(this: MacroRenderer, ctx: CanvasRenderingContext2D, world: MacroWorld, cam: CameraState): void {
    const chapter = world.currentChapter;
    const verse = world.currentVerse;
    if (!((chapter === 7 && verse >= 17) || (chapter === 8 && verse < 13))) return;

    const { viewportW: width, viewportH: height } = cam;
    const peakFlood = chapter === 7 || verse < 5;
    const ararat = MIDDLE_EAST_SITES.ararat;
    const position = gridToWorld(ararat.gx + 0.5, ararat.gy + 0.5);
    const shore = worldToScreen(position.wx, position.wy, cam);
    const shoreRadius = 116 * cam.zoom;
    const water = ctx.createLinearGradient(0, 0, width * 0.24, height);
    water.addColorStop(0, '#536f7c');
    water.addColorStop(0.52, '#345464');
    water.addColorStop(1, '#234352');

    ctx.save();
    if (!peakFlood) {
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.ellipse(shore.sx, shore.sy - 48 * cam.zoom, shoreRadius, shoreRadius * 0.44, -0.36, 0, Math.PI * 2);
      ctx.clip('evenodd');
    }
    ctx.fillStyle = water;
    ctx.globalAlpha = peakFlood ? 0.97 : (verse >= 5 ? 0.69 : 0.89);
    ctx.fillRect(0, 0, width, height);
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 190; i++) {
      const drift = world.timeSec * (9 + i % 5);
      const x = ((i * 137 + drift + cam.x * 0.15) % (width + 150) + width + 150) % (width + 150) - 75;
      const y = ((i * 83 + cam.y * 0.12) % height + height) % height;
      const span = 17 + (i * 31) % 76;
      const opacity = 0.10 + 0.12 * (0.5 + 0.5 * Math.sin(i + world.timeSec));
      const glint = ctx.createLinearGradient(x, y, x + span, y - 5);
      glint.addColorStop(0, 'rgba(184, 210, 218, 0)');
      glint.addColorStop(0.48, `rgba(184, 210, 218, ${opacity})`);
      glint.addColorStop(1, 'rgba(184, 210, 218, 0)');
      ctx.strokeStyle = glint;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + span * 0.55, y - 9, x + span, y - 5);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawWeatherAtmosphere(
    this: MacroRenderer,
    ctx: CanvasRenderingContext2D,
    world: MacroWorld,
    W: number,
    H: number
  ): void {
    if (world.weather === 'starry_covenant') {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 18, 42, 0.26)';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 48; i++) {
        const sx = (((i * 197 + 43) % 997) / 997) * W;
        const sy = (((i * 313 + 71) % 613) / 613) * (H * 0.55);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(world.timeSec * 2.2 + i));
        ctx.fillStyle = `rgba(254, 249, 195, ${tw * 0.8})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 5 === 0 ? 2.1 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (world.weather === 'flood' || (world.currentChapter === 8 && world.currentVerse < 13)) {
      const receding = world.currentChapter === 8;
      // 退水一章的经文给出阶段，颜色深浅只表示相对水势。
      const water = receding ? (world.currentVerse <= 5 ? 0.48 : 0.24) : world.floodLevel;
      ctx.save();
      ctx.fillStyle = `rgba(15, 42, 70, ${0.12 + water * 0.28})`;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.2;
      const rainStreaks = receding || (world.currentChapter === 7 && world.currentVerse > 17) ? 0 : 55;
      for (let i = 0; i < rainStreaks; i++) {
        const rx = ((i * 173 + world.timeSec * 240) % (W + 120)) - 60;
        const ry = ((i * 293 + world.timeSec * 520) % (H + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 9, ry + 22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (world.weather === 'famine') {
      ctx.save();
      ctx.fillStyle = 'rgba(180, 83, 9, 0.10)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  },

  renderMinimap(
    this: MacroRenderer,
    mctx: CanvasRenderingContext2D,
    mw: number,
    mh: number,
    world: MacroWorld,
    cam: CameraState,
    activeStele?: SteleQuestItem,
    isSteleSolved = false
  ): void {
    mctx.clearRect(0, 0, mw, mh);
    const plateId = this.getActivePlateId(world);
    const spec = TERRAIN_PLATES[plateId];
    const img = getTerrainPlateImage(plateId);

    mctx.fillStyle = spec.ambientColor;
    mctx.fillRect(0, 0, mw, mh);

    const padX = 6;
    const padY = 5;
    const availW = mw - padX * 2;
    const availH = mh - padY * 2;

    if (img) {
      mctx.drawImage(img, padX, padY, availW, availH);
    }

    const plateCenter = gridToWorld(spec.anchorGx, spec.anchorGy);
    const toMini = (gx: number, gy: number) => {
      const { wx, wy } = gridToWorld(gx, gy);
      const u = Math.max(0, Math.min(1, (wx - plateCenter.wx) / spec.widthW + 0.5));
      const v = Math.max(0, Math.min(1, (wy - plateCenter.wy) / spec.heightW + 0.5));
      return {
        mx: padX + u * availW,
        my: padY + v * availH,
      };
    };

    if (!world.isGuidedChapter()) {
      const plan = world.getPlan();
      if (plan.journeySites.length >= 2) {
        mctx.strokeStyle = '#fde047';
        mctx.lineWidth = 1.4;
        mctx.beginPath();
        plan.journeySites.forEach((sid, idx) => {
          const s = MIDDLE_EAST_SITES[sid];
          if (!s) return;
          const p = toMini(s.gx, s.gy);
          if (idx === 0) mctx.moveTo(p.mx, p.my);
          else mctx.lineTo(p.mx, p.my);
        });
        mctx.stroke();
      }
    }

    if (activeStele) {
      const sp = toMini(activeStele.gx, activeStele.gy);
      mctx.fillStyle = isSteleSolved ? '#34d399' : '#38bdf8';
      mctx.strokeStyle = '#fef9c3';
      mctx.lineWidth = 1;
      mctx.beginPath();
      mctx.arc(sp.mx, sp.my, 3.6, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
    }

    for (const u of world.units) {
      if (u.kind === 'moses' || u.kind === 'holy_fire' || u.kind === 'patriarch') {
        const p = toMini(u.x, u.y);
        mctx.fillStyle = u.kind === 'holy_fire' ? '#f97316' : '#fde047';
        mctx.beginPath();
        mctx.arc(p.mx, p.my, 3.2, 0, Math.PI * 2);
        mctx.fill();
      }
    }

    const corners = [
      screenToGrid(0, 0, cam),
      screenToGrid(cam.viewportW, 0, cam),
      screenToGrid(cam.viewportW, cam.viewportH, cam),
      screenToGrid(0, cam.viewportH, cam),
    ].map((c) => toMini(c.gx, c.gy));

    mctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    mctx.lineWidth = 1.2;
    mctx.beginPath();
    corners.forEach((p, i) => (i === 0 ? mctx.moveTo(p.mx, p.my) : mctx.lineTo(p.mx, p.my)));
    mctx.closePath();
    mctx.stroke();
  },
};
