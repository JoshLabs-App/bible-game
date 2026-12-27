import type { Ch33GameState, TenderUnitId } from '../../game/ch33/ch33Types';
import { Ch33SpriteBank, drawRoundedPill, sharedBackdropCache, type CanvasHotspot } from './ch33SpriteLoader';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

let cachedMapCanvas: HTMLCanvasElement | null = null;
let cachedMapKey = '';

function paintParchmentMapBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topY = Math.max(94, h * 0.115),
  mapH = h * 0.52
): { padX: number; topY: number; mapW: number; mapH: number } {
  const padX = Math.max(12, w * 0.04);
  const mapW = w - padX * 2;
  const key = `${Math.round(w)}|${Math.round(h)}|${Math.round(topY)}|${Math.round(mapH)}`;

  if (!cachedMapCanvas || cachedMapKey !== key) {
    if (!cachedMapCanvas) cachedMapCanvas = document.createElement('canvas');
    cachedMapCanvas.width = Math.max(1, Math.round(w));
    cachedMapCanvas.height = Math.max(1, Math.round(h));
    const mctx = cachedMapCanvas.getContext('2d', { alpha: false });
    if (mctx) {
      const bg = mctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#2a2219');
      bg.addColorStop(0.5, '#3b2e1f');
      bg.addColorStop(1, '#1e1913');
      mctx.fillStyle = bg;
      mctx.fillRect(0, 0, w, h);

      mctx.save();
      drawRoundedPill(mctx, padX, topY, mapW, mapH, 18);
      const parch = mctx.createRadialGradient(w * 0.5, topY + mapH * 0.45, 20, w * 0.5, topY + mapH * 0.5, Math.max(mapW, mapH) * 0.72);
      parch.addColorStop(0, '#efe1c1');
      parch.addColorStop(0.75, '#dcc393');
      parch.addColorStop(1, '#ba9966');
      mctx.fillStyle = parch;
      mctx.fill();
      mctx.strokeStyle = 'rgba(122, 85, 39, 0.72)';
      mctx.lineWidth = 2;
      mctx.stroke();

      mctx.clip();
      const jordanX = padX + mapW * 0.46;
      mctx.strokeStyle = '#5389a6';
      mctx.lineWidth = Math.max(7, mapW * 0.022);
      mctx.lineCap = 'round';
      mctx.beginPath();
      mctx.moveTo(jordanX + 6, topY - 10);
      mctx.bezierCurveTo(jordanX - 10, topY + mapH * 0.3, jordanX + 14, topY + mapH * 0.65, jordanX - 6, topY + mapH + 10);
      mctx.stroke();

      mctx.lineWidth = Math.max(4, mapW * 0.012);
      mctx.beginPath();
      mctx.moveTo(padX + mapW * 0.92, topY + mapH * 0.34);
      mctx.quadraticCurveTo(padX + mapW * 0.68, topY + mapH * 0.42, jordanX + 2, topY + mapH * 0.42);
      mctx.stroke();

      mctx.fillStyle = '#2d5c76';
      mctx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
      mctx.textAlign = 'center';
      mctx.fillText('约旦河', jordanX - 24, topY + mapH * 0.14);
      mctx.fillText('雅博河', padX + mapW * 0.8, topY + mapH * 0.3);
      mctx.restore();
    }
    cachedMapKey = key;
  }

  ctx.drawImage(cachedMapCanvas, 0, 0, w, h);
  return { padX, topY, mapW, mapH };
}

