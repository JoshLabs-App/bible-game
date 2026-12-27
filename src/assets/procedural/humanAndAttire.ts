import { EraAttireRegime } from '../../data/historicalConstraints';
import { Unit } from '../../types';
import { AnimatedSheetId, drawAnimatedSpriteCentered, drawHdSpriteCentered, HdSpriteId } from '../hdSprites';
import type { ProceduralRenderer } from '../proceduralRenderer';

export const proceduralHumanAndAttireMethods = {
  drawHuman(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    u: Unit,
    zoom: number,
    walkBob: number,
    timeSec: number,
    scholarRankId: 'shepherd' | 'scribe' | 'watchman' | 'scholar' = 'shepherd',
    postFallSkins = false,
    attireRegime: EraAttireRegime = postFallSkins ? 'patriarchal_canaan' : 'eden_innocence'
  ): void {
    const yOff = -walkBob;
    const isWorking =
      u.task.type === 'gather_node' ||
      u.task.type === 'build' ||
      u.task.type === 'farm' ||
      u.task.type === 'attack';

    const isFemale = Boolean(u.isFemale || u.name.includes('夏娃') || u.name.startsWith('女'));
    const isAdam = Boolean(u.isAdam || u.name.includes('亚当') || u.name.startsWith('男'));
    const isEdenEve = Boolean(attireRegime === 'eden_innocence' && !postFallSkins && isFemale);
    const isEdenAdam = Boolean(attireRegime === 'eden_innocence' && !postFallSkins && isAdam);
    const isHero =
      u.kind === 'moses' ||
      u.kind === 'patriarch' ||
      isEdenEve ||
      isEdenAdam;

    // 1. 严格时代衣冠约束（创 3:21–9 兽皮衣期 vs. 创 12–36 游牧族长/壮丁/女眷 vs. 创 37 彩衣少年 vs. 创 39–50 埃及细麻衣宰相/护卫）
    const isAntediluvianSkins = attireRegime === 'antediluvian_skins';
    const isEsauHunter = u.kind === 'raider' && u.name.includes('以扫');
    const isPastoralRetainer =
      u.kind === 'retainer' &&
      (u.squadGroupKey === 'esau_army' || u.name.includes('壮丁') || u.name.includes('随从'));
    const isCh33Child = Boolean(
      !u.isJosephChild && (u.ch33VisualRole === 'child' || (u.succothJuvenile && u.kind === 'villager'))
    );
    const isClothedMatriarch = Boolean(
      postFallSkins && !isAntediluvianSkins && isFemale && !isEdenEve && !isCh33Child && u.costumeOverride !== 'townswoman'
    );

    let customCostumeSprite: HdSpriteId | null = null;
    if (u.costumeOverride === 'skins_male' || (isAntediluvianSkins && !isFemale)) {
      customCostumeSprite = 'skins_garment';
    } else if (u.costumeOverride === 'skins_female' || (isAntediluvianSkins && isFemale)) {
      customCostumeSprite = 'skins_woman';
    } else if (u.costumeOverride === 'joseph_coat') {
      customCostumeSprite = 'joseph_coat';
    } else if (u.costumeOverride === 'joseph_vizier') {
      customCostumeSprite = 'joseph_vizier';
    } else if (u.costumeOverride === 'townsman') {
      customCostumeSprite = 'townsman';
    } else if (u.costumeOverride === 'townswoman') {
      customCostumeSprite = 'townswoman';
    } else if (u.costumeOverride === 'egypt_guard') {
      customCostumeSprite = 'egypt_guard';
    }

    let spriteId: HdSpriteId = 'villager';
    if (customCostumeSprite) {
      spriteId = customCostumeSprite;
    } else if (u.kind === 'moses') {
      spriteId = 'moses';
    } else if (isEdenEve) {
      spriteId = 'eve';
    } else if (isEdenAdam) {
      spriteId = 'adam';
    } else if (isClothedMatriarch) {
      spriteId = 'matriarch';
    } else if (u.kind === 'patriarch') {
      spriteId = 'patriarch';
    } else if (isEsauHunter) {
      spriteId = 'esau';
    } else if (isPastoralRetainer) {
      spriteId = 'clansman';
    } else if (u.kind === 'retainer') {
      spriteId = 'warrior';
    } else if (u.kind === 'raider') {
      spriteId = 'raider';
    }

    // 解除近景（zoom > 1.2）像素硬上限，让角色/俯伏/相拥平滑清晰放大至 ~130–185 CSS px
    const closeBoost = zoom > 1.2 ? 1 + Math.min(0.18, (zoom - 1.2) * 0.30) : 1;
    const humanSize = (basePx: number, minPx: number, normalMax: number, closeMax: number): number => {
      const cap = zoom > 1.2 ? closeMax : normalMax;
      return Math.max(minPx, Math.min(cap, basePx * zoom * closeBoost));
    };

    const sizePx = isHero || isEsauHunter
      ? humanSize(66, 54, 88, 162)
      : humanSize(58, 46, 76, 148);
    const isMoving =
      (u.startMoveDelay ?? 0) <= 0 && (u.path.length > 0 || u.task.type === 'move');
    const travel = u.succothTravel;
    const escorting = travel !== undefined;
    const screenDirX = Math.cos(u.facing) - Math.sin(u.facing);
    const flipX = screenDirX < -0.18;
    const breath = Math.sin(timeSec * 2.4 + u.animTime * 1.3);
    const stepPhase = Math.sin(timeSec * 8.2 + u.animTime);
    const scaleY = escorting ? 1 : isMoving
      ? 1 + Math.abs(stepPhase) * 0.022 - 0.008
      : 1 + breath * 0.018;
    const scaleX = escorting ? 1 : isMoving
      ? 1 - Math.abs(stepPhase) * 0.012 + 0.004
      : 1 - breath * 0.009;
    const idleSway = Math.sin(timeSec * 1.5 + u.animTime) * 0.014;
    const walkTilt = escorting && !isWorking ? 0 : isMoving
      ? stepPhase * 0.042
      : isWorking
        ? Math.sin(timeSec * 10 + u.animTime) * 0.065
        : idleSway;

    // 创 3:21 堕落被逐出伊甸时：耶和华神为亚当和他妻子用皮子做衣服给他们穿（简朴粗糙兽皮衣）
    const usePostFallSkins = postFallSkins && (isAdam || isFemale);
    const swing = isMoving ? Math.sin(u.animTime * 11) * 2.5 * zoom : isWorking ? Math.sin(timeSec * 10 + u.animTime) * 3.0 * zoom : 0;

    // 创 33:4 雅各与以扫抱颈亲嘴（优先高清双人合绘 jacob_esau_embrace_hd，优雅回退 jacob_esau_embrace）
    if (u.isEmbracing) {
      const embSz = humanSize(94, 72, 126, 185);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const embGlow = ctx.createRadialGradient(0, -embSz * 0.45, 4, 0, -embSz * 0.45, embSz * 0.68);
      embGlow.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      embGlow.addColorStop(0.55, 'rgba(228, 188, 119, 0.14)');
      embGlow.addColorStop(1, 'rgba(228, 188, 119, 0)');
      ctx.fillStyle = embGlow;
      ctx.beginPath();
      ctx.arc(0, -embSz * 0.45, embSz * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const embraceOpts = {
        sizePx: embSz,
        flipX: false,
        offsetY: Math.sin(timeSec * 2.2) * 0.8 * zoom,
        scaleX: 1 + Math.sin(timeSec * 2.0) * 0.012,
        scaleY: 1 - Math.sin(timeSec * 2.0) * 0.008,
        anchorBottomRatio: 0.055,
      };
      if (
        drawHdSpriteCentered(ctx, 'jacob_esau_embrace_hd', embraceOpts) ||
        drawHdSpriteCentered(ctx, 'jacob_esau_embrace', embraceOpts)
      ) {
        return;
      }
    }

    // 创 33:3 雅各七次俯伏在地专属跪拜精灵（原图面朝左下，朝向右侧以扫时水平翻转）
    if (u.kind === 'patriarch' && (u.bowTilt ?? 0) > 0.2) {
      const bowSz = humanSize(78, 60, 104, 168);
      const bowAmtNow = Math.min(1, u.bowTilt ?? 0.6);
      if (
        drawHdSpriteCentered(ctx, 'jacob_bow', {
          sizePx: bowSz,
          flipX: !flipX,
          offsetY: (1 - bowAmtNow) * 2 * zoom,
          scaleX: 1,
          scaleY: 0.96 + bowAmtNow * 0.04,
          anchorBottomRatio: 0.075,
        })
      ) {
        return;
      }
    }

    // 创 33 章幼童约瑟（约 6–7 岁牧童，严禁使用 37 章彩衣少年精灵；加载失败时优雅回退 child -> villager）
    if (u.isJosephChild) {
      const childSz = humanSize(62, 52, 86, 142);
      const childClock = escorting
        ? isMoving ? travel * 1.35 : u.animTime
        : (timeSec + u.animTime) * (isMoving ? 1.15 : 1.0);
      const childOpts = {
        sizePx: childSz,
        state: (isMoving || isWorking ? 'walk' : 'idle') as 'walk' | 'idle',
        facingRad: u.facing,
        animClockSec: childClock,
        flipX,
        offsetY: (u.bowTilt ?? 0) * 4.5 * zoom,
        rotationRad: (flipX ? -1 : 1) * ((u.bowTilt ?? 0) * 0.26),
        scaleX: 1,
        scaleY: 1 - (u.bowTilt ?? 0) * 0.12,
        anchorBottomRatio: 0.055,
      };
      if (
        drawAnimatedSpriteCentered(ctx, 'joseph_child', childOpts) ||
        drawAnimatedSpriteCentered(ctx, 'child', childOpts)
      ) {
        return;
      }
    }

    // 创 33 章非约瑟孩童（但/拿弗他利/迦得/亚设/流便/犹大/西缅/利未/以萨迦/西布伦/底拿）：优先 child 图集，回退 villager
    if (isCh33Child) {
      const kidSz = humanSize(58, 46, 80, 136);
      const kidClock = escorting
        ? isMoving ? travel * 1.32 : u.animTime
        : (timeSec + u.animTime) * (isMoving ? 1.12 : 1.0);
      const kidOpts = {
        sizePx: kidSz,
        state: (isMoving || isWorking ? 'walk' : 'idle') as 'walk' | 'idle',
        facingRad: u.facing,
        animClockSec: kidClock,
        flipX,
        offsetY: (u.bowTilt ?? 0) * 4.5 * zoom,
        rotationRad: (flipX ? -1 : 1) * ((u.bowTilt ?? 0) * 0.26),
        scaleX: 1,
        scaleY: 1 - (u.bowTilt ?? 0) * 0.12,
        anchorBottomRatio: 0.055,
      };
      if (
        drawAnimatedSpriteCentered(ctx, 'child', kidOpts) ||
        drawAnimatedSpriteCentered(ctx, 'villager', kidOpts)
      ) {
        return;
      }
    }

    // 时代专属衣冠（创 3:21–9 兽皮衣、约瑟彩衣、埃及细麻衣金链宰相、埃及折褶麻裙护卫、城门商贾市民）优先绘制！
    if (customCostumeSprite) {
      if (
        drawHdSpriteCentered(ctx, customCostumeSprite, {
          sizePx,
          flipX,
          offsetY: -walkBob * 0.6,
          rotationRad: walkTilt,
          scaleX,
          scaleY,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
    }

    // 古近东女眷按身份差异化挂载图集：使女(辟拉/悉帕/仆婢)->maid、拉结->rachel、利亚/族母->matriarch，加载失败优雅回退 matriarch！
    if (isClothedMatriarch) {
      const bowAmtMatSheet = u.bowTilt ?? 0;
      const matSheetSz = humanSize(68, 52, 88, 158);
      const matClock = escorting
        ? isMoving ? travel * 1.22 : u.animTime
        : (timeSec + u.animTime) * (isMoving ? 1.05 : 1.0);
      const isRachel = u.ch33VisualRole === 'rachel' || u.name.includes('拉结');
      const isMaid =
        u.ch33VisualRole === 'maid' ||
        u.name.includes('使女') ||
        u.name.includes('辟拉') ||
        u.name.includes('悉帕') ||
        u.name.includes('仆婢') ||
        u.name.includes('婢女');
      const preferredFemaleSheet: AnimatedSheetId = isRachel ? 'rachel' : isMaid ? 'maid' : 'matriarch';
      const femaleOpts = {
        sizePx: matSheetSz,
        state: (isMoving || isWorking ? 'walk' : 'idle') as 'walk' | 'idle',
        facingRad: u.facing,
        animClockSec: matClock,
        flipX,
        offsetY: bowAmtMatSheet * 5.0 * zoom,
        rotationRad: (flipX ? -1 : 1) * (bowAmtMatSheet * 0.28),
        scaleX: 1,
        scaleY: 1 - bowAmtMatSheet * 0.14,
        anchorBottomRatio: 0.055,
      };
      if (
        drawAnimatedSpriteCentered(ctx, preferredFemaleSheet, femaleOpts) ||
        (preferredFemaleSheet !== 'matriarch' && drawAnimatedSpriteCentered(ctx, 'matriarch', femaleOpts))
      ) {
        return;
      }
      let matSprite: HdSpriteId = 'matriarch';
      if (isMoving) {
        const strideIdx = Math.floor(escorting ? travel / 0.28 : (timeSec + u.animTime) * 4.4) % 2;
        matSprite = strideIdx === 0 ? 'matriarch_walk1' : 'matriarch_walk2';
      } else if (isWorking) {
        const workIdx = Math.floor((timeSec + u.animTime) * 3.0) % 2;
        matSprite = workIdx === 0 ? 'matriarch_work' : 'matriarch';
      }
      const bowAmtMat = u.bowTilt ?? 0;
      const matOffY = -walkBob * 0.55 + bowAmtMat * 5.0 * zoom;
      const matRot = walkTilt + (flipX ? -1 : 1) * (bowAmtMat * 0.28);
      if (
        drawHdSpriteCentered(ctx, matSprite, {
          sizePx,
          flipX,
          offsetY: matOffY,
          rotationRad: matRot,
          scaleX,
          scaleY: scaleY * (1 - bowAmtMat * 0.12),
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
    }

    // 若为以扫猎人或游牧宗族壮丁，优先使用 6x5 多向行走精灵表，加载前平滑回退专属单帧精灵（杜绝穿戴军盔军盾的违和感）！
    if (isEsauHunter || isPastoralRetainer) {
      const pastoralSheet: AnimatedSheetId = isEsauHunter ? 'esau' : 'clansman';
      const pastoralSz = isEsauHunter
        ? humanSize(74, 58, 98, 170)
        : humanSize(64, 52, 84, 152);
      const pastoralTempo = isMoving ? Math.max(0.9, Math.min(1.4, u.speed / 6.5)) : 1.0;
      if (
        drawAnimatedSpriteCentered(ctx, pastoralSheet, {
          sizePx: pastoralSz,
          state: isMoving || isWorking ? 'walk' : 'idle',
          facingRad: u.facing,
          animClockSec: escorting
            ? isMoving ? travel * 1.25 : u.animTime
            : (timeSec + u.animTime) * (isMoving ? pastoralTempo : 1.0),
          flipX,
          offsetY: 0,
          scaleX: 1,
          scaleY: 1,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
      if (
        drawHdSpriteCentered(ctx, spriteId, {
          sizePx,
          flipX,
          offsetY: -walkBob * 0.65,
          rotationRad: walkTilt,
          scaleX,
          scaleY,
          anchorBottomRatio: 0.055,
        })
      ) {
        return;
      }
    }

    // 全角色全方向无底座行走图集映射（创 1–50 章所有族长、仆人、壮丁、联军兵丁全部使用无圆底动态迈步精灵表！）
    let animSheetId: AnimatedSheetId = 'villager';
    if (u.kind === 'moses') {
      animSheetId = 'moses';
    } else if (usePostFallSkins) {
      // 创 3:21 堕落被逐出伊甸后披粗麻/皮衣行走（不再退回死板几何色块）
      animSheetId = isAdam ? 'moses' : 'villager';
    } else if (isEdenEve) {
      animSheetId = 'eve';
    } else if (isEdenAdam) {
      animSheetId = 'adam';
    } else if (u.kind === 'patriarch') {
      animSheetId = 'patriarch';
    } else if (u.kind === 'retainer') {
      animSheetId = 'warrior';
    } else if (u.kind === 'raider') {
      animSheetId = 'raider';
    } else {
      animSheetId = 'villager';
    }

    const sheetSizePx = isHero
      ? humanSize(72, 58, 96, 168)
      : humanSize(62, 50, 82, 150);
    const moveTempo = isMoving ? Math.max(0.88, Math.min(1.45, u.speed / 6.8)) : 1.0;

    // 创 32:31–33 章雅各毗努伊勒微跛步态（单侧轻沉）与 33:3 七次俯伏鞠躬姿态
    const limpClock = escorting ? travel * 13 : timeSec * 8.2;
    const limpPhase = u.hasPenielLimp && isMoving
      ? Math.max(0, Math.sin(limpClock)) * (escorting ? 0.22 : 1)
      : 0;
    const bowAmt = u.bowTilt ?? 0;
    const extraOffsetY = limpPhase * 3.2 * zoom + bowAmt * 6.5 * zoom;
    const extraRot =
      (flipX ? -1 : 1) * (limpPhase * 0.095 + bowAmt * 0.34);
    const extraScaleY = 1 - limpPhase * 0.04 - bowAmt * 0.16;

    if (
      drawAnimatedSpriteCentered(ctx, animSheetId, {
        sizePx: sheetSizePx,
        state: isMoving || isWorking ? 'walk' : 'idle',
        facingRad: u.facing,
        animClockSec: escorting
          ? isMoving ? travel * 1.25 : u.animTime
          : (timeSec + u.animTime) * (isMoving ? moveTempo : 1.0),
        flipX,
        offsetY: extraOffsetY,
        rotationRad: extraRot,
        scaleX: 1,
        scaleY: extraScaleY,
        anchorBottomRatio: 0.055,
      })
    ) {
      if ((u.kind === 'moses' || u.kind === 'patriarch') && scholarRankId === 'scholar') {
        const crownY = -sizePx * 0.98;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = Math.max(1.2, 1.5 * zoom);
        ctx.beginPath();
        ctx.ellipse(0, crownY, sizePx * 0.12, sizePx * 0.04, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (
      !usePostFallSkins &&
      drawHdSpriteCentered(ctx, spriteId, {
        sizePx,
        flipX,
        offsetY: yOff * 1.35,
        rotationRad: walkTilt,
        scaleX,
        scaleY,
        anchorBottomRatio: 0.055,
      })
    ) {
      // 严禁把摩西的朴素天然木牧羊杖画成发光魔法水晶杖！仅在最高积分头衔显示头顶温润书卷微徽
      if ((u.kind === 'moses' || u.kind === 'patriarch') && scholarRankId === 'scholar') {
        const crownY = -sizePx * 0.95 + yOff * 1.35;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = Math.max(1.2, 1.5 * zoom);
        ctx.beginPath();
        ctx.ellipse(0, crownY, sizePx * 0.12, sizePx * 0.04, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // 程序化兜底 / 创 3:21 简朴兽皮衣外观
    let robeMain = '#d6c7a9';
    let sashColor = '#78350f';
    if (u.kind === 'moses') {
      robeMain = '#78350f';
      sashColor = '#d6d3d1';
    } else if (usePostFallSkins) {
      robeMain = '#854d0e'; // 创 3:21 简朴兽皮衣
      sashColor = '#451a03';
    } else if (isFemale) {
      robeMain = '#3f6212'; // 枝叶遮映兜底色
      sashColor = '#65a30d';
    } else if (isAdam) {
      robeMain = '#365314';
      sashColor = '#4d7c0f';
    } else if (u.kind === 'patriarch' && !isAdam) {
      robeMain = '#44403c';
      sashColor = '#b45309';
    } else if (u.kind === 'retainer') {
      robeMain = '#9a3412';
      sashColor = '#78350f';
    } else if (u.kind === 'raider') {
      robeMain = '#7c2d12';
      sashColor = '#292524';
    } else if (u.kind === 'captive_lot') {
      robeMain = '#0f766e';
      sashColor = '#fde68a';
    }

    // 身躯长袍（女性裙摆更柔美舒展）
    const skirtHalf = isFemale ? 6.8 : 5.5;
    ctx.fillStyle = robeMain;
    ctx.beginPath();
    ctx.moveTo(-skirtHalf * zoom, 2.2 * zoom + yOff);
    ctx.lineTo(-4 * zoom, -15 * zoom + yOff);
    ctx.lineTo(4 * zoom, -15 * zoom + yOff);
    ctx.lineTo(skirtHalf * zoom, 2.2 * zoom + yOff);
    ctx.closePath();
    ctx.fill();

    // 腰带/披肩
    ctx.fillStyle = sashColor;
    ctx.fillRect(-4.5 * zoom, -8 * zoom + yOff, 9 * zoom, 2.5 * zoom);

    if (isFemale) {
      // 夏娃专属：深栗色柔美披肩长发（后背衬底）
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.ellipse(0, -16.5 * zoom + yOff, 5.8 * zoom, 6.8 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 头部面庞
    ctx.fillStyle = isFemale ? '#f6d09a' : '#f1c27d';
    ctx.beginPath();
    ctx.arc(0, -19 * zoom + yOff, 4.2 * zoom, 0, Math.PI * 2);
    ctx.fill();

    if (isFemale) {
      // 女性额前分缝秀发与金色细发箍（一眼与男性头巾区分）
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(0, -20.6 * zoom + yOff, 4.5 * zoom, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2 * zoom;
      ctx.beginPath();
      ctx.arc(0, -20.2 * zoom + yOff, 4.3 * zoom, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (isAdam) {
      // 亚当阳刚黑褐短发（不戴游牧白头巾，一眼看出受造之初的男人）
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(0, -20.6 * zoom + yOff, 4.5 * zoom, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
    } else {
      ctx.fillStyle = u.kind === 'raider' ? '#1e293b' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -20.5 * zoom + yOff, 4.4 * zoom, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // 积分头衔【圣约博学者】专属头顶荣耀金冠与环绕星芒
    if ((u.kind === 'moses' || u.kind === 'patriarch') && scholarRankId === 'scholar') {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, -26.5 * zoom + yOff, 6.2 * zoom, 2.2 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      const starX = Math.cos(timeSec * 3.2) * 8.5 * zoom;
      const starY = (-26.5 + Math.sin(timeSec * 3.2) * 2.4) * zoom + yOff;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(starX, starY, 1.8 * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 手持器物（摩西神杖与书卷 / 牧羊杖 / 盾矛 / 采集工具）
    if (u.kind === 'moses') {
      // 左手/腰侧背负的《创世记》羊皮书卷
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.1 * zoom;
      ctx.beginPath();
      ctx.roundRect(-8.5 * zoom, -13 * zoom + yOff, 4.4 * zoom, 9.5 * zoom, 1.5 * zoom);
      ctx.fill();
      ctx.stroke();

      // 右手朴素天然木牧羊杖（出 4:2，绝不画发光魔法水晶圆球）
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2 * zoom;
      ctx.beginPath();
      ctx.moveTo(6.5 * zoom, 2 * zoom + yOff);
      ctx.lineTo(7.2 * zoom, -25 * zoom + yOff);
      ctx.arc(9.2 * zoom, -25 * zoom + yOff, 2.2 * zoom, Math.PI, 0);
      ctx.stroke();
    } else if (u.kind === 'patriarch' && !isAdam) {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.0 * zoom;
      ctx.beginPath();
      ctx.moveTo(6 * zoom, 2 * zoom + yOff);
      ctx.lineTo(6 * zoom, -24 * zoom + yOff);
      ctx.arc(8 * zoom, -24 * zoom + yOff, 2.5 * zoom, Math.PI, 0);
      ctx.stroke();
    } else if (u.kind === 'retainer' || u.kind === 'raider') {
      // 圆盾与长矛
      ctx.fillStyle = u.kind === 'raider' ? '#64748b' : '#d97706';
      ctx.beginPath();
      ctx.arc(-5.5 * zoom, -9 * zoom + yOff, 4.2 * zoom, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6 * zoom;
      ctx.beginPath();
      ctx.moveTo(5.5 * zoom, 1 * zoom + yOff);
      ctx.lineTo(7 * zoom + swing * 0.4, -24 * zoom + yOff);
      ctx.stroke();
    } else if (isWorking) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.8 * zoom;
      ctx.beginPath();
      ctx.moveTo(4 * zoom, -11 * zoom + yOff);
      ctx.lineTo(10 * zoom, -16 * zoom + yOff + swing);
      ctx.stroke();
    }
  },

};
