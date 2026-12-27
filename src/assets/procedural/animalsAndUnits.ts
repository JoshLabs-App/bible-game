import { EraAttireRegime } from '../../data/historicalConstraints';
import { Unit } from '../../types';
import { AnimatedSheetId, drawAnimatedSpriteCentered, drawHdSpriteCentered, drawLivestockHeadingCentered, drawSuccothRiderCentered, HdSpriteId, resolveIsometricFacingBand } from '../hdSprites';
import type { ProceduralRenderer } from '../proceduralRenderer';

export const proceduralAnimalsAndUnitsMethods = {
  /** 绘制人物与动物单位（支持圣言积分头衔、创 3:21 堕落后兽皮衣、列祖织纹袍与埃及细麻衣严格时代约束） */
  drawUnit(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    u: Unit,
    sx: number,
    sy: number,
    zoom: number,
    selected: boolean,
    timeSec: number,
    scholarRankId: 'shepherd' | 'scribe' | 'watchman' | 'scholar' = 'shepherd',
    postFallSkins = false,
    showRtsHud = true,
    attireRegime: EraAttireRegime = postFallSkins ? 'patriarchal_canaan' : 'eden_innocence'
  ): void {
    if (u.boarded || u.isHiddenInEmbrace) return;
    ctx.save();
    ctx.translate(sx, sy);
    if (u.succothRole === 'child' && !u.isJosephChild) ctx.scale(0.64, 0.64);

    const isMoving =
      (u.startMoveDelay ?? 0) <= 0 && (u.path.length > 0 || u.task.type === 'move');
    const isAnimalEarly = u.kind === 'sheep' || u.kind === 'ark_pair';
    const walkBob = u.succothTravel !== undefined ? 0 : isAnimalEarly
      ? isMoving
        ? Math.sin(timeSec * 6.5 + u.animTime) * 0.75 * zoom
        : 0
      : isMoving
        ? Math.abs(Math.sin(timeSec * 9.5 + u.animTime)) * 2.4 * zoom
        : Math.sin(timeSec * 2.4 + u.animTime) * 0.6 * zoom;

    // 燃烧的引路圣火（西奈荆棘之火化作的创造启示烈火，悬浮引路）
    if (u.kind === 'holy_fire') {
      this.drawHolyFireUnit(ctx, zoom, timeSec);
      ctx.restore();
      return;
    }

    const isHero = u.kind === 'patriarch' || u.kind === 'moses' || Boolean(u.isFemale);

    // 仅在获得高阶【五经守护者/圣约博学者】头衔时渲染极柔和无硬边琥珀微光，绝不在人物脚下画生硬圆底盘！
    if (isHero && (scholarRankId === 'watchman' || scholarRankId === 'scholar')) {
      ctx.save();
      ctx.translate(0, 2 * zoom);
      ctx.scale(1, 0.46);
      const auraR = 22 * zoom;
      const auraGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, auraR);
      auraGrad.addColorStop(0, 'rgba(253, 224, 71, 0.18)');
      auraGrad.addColorStop(0.6, 'rgba(245, 158, 11, 0.07)');
      auraGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 仅在独立 RTS 框选遭遇战模式（showRtsHud=true）且单位被框选时显示细虚线脚环；叙事沙盘下双脚直接踩在沙土草地上，零圆底！
    if (selected && showRtsHud) {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
      ctx.lineWidth = 1.5 * zoom;
      ctx.setLineDash([3.5 * zoom, 2.5 * zoom]);
      ctx.beginPath();
      ctx.ellipse(0, 2 * zoom, 14 * zoom, 6.5 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 真实等轴测柔和双脚接触影（AO Contact Shadow）：必须先 scale(1, 0.44) 再画圆向渐变，确保椭圆四周边沿 100% 平滑衰减到 0 透明，绝不产生生硬黑圆饼！
    const isAnimal = u.kind === 'sheep' || u.kind === 'ark_pair';
    ctx.save();
    if (u.succothJuvenile && !u.isJosephChild) {
      const size = isAnimal ? 0.58 : 0.73;
      ctx.scale(size, size);
    }
    const shadowR = isAnimal
      ? u.animalSpecies === 'camel'
        ? Math.max(15, 20.5 * zoom)
        : u.animalSpecies === 'cattle'
          ? Math.max(13.5, 18.0 * zoom)
          : Math.max(11, 14.5 * zoom)
      : Math.max(8.5, 11.2 * zoom);
    ctx.save();
    ctx.translate(1.5 * zoom, 2.2 * zoom);
    ctx.scale(1, 0.44);
    const shGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowR);
    shGrad.addColorStop(0, 'rgba(34, 22, 10, 0.22)');
    shGrad.addColorStop(0.55, 'rgba(34, 22, 10, 0.09)');
    shGrad.addColorStop(1, 'rgba(34, 22, 10, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shadowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isAnimal) {
      this.drawAnimal(ctx, u, zoom, walkBob, timeSec);
    } else {
      this.drawHuman(ctx, u, zoom, walkBob, timeSec, scholarRankId, postFallSkins, attireRegime);
    }
    ctx.restore();

    // 血条仅在单位受伤或 RTS 框选遭遇战时显示（宏观沙盘里族长头顶不挂突兀绿血条）
    if (u.hp < u.maxHp || (selected && showRtsHud)) {
      const bw = Math.max(24, 26 * zoom);
      const by = -Math.max(52, 62 * zoom);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(-bw * 0.5, by, bw, 4);
      ctx.fillStyle = u.faction === 'enemy' ? '#ef4444' : '#22c55e';
      ctx.fillRect(-bw * 0.5 + 0.5, by + 0.5, (bw - 1) * Math.max(0, u.hp / u.maxHp), 3);
    }

    // 背篓携带物资小标记
    if (u.carryAmount > 0 && u.carryType) {
      const badgeColor =
        u.carryType === 'wood'
          ? '#a16207'
          : u.carryType === 'stone'
          ? '#cbd5e1'
          : '#facc15';
      ctx.fillStyle = badgeColor;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(7 * zoom, -13 * zoom, 3.4 * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 被困罗得求救感叹号
    if (u.kind === 'captive_lot' && u.faction !== 'player') {
      const floatY = -36 * zoom + Math.sin(timeSec * 4) * 3 * zoom;
      ctx.fillStyle = '#fbbf24';
      ctx.font = `bold ${Math.round(13 * zoom)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('罗得!', 0, floatY);
    }

    ctx.restore();
  },

  drawAnimal(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    u: Unit,
    zoom: number,
    walkBob: number,
    timeSec: number
  ): void {
    const isMoving =
      (u.startMoveDelay ?? 0) <= 0 && (u.path.length > 0 || u.task.type === 'move');
    const heading = resolveIsometricFacingBand(u.facing);
    const { flipX } = heading;
    const travel = u.succothTravel;
    const breath = Math.sin(timeSec * 2.2 + u.animTime * 1.3);
    const scaleY = travel === undefined ? 1 + breath * 0.012 : 1;
    const scaleX = travel === undefined ? 1 - breath * 0.006 : 1;
    const walkTilt = isMoving && travel === undefined ? Math.sin(timeSec * 6.4 + u.animTime) * 0.018 : 0;
    const species = u.animalSpecies || 'sheep_pair';
    const pose = { flipX, offsetY: -walkBob, rotationRad: walkTilt, scaleX, scaleY };
    const showHeading = isMoving || u.isGrazing === false;

    const animState: 'idle' | 'walk' = isMoving ? 'walk' : 'idle';
    const animalTempo = isMoving ? Math.max(0.85, Math.min(1.25, u.speed / 3.2)) : 1.0;

    if (species === 'cattle') {
      const sz = Math.max(50, Math.min(92, 66 * zoom));
      const strideIdx = Math.floor((timeSec + u.animTime) * (isMoving ? 3.8 : 1.35)) % 2;
      const opts = { ...pose, sizePx: sz };
      const cattleFrame: HdSpriteId = isMoving
        ? strideIdx === 0
          ? 'cattle_walk1'
          : 'cattle_walk2'
        : u.isGrazing !== false
          ? strideIdx === 0
            ? 'cattle_graze1'
            : 'cattle_graze2'
          : 'cattle';
      if (
        (showHeading && drawLivestockHeadingCentered(ctx, species, heading, isMoving ? strideIdx : 0, opts)) ||
        drawHdSpriteCentered(ctx, cattleFrame, opts) ||
        drawHdSpriteCentered(ctx, 'cattle', {
          sizePx: sz,
          flipX,
          offsetY: -walkBob,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
    } else if (species === 'camel') {
      const sz = Math.max(58, Math.min(108, 76 * zoom));
      const strideIdx = Math.floor(travel === undefined
        ? (timeSec + u.animTime) * (isMoving ? 3.4 : 0.9)
        : isMoving ? travel / 0.41 : 0) % 2;
      const opts = { ...pose, sizePx: sz };
      if (u.succothMounted && drawSuccothRiderCentered(ctx, heading, isMoving ? strideIdx : 0, {
        ...pose,
        sizePx: sz * 1.18,
      })) {
        return;
      }
      if (
        drawAnimatedSpriteCentered(ctx, 'camel', {
          sizePx: sz,
          state: animState,
          facingRad: u.facing,
          animClockSec: travel !== undefined
            ? isMoving ? travel * 1.15 : u.animTime
            : (timeSec + u.animTime) * (isMoving ? animalTempo : 1.0),
          offsetY: 0,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
      const camelFrame: HdSpriteId = isMoving
        ? strideIdx === 0
          ? 'camel_walk1'
          : 'camel_walk2'
        : strideIdx === 0
          ? 'camel'
          : 'camel_walk1';
      if (
        drawLivestockHeadingCentered(ctx, species, heading, isMoving ? strideIdx : 0, opts) ||
        drawHdSpriteCentered(ctx, camelFrame, opts) ||
        drawHdSpriteCentered(ctx, 'camel', {
          sizePx: sz,
          flipX,
          offsetY: -walkBob,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
    } else if (species === 'donkey') {
      const sz = Math.max(44, Math.min(78, 56 * zoom));
      const strideIdx = Math.floor(travel === undefined
        ? (timeSec + u.animTime) * (isMoving ? 4.2 : 1.1)
        : isMoving ? travel / 0.32 : 0) % 2;
      const opts = { ...pose, sizePx: sz };
      if (
        drawAnimatedSpriteCentered(ctx, 'donkey', {
          sizePx: sz,
          state: animState,
          facingRad: u.facing,
          animClockSec: travel !== undefined
            ? isMoving ? travel * 1.25 : u.animTime
            : (timeSec + u.animTime) * (isMoving ? animalTempo : 1.0),
          offsetY: 0,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
      const donkeyFrame: HdSpriteId = isMoving
        ? strideIdx === 0
          ? 'donkey_walk'
          : 'donkey'
        : u.isGrazing !== false
          ? 'donkey_graze'
          : 'donkey';
      if (
        (showHeading && drawLivestockHeadingCentered(ctx, species, heading, isMoving ? strideIdx : 0, opts)) ||
        drawHdSpriteCentered(ctx, donkeyFrame, opts) ||
        drawHdSpriteCentered(ctx, 'donkey', {
          sizePx: sz,
          flipX,
          offsetY: -walkBob,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
    } else if (u.kind === 'sheep' || species === 'sheep_pair') {
      const sz = Math.max(46, Math.min(76, 52 * zoom));
      if (
        drawAnimatedSpriteCentered(ctx, 'sheep', {
          sizePx: sz,
          state: animState,
          facingRad: u.facing,
          animClockSec: (timeSec + u.animTime) * (isMoving ? animalTempo : 1.0),
          offsetY: 0,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
      if (
        drawHdSpriteCentered(ctx, 'sheep', {
          sizePx: sz,
          flipX,
          offsetY: -walkBob * 1.2,
          rotationRad: walkTilt,
          scaleX,
          scaleY,
          anchorBottomRatio: 0.05,
        })
      ) {
        return;
      }
    } else if (species === 'lion' || species === 'deer') {
      const sheetId: AnimatedSheetId = species === 'lion' ? 'lion' : 'deer';
      const sz = Math.max(52, Math.min(86, 62 * zoom));
      if (
        drawAnimatedSpriteCentered(ctx, sheetId, {
          sizePx: sz,
          state: animState,
          facingRad: u.facing,
          animClockSec: (timeSec + u.animTime) * (isMoving ? animalTempo : 1.0),
          offsetY: 0,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }

      const pairSprite: HdSpriteId = species === 'lion' ? 'lion_pair' : 'deer_pair';
      if (
        drawHdSpriteCentered(ctx, pairSprite, {
          sizePx: sz,
          flipX: !flipX,
          offsetY: -walkBob * 1.2,
          rotationRad: walkTilt,
          scaleX,
          scaleY,
          anchorBottomRatio: 0.05,
        })
      ) {
        return;
      }
    } else {
      const sz = Math.max(52, Math.min(86, 62 * zoom));
      if (
        drawHdSpriteCentered(ctx, 'dove_pair', {
          sizePx: sz,
          flipX,
          offsetY: -walkBob * 1.2,
          rotationRad: walkTilt,
          scaleX,
          scaleY,
          anchorBottomRatio: 0.05,
        })
      ) {
        return;
      }
    }

    const graze = u.path.length === 0 ? Math.sin(timeSec * 3 + u.animTime) * 1.8 * zoom : 0;
    const headX = heading.vertical ? 0 : flipX ? -6.5 : 6.5;
    const headY = heading.band === 'back' ? -11 : heading.band === 'front' ? -4 : -7;

    const drawSingleCreature = (ox: number, oy: number, bodyColor: string, headColor: string) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect((ox - 4) * zoom, (oy - 2) * zoom, 1.8 * zoom, 5 * zoom);
      ctx.fillRect((ox + 3) * zoom, (oy - 2) * zoom, 1.8 * zoom, 5 * zoom);

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(ox * zoom, (oy - 5) * zoom - walkBob, 7.5 * zoom, 5 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = headColor;
      ctx.beginPath();
      ctx.arc((ox + headX) * zoom, (oy + headY) * zoom + graze - walkBob, 3.2 * zoom, 0, Math.PI * 2);
      ctx.fill();
    };

    if (u.kind === 'sheep') {
      drawSingleCreature(0, 0, '#f8fafc', '#334155');
    } else {
      // 创 6:19 一公一母成对活物！
      if (species === 'lion') {
        drawSingleCreature(-5, -2, '#d97706', '#92400e');
        drawSingleCreature(5, 3, '#eab308', '#ca8a04');
      } else if (species === 'deer') {
        drawSingleCreature(-5, -2, '#a16207', '#78350f');
        drawSingleCreature(5, 3, '#b45309', '#92400e');
      } else {
        drawSingleCreature(-5, -2, '#f8fafc', '#475569');
        drawSingleCreature(5, 3, '#f1f5f9', '#475569');
      }
    }
  },

};