export function paintPaceScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  const hotspots: CanvasHotspot[] = [];
  const bg = sprites.getStatic('backdrop_dawn');
  if (!bg || !sharedBackdropCache.drawBackdrop(ctx, bg, w, h, clamp(s.caravanProgress / 100, 0, 1), 1.12)) {
    ctx.fillStyle = '#5d4a34';
    ctx.fillRect(0, 0, w, h);
  }
  sharedBackdropCache.drawEdgeScrims(ctx, w, h);

  // 路途进度条放在中景天山带（h * 0.35），彻底避开顶部对话浮层！
  const trackX = w * 0.08;
  const trackW = w * 0.84;
  const trackY = h * 0.35;
  ctx.save();
  drawRoundedPill(ctx, trackX, trackY, trackW, 8, 4);
  ctx.fillStyle = 'rgba(16, 24, 34, 0.68)';
  ctx.fill();
  // 陡坡区 28-48% & 浅溪区 64-80%
  ctx.fillStyle = 'rgba(222, 135, 87, 0.55)';
  ctx.fillRect(trackX + trackW * 0.28, trackY, trackW * 0.2, 8);
  ctx.fillStyle = 'rgba(92, 165, 204, 0.6)';
  ctx.fillRect(trackX + trackW * 0.64, trackY, trackW * 0.16, 8);
  // 雅各进度
  drawRoundedPill(ctx, trackX, trackY, trackW * clamp(s.caravanProgress / 100, 0.02, 1), 8, 4);
  ctx.fillStyle = '#f7d996';
  ctx.fill();
  // 以扫疾行标尺
  const esauMarkX = trackX + trackW * clamp(s.esauRunnerProgress / 100, 0, 1);
  ctx.fillStyle = '#de8757';
  ctx.beginPath();
  ctx.arc(esauMarkX, trackY + 4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f0df';
  ctx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('陡坡', trackX + trackW * 0.38, trackY + 22);
  ctx.fillText('浅溪', trackX + trackW * 0.72, trackY + 22);
  ctx.fillText('以扫快步', Math.min(w - 36, esauMarkX), trackY - 8);
  ctx.restore();

  const groundY = h * 0.6;
  const personH = clamp(Math.min(w * 0.22, h * 0.15), 72, 114);
  const moving = s.pacePhase === 'herding' && s.paceMode !== 'rest' && !s.haltedByStrain;
  const walkCol = Math.floor(s.time * (s.paceMode === 'rush' ? 11 : 6.5)) % 6;

  // 若在浅溪区，绘制浅溪波光
  if (s.caravanProgress >= 62 && s.caravanProgress <= 82) {
    ctx.save();
    ctx.fillStyle = 'rgba(118, 182, 214, 0.32)';
    ctx.fillRect(0, groundY - 12, w, 28);
    ctx.restore();
  }

  // 雅各领队（偏右）
  const jacobX = w * 0.74;
  sprites.drawSheet(ctx, 'patriarch', moving ? 2 : 0, moving ? walkCol : Math.floor(s.time * 2) % 6, jacobX, groundY, personH, false);

  // 以扫在岔路口/告别动画
  if (s.pacePhase === 'guards_choice' || s.pacePhase === 'esau_depart') {
    const ex = w * (0.88 + s.departProgress * 0.22);
    sprites.drawSheet(ctx, 'esau', s.pacePhase === 'esau_depart' ? 2 : 0, walkCol, ex, groundY - 4, personH * 1.04, s.pacePhase === 'guards_choice');
  }

  // 三组娇嫩队列（幼童约瑟、乳羊母子、乳牛母子）——带实时活力圈 + 掉队可点照应热区！
  const slots: Array<{ id: TenderUnitId; baseX: number; yOff: number }> = [
    { id: 'joseph', baseX: w * 0.56, yOff: 4 },
    { id: 'ewes', baseX: w * 0.38, yOff: 8 },
    { id: 'calves', baseX: w * 0.21, yOff: 12 },
  ];

  for (const slot of slots) {
    const unit = s.tenders.find((t) => t.id === slot.id);
    if (!unit) continue;
    const ux = slot.baseX - unit.lag * w * 0.08;
    const uy = groundY + slot.yOff;
    if (slot.id === 'joseph') {
      sprites.drawSheet(ctx, 'rachel', moving ? 2 : 0, walkCol, ux - 18, uy - 2, personH * 0.86, false);
      sprites.drawSheet(ctx, 'joseph_child', moving ? 2 : 0, walkCol, ux + 8, uy + 4, personH * 0.58, false);
    } else if (slot.id === 'ewes') {
      sprites.drawAnimal(ctx, 'sheep', ux - 10, uy, personH * 0.5, moving, s.time, 2);
      sprites.drawAnimal(ctx, 'sheep', ux + 16, uy + 5, personH * 0.34, moving, s.time, 5);
    } else {
      sprites.drawAnimal(ctx, 'cattle', ux - 8, uy, personH * 0.56, moving, s.time, 4);
      sprites.drawAnimal(ctx, 'cattle', ux + 20, uy + 6, personH * 0.36, moving, s.time, 7);
    }

    // 活力弧与点按照应光圈（抬高条位，不遮挡拉结头巾）
    const color = unit.stamina >= 62 ? '#8ec79b' : unit.stamina >= 30 ? '#f7d996' : '#e57c68';
    ctx.save();
    const barW = 46;
    const barY = slot.id === 'joseph' ? uy - personH * 0.98 : uy - personH * 0.76;
    drawRoundedPill(ctx, ux - barW * 0.5, barY, barW, 6, 3);
    ctx.fillStyle = 'rgba(12, 18, 26, 0.72)';
    ctx.fill();
    drawRoundedPill(ctx, ux - barW * 0.5, barY, barW * (unit.stamina / 100), 6, 3);
    ctx.fillStyle = color;
    ctx.fill();

    if (unit.needsCare || unit.stamina < 45) {
      const r = 28 + Math.sin(unit.carePulse) * 4;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ux, uy - personH * 0.35, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 11.5px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('点此照应', ux, uy + 18);
      hotspots.push({ id: `care:${slot.id}`, x: ux - 38, y: uy - personH, w: 76, h: personH + 26, cursor: 'pointer' });
    }
    ctx.restore();
  }

  return hotspots;
}

