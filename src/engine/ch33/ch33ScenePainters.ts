import { BOW_MARKERS, type Ch33GameState, type FamilyGroupId, type RankSlotId } from '../../game/ch33/ch33Types';
import { Ch33SpriteBank, drawRoundedPill, sharedBackdropCache, type CanvasHotspot } from './ch33SpriteLoader';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

const FAMILY_META: Record<FamilyGroupId, { title: string; sub: string; leadSheet: 'maid' | 'matriarch' | 'rachel' }> = {
  maids: { title: '使女与孩子', sub: '辟拉 · 悉帕 · 四子', leadSheet: 'maid' },
  leah: { title: '利亚与孩子', sub: '利亚 · 流便 · 犹大等', leadSheet: 'matriarch' },
  rachel: { title: '拉结与约瑟', sub: '最深爱的妻子与幼子', leadSheet: 'rachel' },
};

function paintValleyBackdrop(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  w: number,
  h: number,
  dawn: number,
  panX: number,
  tension = 0
): number {
  const horizonY = h * 0.48;
  const bg = sprites.getStatic('backdrop_dawn');
  if (bg && sharedBackdropCache.drawBackdrop(ctx, bg, w, h, panX, 1.08)) {
    const nightAlpha = 0.66 * (1 - clamp(dawn, 0, 1));
    if (nightAlpha > 0.02) {
      ctx.fillStyle = `rgba(11, 18, 30, ${nightAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else {
    ctx.fillStyle = dawn < 0.4 ? '#1c2838' : '#7b644a';
    ctx.fillRect(0, 0, w, h);
  }

  // 紧张红褐薄雾（柔和水平渐变，零竖线接缝、极低 GPU 开销）
  if (tension > 0.05) {
    const haze = ctx.createLinearGradient(w * 0.32, 0, w, 0);
    haze.addColorStop(0, 'rgba(156, 52, 34, 0)');
    haze.addColorStop(1, `rgba(156, 52, 34, ${tension * 0.24})`);
    ctx.fillStyle = haze;
    ctx.fillRect(w * 0.32, 0, w * 0.68, h * 0.72);
  }

  // 离屏预烘烤顶部与底部遮罩（0 渐变创建开销）
  sharedBackdropCache.drawEdgeScrims(ctx, w, h);
  return horizonY;
}

function drawFamilyCluster(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  group: FamilyGroupId,
  cx: number,
  groundY: number,
  personH: number,
  time: number,
  bowTilt = 0
): void {
  const idleCol = Math.floor(time * 2.6) % 6;
  const squish = 1 - bowTilt * 0.24;
  if (group === 'maids') {
    sprites.drawSheet(ctx, 'maid', 0, idleCol, cx - personH * 0.26, groundY - 2, personH * 0.92 * squish, false);
    sprites.drawSheet(ctx, 'maid', 0, (idleCol + 2) % 6, cx + personH * 0.12, groundY + 3, personH * 0.9 * squish, false);
    sprites.drawSheet(ctx, 'child', 0, (idleCol + 1) % 6, cx + personH * 0.38, groundY + 6, personH * 0.64 * squish, false);
  } else if (group === 'leah') {
    sprites.drawSheet(ctx, 'matriarch', 0, idleCol, cx - personH * 0.16, groundY, personH * 0.96 * squish, false);
    sprites.drawSheet(ctx, 'child', 0, (idleCol + 3) % 6, cx + personH * 0.22, groundY + 4, personH * 0.68 * squish, false);
    sprites.drawSheet(ctx, 'child', 0, (idleCol + 1) % 6, cx - personH * 0.42, groundY + 6, personH * 0.62 * squish, false);
  } else {
    sprites.drawSheet(ctx, 'rachel', 0, idleCol, cx - personH * 0.12, groundY, personH * 0.95 * squish, false);
    sprites.drawSheet(ctx, 'joseph_child', 0, (idleCol + 2) % 6, cx + personH * 0.24, groundY + 6, personH * 0.62 * squish, false);
  }
}

export function paintDawnScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  const hotspots: CanvasHotspot[] = [];
  paintValleyBackdrop(ctx, sprites, w, h, s.sunrise, 0.22 + s.horizonDust * 0.25, s.horizonDust * 0.72);

  // 雅博浅溪微光（柔和多波纹倒影）
  const creekY = h * 0.565;
  ctx.save();
  const creekGrad = ctx.createLinearGradient(0, creekY - 12, 0, creekY + 14);
  creekGrad.addColorStop(0, 'rgba(130, 178, 206, 0)');
  creekGrad.addColorStop(0.5, `rgba(148, 194, 218, ${0.14 + s.sunrise * 0.18})`);
  creekGrad.addColorStop(1, 'rgba(130, 178, 206, 0)');
  ctx.fillStyle = creekGrad;
  ctx.fillRect(0, creekY - 12, w, 26);
  for (let i = 0; i < 6; i++) {
    const rx = ((i * 78 + s.time * 16) % (w + 90)) - 45;
    const ry = creekY + Math.sin(s.time * 1.4 + i) * 4;
    ctx.strokeStyle = `rgba(247, 217, 150, ${0.12 + s.sunrise * 0.22})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 28, ry);
    ctx.stroke();
  }
  ctx.restore();

  const groundY = h * 0.65;
  const heroH = clamp(Math.min(w * 0.38, h * 0.24), 108, 178);
  const heroX = w * 0.44;

  if (s.dawnPhase === 'crouch') {
    const tremor = s.liftProgress > 0.05 ? Math.sin(s.time * 28) * 1.8 * (1 - s.liftProgress) : 0;
    const liftOffset = s.liftProgress * heroH * 0.16;
    if (s.liftProgress < 0.72) {
      sprites.drawStatic(ctx, 'jabbok_crouch', heroX + tremor, groundY - liftOffset, heroH * 0.94, false, 1 - s.liftProgress * 0.45);
    }
    if (s.liftProgress > 0.35) {
      sprites.drawStatic(ctx, 'patriarch', heroX, groundY, heroH, false, clamp((s.liftProgress - 0.35) / 0.65, 0, 1));
    }

    // 向上托起光弧引导
    const ringY = groundY - heroH * 0.52;
    const pulse = 0.55 + Math.sin(s.time * 3.4) * 0.25;
    ctx.save();
    ctx.strokeStyle = `rgba(247, 217, 150, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(heroX, ringY, heroH * 0.34, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.06, s.liftProgress));
    ctx.stroke();
    ctx.fillStyle = 'rgba(248, 240, 223, 0.9)';
    ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↑ 按住或上滑扶起雅各', heroX, groundY + 26);
    ctx.restore();
    hotspots.push({ id: 'dawn_lift', x: heroX - heroH * 0.6, y: groundY - heroH * 1.2, w: heroH * 1.2, h: heroH * 1.4, cursor: 'grab' });
  } else {
    sprites.drawStatic(ctx, 'patriarch', heroX - s.horizonDust * w * 0.14, groundY, heroH, false, 1);
    // 远处东方扬起 400 人尘烟与剪影
    if (s.horizonDust > 0.05) {
      const dustX = w * (0.94 - s.horizonDust * 0.16);
      const dustY = h * 0.53;
      const g = ctx.createRadialGradient(dustX, dustY, 6, dustX, dustY, w * 0.28);
      g.addColorStop(0, `rgba(218, 134, 82, ${0.42 * s.horizonDust})`);
      g.addColorStop(1, 'rgba(218, 134, 82, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.3, w, h * 0.36);

      const silH = clamp(heroH * 0.38, 42, 68);
      for (let i = 0; i < 9; i++) {
        const sx = dustX + (i - 3) * (w * 0.028);
        const sy = dustY + (i % 3) * 8 + 16;
        if (i === 0) {
          sprites.drawSheet(ctx, 'esau', 0, 0, sx, sy, silH * 1.15, true, s.horizonDust * 0.88, false);
        } else {
          sprites.drawStatic(ctx, 'clansman', sx, sy, silH * 0.88, true, s.horizonDust * 0.85, false);
        }
      }
      ctx.save();
      ctx.fillStyle = `rgba(247, 217, 150, ${s.horizonDust})`;
      ctx.font = '700 13px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('东方来阵 · 以扫与四百人', Math.min(w - 86, dustX), dustY - silH * 0.7);
      ctx.restore();
    }
  }
  return hotspots;
}

export function paintRanksScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  const hotspots: CanvasHotspot[] = [];
  paintValleyBackdrop(ctx, sprites, w, h, 0.72, 0.45, 0.55 + s.dangerApproach * 0.25);

  const groundY = h * 0.57;
  const personH = clamp(Math.min(w * 0.2, h * 0.135), 64, 102);

  // 右侧逼近的以扫四百人压迫感阵列（使用纯净无白边 esau_sheet）
  const esauFrontX = w * (0.92 - s.dangerApproach * 0.08);
  sprites.drawSheet(ctx, 'esau', 0, Math.floor(s.time * 2.2) % 6, esauFrontX, groundY - 4, personH * 1.08, true, 0.96);
  for (let i = 0; i < 8; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    sprites.drawStatic(
      ctx,
      'clansman',
      esauFrontX + 20 + col * 14 + row * 8,
      groundY - 12 + row * 16 + (col % 2) * 5,
      personH * 0.78,
      true,
      0.86,
      false
    );
  }
  // 危险压境箭头线
  ctx.save();
  ctx.strokeStyle = 'rgba(229, 124, 104, 0.65)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(esauFrontX - 24, groundY - personH * 0.5);
  ctx.lineTo(w * 0.71, groundY - personH * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fca5a5';
  ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('← 以扫与四百人逼近', esauFrontX + 6, groundY - personH * 1.15);
  ctx.restore();

  // 三个阵位槽位（左→右：尽后头、中列、前列）
  const slotDefs: Array<{ id: RankSlotId; x: number; label: string; sub: string; danger: boolean }> = [
    { id: 'back', x: w * 0.17, label: '尽后头', sub: '离危险最远', danger: false },
    { id: 'mid', x: w * 0.39, label: '中列', sub: '缓冲位置', danger: false },
    { id: 'front', x: w * 0.61, label: '最前头', sub: '最先迎锋', danger: true },
  ];

  const slotW = clamp(w * 0.21, 76, 128);
  const slotH = clamp(personH * 1.48, 102, 152);

  for (const slot of slotDefs) {
    const assigned = s.rankSlots[slot.id];
    const sx = slot.x - slotW * 0.5;
    const sy = groundY - slotH * 0.76;
    ctx.save();
    drawRoundedPill(ctx, sx, sy, slotW, slotH, 14);
    ctx.fillStyle = assigned
      ? 'rgba(20, 31, 44, 0.74)'
      : s.selectedGroup
        ? 'rgba(229, 189, 115, 0.22)'
        : 'rgba(16, 24, 34, 0.58)';
    ctx.fill();
    ctx.lineWidth = s.selectedGroup && !assigned ? 2.2 : 1.5;
    ctx.strokeStyle = slot.danger
      ? 'rgba(229, 124, 104, 0.75)'
      : assigned
        ? 'rgba(229, 189, 115, 0.75)'
        : 'rgba(248, 240, 223, 0.32)';
    ctx.stroke();

    ctx.fillStyle = slot.danger ? '#fca5a5' : '#f7d996';
    ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slot.label, slot.x, sy + 18);
    ctx.fillStyle = 'rgba(248, 240, 223, 0.68)';
    ctx.font = '500 10.5px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(slot.sub, slot.x, sy + 33);
    ctx.restore();

    if (assigned) {
      drawFamilyCluster(ctx, sprites, assigned, slot.x, groundY + slotH * 0.16, personH * 0.86, s.time);
      ctx.save();
      ctx.fillStyle = '#f8f0df';
      ctx.font = '700 11.5px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(FAMILY_META[assigned].title, slot.x, sy + slotH - 8);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(248, 240, 223, 0.5)';
      ctx.font = '600 12px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('点此安放', slot.x, groundY - 4);
      ctx.restore();
    }

    if (s.ranksPhase === 'arrange') {
      hotspots.push({ id: `slot:${slot.id}`, x: sx, y: sy, w: slotW, h: slotH, cursor: 'pointer' });
    }
  }

  return hotspots;
}

export function paintBowsScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  const hotspots: CanvasHotspot[] = [];
  const warmDawn = 0.74 + (1 - s.esauTension) * 0.26;
  const pan = 0.25 + (s.jacobX / 100) * 0.45;
  paintValleyBackdrop(ctx, sprites, w, h, warmDawn, pan, s.esauTension * 0.72);

  const groundY = h * 0.62;
  const personH = clamp(Math.min(w * 0.24, h * 0.165), 76, 128);
  const toScreenX = (worldX: number) => w * 0.1 + (worldX / 100) * (w * 0.8);

  // 身后模糊守护的三列家眷与恐惧防线（以扫奔跑时防线咔嚓崩碎！）
  if (s.bowsPhase === 'approach' || s.bowsPhase === 'esau_run') {
    const lineAlpha = Math.max(0, 1 - s.shatterProgress * 1.4);
    if (lineAlpha > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(229, 124, 104, ${0.42 * lineAlpha})`;
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.6;
      [0.08, 0.13, 0.18].forEach((ratio) => {
        ctx.beginPath();
        ctx.moveTo(w * ratio, groundY - personH * 0.85);
        ctx.lineTo(w * ratio, groundY + 18);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();
    }
    drawFamilyCluster(ctx, sprites, 'rachel', w * 0.06, groundY + 10, personH * 0.52, s.time);
    drawFamilyCluster(ctx, sprites, 'leah', w * 0.11, groundY + 4, personH * 0.56, s.time);
    drawFamilyCluster(ctx, sprites, 'maids', w * 0.16, groundY - 2, personH * 0.58, s.time);
  }

  // 沙地脚印与七次俯伏金色星印
  if (s.bowsPhase === 'approach') {
    for (const fp of s.footprints) {
      const fx = toScreenX(fp.x);
      ctx.save();
      ctx.fillStyle = fp.isLimp ? `rgba(218, 165, 96, ${fp.alpha * 0.55})` : `rgba(38, 28, 18, ${fp.alpha * 0.42})`;
      ctx.beginPath();
      ctx.ellipse(fx, groundY + (fp.isLimp ? 5 : 1), fp.isLimp ? 5.5 : 4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    BOW_MARKERS.forEach((mx, idx) => {
      const sx = toScreenX(mx);
      const done = idx < s.bowCount;
      const isCurrent = idx === s.bowCount;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(sx, groundY + 3, isCurrent ? 14 : 9, isCurrent ? 5.5 : 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = done
        ? 'rgba(142, 199, 155, 0.5)'
        : isCurrent
          ? `rgba(247, 217, 150, ${0.35 + Math.sin(s.time * 5) * 0.2})`
          : 'rgba(248, 240, 223, 0.2)';
      ctx.fill();
      if (isCurrent) {
        ctx.strokeStyle = '#f7d996';
        ctx.lineWidth = 2;
        ctx.stroke();
        // 俯伏蓄力圆环
        if (s.bowHoldProgress > 0.02) {
          ctx.beginPath();
          ctx.arc(sx, groundY - personH * 0.48, 28, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * s.bowHoldProgress);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
        hotspots.push({ id: 'bows_spot', x: sx - 32, y: groundY - personH, w: 64, h: personH + 28, cursor: 'pointer' });
      }
      ctx.restore();
    });
  }

  // 主角与以扫演出
  if (s.bowsPhase === 'embrace') {
    const embraceAlpha = clamp(s.embraceProgress * 1.4, 0, 1);
    const halo = ctx.createRadialGradient(w * 0.5, h * 0.46, 10, w * 0.5, h * 0.46, Math.min(w, h) * 0.44);
    halo.addColorStop(0, `rgba(255, 224, 154, ${0.45 * embraceAlpha})`);
    halo.addColorStop(1, 'rgba(255, 224, 154, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    const closeupH = clamp(Math.min(w * 0.66, h * 0.4), 190, 310);
    sprites.drawStatic(ctx, 'embrace_hd', w * 0.5, h * 0.63, closeupH, false, embraceAlpha, true);
  } else if (s.bowsPhase === 'family_bow' || s.bowsPhase === 'done') {
    const meetX = w * 0.68;
    sprites.drawStatic(ctx, 'patriarch', meetX - 28, groundY + 2, personH * 0.96, false);
    sprites.drawSheet(ctx, 'esau', 0, Math.floor(s.time * 2) % 6, meetX + 26, groundY + 2, personH * 1.02, true);
    const groups: FamilyGroupId[] = ['maids', 'leah', 'rachel'];
    groups.forEach((g, idx) => {
      const bowing = s.bowsPhase === 'family_bow' && s.familyBowIndex === idx ? Math.sin(clamp(s.familyBowTimer / 1.4, 0, 1) * Math.PI) : 0;
      const gx = w * (0.48 - idx * 0.15);
      drawFamilyCluster(ctx, sprites, g, gx, groundY + 6 + idx * 4, personH * 0.82, s.time, bowing);
    });
  } else {
    const jx = toScreenX(s.jacobX);
    const limpDip = s.isHoldingWalk ? Math.max(0, -Math.sin(s.limpPhase)) * 4.5 : 0;
    if (s.bowAnim > 0.25) {
      sprites.drawStatic(ctx, 'jacob_bow', jx + 8, groundY + 6, personH * 0.88, false);
    } else {
      const row = s.isHoldingWalk ? 2 : 0;
      const col = s.isHoldingWalk ? Math.floor(s.jacobWalkCycle) % 6 : Math.floor(s.time * 2.5) % 6;
      sprites.drawSheet(ctx, 'patriarch', row, col, jx, groundY + limpDip, personH, false);
    }

    const ex = toScreenX(s.esauX);
    const esauRunning = s.bowsPhase === 'esau_run';
    if (esauRunning) {
      const runCol = Math.floor(s.time * 12) % 6;
      sprites.drawSheet(ctx, 'esau', 2, runCol, ex, groundY, personH * 1.05, true);
    } else {
      sprites.drawSheet(ctx, 'esau', 0, Math.floor(s.time * 2.2) % 6, ex, groundY, personH * 1.05, true);
    }
    // 远方四百随行族丁
    for (let i = 0; i < 6; i++) {
      sprites.drawStatic(
        ctx,
        'clansman',
        w * 0.9 + (i % 3) * 14,
        groundY - 10 + Math.floor(i / 3) * 16,
        personH * 0.72,
        true,
        0.82,
        false
      );
    }
  }

  return hotspots;
}

export function paintBlessingScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  const hotspots: CanvasHotspot[] = [];
  paintValleyBackdrop(ctx, sprites, w, h, 0.94, 0.56, 0);

  // 构图抬升至中上视野，确保 550 牲畜五群礼物完全露出在底部甲板上方
  const groundY = h * 0.44;
  const personH = clamp(Math.min(w * 0.22, h * 0.145), 74, 114);

  // 雅各（左）与以扫（右）相对而立
  const jx = w * 0.26;
  const ex = w * 0.74;
  sprites.drawStatic(ctx, 'patriarch', jx, groundY, personH, false);
  sprites.drawSheet(ctx, 'esau', 0, Math.floor(s.time * 2) % 6, ex, groundY, personH * 1.04, true);

  // 中景草坡：五群 550 牲畜礼物（山羊/绵羊/母骆驼+驼驹/牛/驴）
  const herdY = h * 0.525;
  const animalH = clamp(personH * 0.56, 42, 64);
  const giftShift = s.berakahAccepted ? w * 0.08 : 0;
  sprites.drawAnimal(ctx, 'sheep', w * 0.18 + giftShift, herdY + 2, animalH * 0.82, s.berakahAccepted, s.time, 1);
  sprites.drawAnimal(ctx, 'sheep', w * 0.30 + giftShift, herdY + 9, animalH * 0.78, s.berakahAccepted, s.time, 3);
  sprites.drawAnimal(ctx, 'camel', w * 0.46 + giftShift, herdY - 2, animalH * 1.15, s.berakahAccepted, s.time, 5);
  sprites.drawAnimal(ctx, 'cattle', w * 0.63 + giftShift, herdY + 6, animalH * 0.92, s.berakahAccepted, s.time, 7);
  sprites.drawAnimal(ctx, 'donkey', w * 0.78 + giftShift, herdY + 8, animalH * 0.80, s.berakahAccepted, s.time, 9);

  // Panim 光环提示在以扫面上（可直接轻点以扫的脸！）
  if (s.blessingPhase === 'panim') {
    const faceY = groundY - personH * 0.78;
    const pulse = 0.55 + Math.sin(s.time * 4.2) * 0.25;
    ctx.save();
    ctx.strokeStyle = `rgba(247, 217, 150, ${pulse})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ex, faceY, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦ 点按以扫之面 · panim', ex, faceY - 42);
    ctx.restore();
    hotspots.push({ id: 'blessing_panim_face', x: ex - 44, y: faceY - 44, w: 88, h: 88, cursor: 'pointer' });
  }

  // Berakah 光辉汇聚效果
  if (s.berakahAccepted || s.blessingGlow > 0.05) {
    const a = s.berakahAccepted ? 0.26 + Math.sin(s.time * 2.4) * 0.06 : s.blessingGlow * 0.35;
    const g = ctx.createRadialGradient(w * 0.5, groundY - personH * 0.4, 8, w * 0.5, groundY - personH * 0.4, w * 0.42);
    g.addColorStop(0, `rgba(247, 217, 150, ${a})`);
    g.addColorStop(1, 'rgba(247, 217, 150, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  return hotspots;
}