export function paintCrossroadsScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  const hotspots: CanvasHotspot[] = [];

  if (s.crossroadsPhase === 'compass') {
    const { padX, topY, mapW, mapH } = paintParchmentMapBase(ctx, w, h, Math.max(94, h * 0.115), h * 0.52);

    const origin = { x: padX + mapW * 0.73, y: topY + mapH * 0.42 };
    const seir = { x: padX + mapW * 0.74, y: topY + mapH * 0.84 };
    const bethel = { x: padX + mapW * 0.25, y: topY + mapH * 0.72 };
    const succoth = { x: padX + mapW * 0.56, y: topY + mapH * 0.36 };
    const shechem = { x: padX + mapW * 0.27, y: topY + mapH * 0.41 };

    // 三条路线示意
    const drawPath = (to: { x: number; y: number }, color: string, dashed: boolean) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      if (dashed) ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
    };
    drawPath(seir, 'rgba(182, 76, 52, 0.75)', true);
    drawPath(bethel, 'rgba(180, 128, 36, 0.65)', true);
    drawPath(succoth, '#2d6a4f', false);
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 106, 79, 0.45)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(succoth.x, succoth.y);
    ctx.lineTo(shechem.x, shechem.y);
    ctx.stroke();
    ctx.restore();

    const drawNode = (
      id: string,
      pt: { x: number; y: number },
      title: string,
      sub: string,
      tone: 'seir' | 'bethel' | 'succoth' | 'muted',
      checked: boolean
    ) => {
      const r = tone === 'muted' ? 14 : 22;
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fillStyle =
        tone === 'seir'
          ? '#9e3b2b'
          : tone === 'bethel'
            ? '#9a681e'
            : tone === 'succoth'
              ? '#245842'
              : 'rgba(92, 75, 55, 0.45)';
      ctx.fill();
      ctx.strokeStyle = checked ? '#fde68a' : '#f8f0df';
      ctx.lineWidth = tone === 'succoth' ? 3 : 2;
      ctx.stroke();

      ctx.fillStyle = '#2b1e11';
      ctx.font = '700 13px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, pt.x, pt.y + r + 16);
      ctx.fillStyle = '#5c4630';
      ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(sub, pt.x, pt.y + r + 31);
      ctx.restore();

      if (tone !== 'muted') {
        hotspots.push({ id: `compass:${id}`, x: pt.x - 42, y: pt.y - 36, w: 84, h: 86, cursor: 'pointer' });
      }
    };

    // 雅博起点
    sprites.drawStatic(ctx, 'patriarch', origin.x, origin.y + 8, 44, true, 1, false);
    drawNode('seir', seir, '西珥（正南）', s.examinedSeir ? '已查 · 嘴上答应却未去' : '创 33:14 嘴上说去', 'seir', s.examinedSeir);
    drawNode('bethel', bethel, '伯特利（西南）', s.examinedBethel ? '已查 · 20年前许愿之地' : '创 28:20 许愿之地', 'bethel', s.examinedBethel);
    drawNode('succoth', succoth, '疏割（往西）', '点击沿雅各实际脚踪前行', 'succoth', false);
    drawNode('shechem', shechem, '示剑', '约旦河西', 'muted', false);
    return hotspots;
  }

  // 非地图阶段：复用离屏缓存谷地画布
  const bg = sprites.getStatic('backdrop_dawn');
  if (!bg || !sharedBackdropCache.drawBackdrop(ctx, bg, w, h, s.crossroadsPhase === 'succoth' ? 0.35 : 0.72, 1.1)) {
    ctx.fillStyle = '#3b2e22';
    ctx.fillRect(0, 0, w, h);
  }
  const dusk = s.crossroadsPhase === 'altar' || s.crossroadsPhase === 'altar_name' ? 0.42 : 0.14;
  ctx.fillStyle = `rgba(18, 20, 32, ${dusk})`;
  ctx.fillRect(0, 0, w, h);
  sharedBackdropCache.drawEdgeScrims(ctx, w, h);

  const groundY = h * 0.6;
  const heroH = clamp(Math.min(w * 0.22, h * 0.15), 74, 114);

  if (s.crossroadsPhase === 'succoth') {
    const houseX = w * 0.32;
    const booth1X = w * 0.64;
    const booth2X = w * 0.8;
    const bldgH = clamp(Math.min(w * 0.34, h * 0.21), 104, 160);

    if (s.succothHouse) {
      sprites.drawStatic(ctx, 'mudbrick_homestead', houseX, groundY + 10, bldgH, false);
    } else {
      ctx.save();
      drawRoundedPill(ctx, houseX - 52, groundY - 76, 104, 82, 14);
      ctx.fillStyle = 'rgba(229, 189, 115, 0.18)';
      ctx.fill();
      ctx.strokeStyle = '#f7d996';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 12.5px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('点此盖造房屋', houseX, groundY - 30);
      ctx.restore();
      hotspots.push({ id: 'succoth:house', x: houseX - 58, y: groundY - 82, w: 116, h: 94, cursor: 'pointer' });
    }

    if (s.succothBooths >= 1) {
      sprites.drawStatic(ctx, 'succoth_booth', booth1X, groundY + 4, bldgH * 0.72, false);
      sprites.drawAnimal(ctx, 'sheep', booth1X - 18, groundY + 18, heroH * 0.44, false, s.time, 1);
    }
    if (s.succothBooths >= 2) {
      sprites.drawStatic(ctx, 'succoth_booth', booth2X, groundY + 14, bldgH * 0.72, false);
      sprites.drawAnimal(ctx, 'sheep', booth2X - 12, groundY + 24, heroH * 0.44, false, s.time, 4);
    }
    if (s.succothBooths < 2) {
      const bx = s.succothBooths === 0 ? booth1X : booth2X;
      ctx.save();
      drawRoundedPill(ctx, bx - 46, groundY - 62, 92, 68, 12);
      ctx.fillStyle = 'rgba(142, 199, 155, 0.18)';
      ctx.fill();
      ctx.strokeStyle = '#8ec79b';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#bbf7d0';
      ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`点此搭棚 (${s.succothBooths}/2)`, bx, groundY - 24);
      ctx.restore();
      hotspots.push({ id: 'succoth:booth', x: bx - 52, y: groundY - 68, w: 104, h: 80, cursor: 'pointer' });
    }
    sprites.drawStatic(ctx, 'patriarch', w * 0.49, groundY + 18, heroH * 0.88, false);
  } else if (s.crossroadsPhase === 'ford') {
    // 涉渡约旦河
    const riverX = w * 0.34;
    const riverW = w * 0.32;
    const riverGrad = ctx.createLinearGradient(riverX, 0, riverX + riverW, 0);
    riverGrad.addColorStop(0, 'rgba(42, 95, 126, 0.25)');
    riverGrad.addColorStop(0.5, 'rgba(65, 134, 168, 0.78)');
    riverGrad.addColorStop(1, 'rgba(42, 95, 126, 0.25)');
    ctx.fillStyle = riverGrad;
    ctx.fillRect(riverX, h * 0.36, riverW, h * 0.36);

    // 远景示剑城
    sprites.drawStatic(ctx, 'walled_city', w * 0.86, h * 0.48, heroH * 1.15, false, 0.9, false);

    // 全队自左（东岸）向西/右进发渡河（视觉顺应右滑习惯）
    const jx = w * (0.18 + s.fordProgress * 0.62);
    const col = Math.floor(s.time * 7.5) % 6;
    sprites.drawSheet(ctx, 'patriarch', s.isHoldingFord ? 2 : 0, col, jx, groundY, heroH * 0.94, false);
    sprites.drawSheet(ctx, 'rachel', s.isHoldingFord ? 2 : 0, (col + 2) % 6, jx - 40, groundY + 6, heroH * 0.82, false);
    sprites.drawAnimal(ctx, 'sheep', jx - 74, groundY + 12, heroH * 0.45, s.isHoldingFord, s.time, 2);
  } else if (s.crossroadsPhase === 'scale') {
    // 远景示剑城与城东黑帐棚抬升至上中景山坡，绝不与天平文字打架
    sprites.drawStatic(ctx, 'walled_city', w * 0.22, h * 0.30, heroH * 0.96, false, 0.88, false);
    sprites.drawStatic(ctx, 'nomad_tent_black', w * 0.78, h * 0.32, heroH * 0.82, false, s.silverCount >= 100 ? 1 : 0.38);

    const cx = w * 0.5;
    const pivotY = h * 0.43;
    const arm = clamp(w * 0.27, 88, 138);

    ctx.save();
    // 青铜支柱与基座
    ctx.strokeStyle = '#c9974c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, pivotY - 10);
    ctx.lineTo(cx, pivotY + 116);
    ctx.stroke();
    ctx.fillStyle = '#9f6520';
    drawRoundedPill(ctx, cx - 48, pivotY + 112, 96, 12, 6);
    ctx.fill();

    // 摇摆横梁
    ctx.translate(cx, pivotY);
    ctx.rotate(s.scaleTilt * 0.34);
    ctx.strokeStyle = '#f7d996';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(arm, 0);
    ctx.stroke();
    ctx.fillStyle = '#f7d996';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    const drawPan = (px: number, label: string, sub: string, silverBlocks: number) => {
      ctx.save();
      ctx.translate(px, 0);
      ctx.rotate(-s.scaleTilt * 0.34);
      ctx.strokeStyle = 'rgba(247, 217, 150, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-30, 50);
      ctx.moveTo(0, 0);
      ctx.lineTo(30, 50);
      ctx.stroke();

      // 堆叠银块（qesitah 银锭，每 25 块添一层）
      if (silverBlocks > 0) {
        for (let b = 0; b < silverBlocks; b++) {
          const bx = ((b % 2) - 0.5) * 18;
          const by = 40 - Math.floor(b / 2) * 10;
          drawRoundedPill(ctx, bx - 10, by, 20, 9, 4);
          ctx.fillStyle = '#e2e8f0';
          ctx.fill();
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // 暖青铜深盘底
      ctx.fillStyle = '#8b5a22';
      ctx.beginPath();
      ctx.arc(0, 50, 34, 0, Math.PI, false);
      ctx.fill();
      ctx.strokeStyle = '#f7d996';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 深底高对比标签胶囊
      drawRoundedPill(ctx, -46, 88, 92, 34, 9);
      ctx.fillStyle = 'rgba(15, 22, 32, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(229, 189, 115, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f8f0df';
      ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, 103);
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(sub, 0, 117);
      ctx.restore();
    };
    drawPan(-arm, '城东支帐地', '哈抹子孙产业', 0);
    drawPan(arm, `${s.silverCount} / 100 块`, '古银 qesitah', Math.floor(s.silverCount / 25));
    ctx.restore();

    if (s.silverCount < 100) {
      hotspots.push({ id: 'scale:silver', x: cx, y: pivotY - 20, w: arm + 50, h: 150, cursor: 'pointer' });
    }
  } else {
    // 示剑城东：垒原石筑坛
    sprites.drawStatic(ctx, 'walled_city', w * 0.2, h * 0.46, heroH * 1.0, false, 0.78, false);
    sprites.drawStatic(ctx, 'nomad_tent_black', w * 0.8, h * 0.54, heroH * 0.92, false, 0.95);
    sprites.drawStatic(ctx, 'patriarch', w * 0.26, groundY + 10, heroH * 0.92, false);

    const ax = w * 0.52;
    const ay = groundY + 8;
    const altarH = clamp(Math.min(w * 0.34, h * 0.22), 108, 160);
    if (s.altarStones >= 3) {
      const glow = ctx.createRadialGradient(ax, ay - altarH * 0.65, 4, ax, ay - altarH * 0.65, altarH * 0.8);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(ax - altarH, ay - altarH * 1.5, altarH * 2, altarH * 1.8);
      sprites.drawStatic(ctx, 'stone_altar', ax, ay, altarH, false);
    } else {
      // 逐层垒石视觉反馈
      for (let layer = 0; layer < s.altarStones; layer++) {
        const lw = 86 - layer * 16;
        ctx.save();
        drawRoundedPill(ctx, ax - lw * 0.5, ay - 22 - layer * 20, lw, 22, 8);
        ctx.fillStyle = layer === 0 ? '#8c7a62' : '#a38f74';
        ctx.fill();
        ctx.strokeStyle = '#534535';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.strokeStyle = '#fde68a';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      drawRoundedPill(ctx, ax - 48, ay - 82, 96, 84, 14);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`点此垒石 (${s.altarStones}/3)`, ax, ay - 90);
      ctx.restore();
      hotspots.push({ id: 'altar:stone', x: ax - 54, y: ay - 96, w: 108, h: 104, cursor: 'pointer' });
    }
  }

  return hotspots;
}

export function paintEpilogueScene(
  ctx: CanvasRenderingContext2D,
  sprites: Ch33SpriteBank,
  s: Ch33GameState,
  w: number,
  h: number
): CanvasHotspot[] {
  // 终章地图紧凑定位于上半区（92px 起、高 36%），确保西珥、伯特利、疏割、示剑五地标 100% 完整露出在终章卡片上方！
  const { padX, topY, mapW, mapH } = paintParchmentMapBase(ctx, w, h, Math.max(92, h * 0.11), h * 0.365);
  const rev = clamp(s.epilogueReveal, 0, 1);

  const jabbok = { x: padX + mapW * 0.76, y: topY + mapH * 0.38 };
  const seir = { x: padX + mapW * 0.77, y: topY + mapH * 0.80 };
  const succoth = { x: padX + mapW * 0.57, y: topY + mapH * 0.34 };
  const shechem = { x: padX + mapW * 0.27, y: topY + mapH * 0.38 };
  const bethel = { x: padX + mapW * 0.26, y: topY + mapH * 0.78 };

  ctx.save();
  // ① 嘴上的承诺：雅博 → 西珥（断续红虚线）
  ctx.strokeStyle = `rgba(176, 62, 42, ${0.78 * rev})`;
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(jabbok.x, jabbok.y);
  ctx.lineTo(seir.x, seir.y);
  ctx.stroke();

  // ② 脚上的路径：雅博 → 疏割 → 示剑（实线）
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(36, 88, 66, ${0.92 * rev})`;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(jabbok.x, jabbok.y);
  ctx.lineTo(succoth.x, succoth.y);
  ctx.lineTo(shechem.x, shechem.y);
  ctx.stroke();

  // ③ 未走完的誓言：示剑 → 伯特利（金色虚光）
  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = `rgba(178, 122, 26, ${0.88 * rev})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(shechem.x, shechem.y);
  ctx.lineTo(bethel.x, bethel.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // 示剑坛火与伯特利星光 + 西珥红点
  sprites.drawStatic(ctx, 'stone_altar', shechem.x, shechem.y + 12, 36, false, rev, false);
  ctx.fillStyle = `rgba(158, 59, 43, ${0.9 * rev})`;
  ctx.beginPath();
  ctx.arc(seir.x, seir.y, 7, 0, Math.PI * 2);
  ctx.fill();
  const starPulse = 0.65 + Math.sin(s.time * 3) * 0.25;
  ctx.fillStyle = `rgba(180, 120, 20, ${starPulse * rev})`;
  ctx.beginPath();
  ctx.arc(bethel.x, bethel.y, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2b1e11';
  ctx.font = '700 11.5px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('西珥 · 嘴上说去', seir.x - 14, seir.y + 22);
  ctx.fillText('疏割 · 盖房搭棚', succoth.x + 4, succoth.y - 10);
  ctx.fillText('示剑 · 买地筑坛', shechem.x + 8, shechem.y - 22);
  ctx.fillText('伯特利 · 35:1 仍在等他', bethel.x + 22, bethel.y + 22);
  ctx.restore();

  return [];
}
