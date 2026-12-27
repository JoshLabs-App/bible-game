/**
 * 《创世记》第 33 章大规模人群与五群畜群三维景深编队器
 *
 * 1. 以扫与四百人（创 33:1, 16）：
 *    - 远景山隘蛇行纵队（~150人）+ 中景平原五支宗族分队（~145人）+ 近中景前锋护卫半月阵（~70人），
 *      合计约 365+ 名分层透视人物（连同山道烟尘呈现完整 400 人宗族大队），全员面朝西方雅各；
 *      第 16 节全队转身（背向远去帧 Row 3）沿东南山道回往西珥。
 * 2. 雅各家眷三列纵深（创 33:1–2, 6–7）：
 *    - 最前头：辟拉、悉帕 + 四子（但、拿弗他利、迦得、亚设）
 *    - 中列：利亚 + 六子一女（流便、西缅、利未、犹大、以萨迦、西布伦、底拿）
 *    - 尽后头：拉结 + 六岁幼子约瑟（第 7 节下拜时约瑟走在前侧）
 * 3. 五群礼物群群相离（创 32:14–16; 33:8–11）：
 *    - 山羊群（220只规模）· 绵羊群（220只规模）· 母骆驼与驼驹群（30母驼连驹）· 牛群（50头）· 母驴与驴驹群（30匹），
 *      每群之间留出清晰空地（创 32:16「使群群相离，有空闲的地方」），各由仆人牵引。
 */

import type {
  Ch33SheetKey,
  DepthDrawQueue,
  ImmerseSpriteBank,
  PerspectiveProjector,
} from './immerseSpriteBank';

interface SoldierSlot {
  wx: number;
  wy: number;
  sheet: 'clansman' | 'villager' | 'esau';
  heightM: number;
  seed: number;
  tier: 'pass' | 'plain' | 'vanguard';
}

function makeRng(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 预生成确定性的 372 名以扫随行人员坐标（零帧间抖动）
const ESAU_400_SLOTS: readonly SoldierSlot[] = (() => {
  const rng = makeRng(330400);
  const out: SoldierSlot[] = [];

  // 1) 远景东方山隘峡谷纵列（155 人，沿右上方山口蜿蜒而下 wy: 0.465 -> 0.538）
  for (let i = 0; i < 155; i++) {
    const u = i / 155;
    const wy = 0.466 + u * 0.072 + (rng() - 0.5) * 0.006;
    // 蜿蜒山道中心线：从右上山口 (wx=0.97) 折向山脚平原 (wx=0.81)
    const centerWx = 0.975 - u * 0.165 + Math.sin(u * 9.5) * 0.022;
    const spread = 0.016 + u * 0.032;
    const wx = centerWx + (rng() - 0.5) * spread * 2;
    out.push({
      wx,
      wy,
      sheet: i % 5 === 0 ? 'villager' : 'clansman',
      heightM: 1.66 + rng() * 0.12,
      seed: rng() * 20,
      tier: 'pass',
    });
  }

  // 2) 中景山脚平原五支宗族分队（150 人，5 个分队错落排开 wy: 0.542 -> 0.642）
  const companyCenters = [
    { cx: 0.75, cy: 0.558 },
    { cx: 0.87, cy: 0.555 },
    { cx: 0.71, cy: 0.598 },
    { cx: 0.83, cy: 0.602 },
    { cx: 0.94, cy: 0.595 },
  ];
  companyCenters.forEach((comp, cIdx) => {
    for (let k = 0; k < 30; k++) {
      const row = Math.floor(k / 6);
      const col = k % 6;
      const wx = comp.cx + (col - 2.5) * 0.0155 + (rng() - 0.5) * 0.008;
      const wy = comp.cy + (row - 2) * 0.0105 + (rng() - 0.5) * 0.005;
      out.push({
        wx,
        wy,
        sheet: k === 2 ? 'esau' : (k + cIdx) % 3 === 0 ? 'villager' : 'clansman',
        heightM: 1.67 + rng() * 0.13,
        seed: rng() * 20,
        tier: 'plain',
      });
    }
  });

  // 3) 近中景以扫身后精壮前锋随从（67 人，半月形护翼 wy: 0.648 -> 0.755）
  for (let i = 0; i < 67; i++) {
    const v = i / 67;
    const wy = 0.648 + v * 0.105 + (rng() - 0.5) * 0.006;
    const minWx = 0.755 + Math.abs(wy - 0.705) * 0.35;
    const wx = minWx + rng() * (0.985 - minWx);
    out.push({
      wx,
      wy,
      sheet: i % 9 === 0 ? 'esau' : i % 3 === 0 ? 'villager' : 'clansman',
      heightM: 1.68 + rng() * 0.14,
      seed: rng() * 20,
      tier: 'vanguard',
    });
  }

  return out;
})();

export function enqueueEsau400Host(
  ctx: CanvasRenderingContext2D,
  sprites: ImmerseSpriteBank,
  proj: PerspectiveProjector,
  queue: DepthDrawQueue,
  animTime: number,
  opts: {
    /** 0..1 初见时自山口推进显现 */
    marchIn: number;
    /** 0..1 第 16 节转身向东南回往西珥 */
    departSeir: number;
    /** 整体横向偏移（用于镜头横移） */
    offsetX?: number;
    alpha?: number;
  }
): void {
  const { marchIn, departSeir, offsetX = 0, alpha = 1 } = opts;
  if (alpha <= 0.02 || marchIn <= 0.01) return;

  // 东方山口与山坡扬起的浩大行军尘烟
  const dustAlpha = alpha * Math.min(1, marchIn * 1.2) * (0.38 + departSeir * 0.25);
  if (dustAlpha > 0.02) {
    queue.push(0.52, () => {
      const dustX = proj.w * (0.86 + offsetX);
      const dustY = proj.h * 0.50;
      const g = ctx.createRadialGradient(dustX, dustY, 8, dustX, dustY, proj.w * 0.32);
      g.addColorStop(0, `rgba(214, 168, 114, ${dustAlpha})`);
      g.addColorStop(0.55, `rgba(198, 148, 96, ${dustAlpha * 0.45})`);
      g.addColorStop(1, 'rgba(198, 148, 96, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(proj.w * 0.48, proj.h * 0.34, proj.w * 0.52, proj.h * 0.34);
    });
  }

  const isMarchingIn = marchIn < 0.96 && departSeir <= 0.01;
  const isDeparting = departSeir > 0.01;

  for (let i = 0; i < ESAU_400_SLOTS.length; i++) {
    const slot = ESAU_400_SLOTS[i];
    // 入场时自东向西推进；离场时向东南远方退去
    const enterShift = (1 - marchIn) * (slot.tier === 'pass' ? 0.06 : 0.14);
    const departWx = slot.wx + enterShift + departSeir * 0.18 + offsetX;
    const departWy = slot.wy - departSeir * 0.065;
    if (departWx > 1.04 || departWx < -0.04) continue;

    const sx = departWx * proj.w;
    const sy = departWy * proj.h;
    const hPx = proj.humanPx(departWy, slot.heightM);
    const haze = proj.hazeAt(departWy);
    const unitAlpha = alpha * (1 - haze * 0.42) * (1 - departSeir * 0.45);

    queue.push(departWy, () => {
      if (hPx < 9.5) {
        // 极远山道剪影点绘（百人蛇行长龙，省算力且具真实远山透视感）
        ctx.save();
        ctx.fillStyle = `rgba(78, 58, 40, ${unitAlpha * 0.76})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy - hPx * 0.45, Math.max(1.4, hPx * 0.18), hPx * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const row = isDeparting ? 3 : isMarchingIn ? 1 : 0;
      const fps = isDeparting || isMarchingIn ? 5.4 : 1.6;
      const col = Math.floor(animTime * fps + slot.seed) % 6;
      // 迎向雅各时全员面朝西方 (faceRight = false)；第 16 节回西珥时面朝东南远去 (faceRight = true, Row 3 背影)
      const faceRight = isDeparting;
      sprites.drawPerson(ctx, slot.sheet, row, col, sx, sy, hPx, faceRight, unitAlpha, 0);
    });
  }
}

export interface FamilyRanksPose {
  /** 0 = 聚拢在雅各身边(33:1)，1 = 排成三列纵深面向东方(33:2) */
  formation: number;
  /** 正在上前下拜的梯队 */
  bowingGroup: 'none' | 'maids' | 'leah' | 'rachel_joseph';
  /** 0..1 当前梯队上前与俯身进度 */
  bowStepProgress: number;
  /** 横向镜头偏移 */
  offsetX?: number;
  alpha?: number;
}

export function enqueueJacobThreeFamilyRanks(
  ctx: CanvasRenderingContext2D,
  sprites: ImmerseSpriteBank,
  proj: PerspectiveProjector,
  queue: DepthDrawQueue,
  animTime: number,
  pose: FamilyRanksPose
): void {
  const { formation, bowingGroup, bowStepProgress, offsetX = 0, alpha = 1 } = pose;
  if (alpha <= 0.02) return;

  const isFormingWalk = formation > 0.04 && formation < 0.96;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const calcBowOffset = (group: 'maids' | 'leah' | 'rachel_joseph') => {
    if (bowingGroup !== group) return { dx: 0, dip: 0, walking: isFormingWalk };
    // 前 35% 向前迈步靠近以扫，中间 45% 恭敬俯身下拜，末 20% 起身静立
    const stepForward = Math.min(1, bowStepProgress / 0.36) * 0.085;
    const bowCurve =
      bowStepProgress < 0.28
        ? 0
        : Math.sin(Math.min(1, (bowStepProgress - 0.28) / 0.62) * Math.PI);
    return {
      dx: stepForward,
      dip: bowCurve,
      walking: bowStepProgress < 0.32,
    };
  };

  // 1) 最前头：两个使女（辟拉、悉帕）和她们的四个孩子（但、拿弗他利、迦得、亚设）
  {
    const b = calcBowOffset('maids');
    const baseWx = lerp(0.28, 0.355, formation) + b.dx + offsetX;
    const members: Array<{ key: Ch33SheetKey; dx: number; wy: number; hm: number; seed: number }> = [
      { key: 'maid', dx: 0.000, wy: 0.706, hm: 1.60, seed: 1 },
      { key: 'maid', dx: -0.024, wy: 0.734, hm: 1.58, seed: 3 },
      { key: 'child', dx: 0.020, wy: 0.716, hm: 1.22, seed: 2 },
      { key: 'child', dx: 0.012, wy: 0.744, hm: 1.14, seed: 4 },
      { key: 'child', dx: -0.010, wy: 0.722, hm: 1.06, seed: 5 },
      { key: 'child', dx: -0.004, wy: 0.752, hm: 0.98, seed: 0 },
    ];
    for (const m of members) {
      queue.push(m.wy, () => {
        const col = Math.floor(animTime * (b.walking ? 5.2 : 2.0) + m.seed) % 6;
        sprites.drawPerson(
          ctx,
          m.key,
          b.walking ? 2 : 0,
          col,
          (baseWx + m.dx) * proj.w,
          m.wy * proj.h,
          proj.humanPx(m.wy, m.hm),
          true, // 始终面朝东方（右侧以扫）
          alpha,
          b.dip
        );
      });
    }
  }

  // 2) 中列：利亚和她的六个儿子（流便 12–13 岁至西布伦）与幼女底拿
  {
    const b = calcBowOffset('leah');
    const baseWx = lerp(0.22, 0.225, formation) + b.dx * 1.15 + offsetX;
    const members: Array<{ key: Ch33SheetKey; dx: number; wy: number; hm: number; seed: number }> = [
      { key: 'matriarch', dx: 0.004, wy: 0.720, hm: 1.61, seed: 0 },
      { key: 'child', dx: 0.024, wy: 0.704, hm: 1.36, seed: 1 }, // 长子流便（已近少年肩高）
      { key: 'child', dx: 0.020, wy: 0.736, hm: 1.28, seed: 2 }, // 西缅
      { key: 'child', dx: -0.014, wy: 0.708, hm: 1.21, seed: 3 }, // 利未
      { key: 'child', dx: -0.018, wy: 0.738, hm: 1.15, seed: 4 }, // 犹大
      { key: 'child', dx: 0.008, wy: 0.750, hm: 1.05, seed: 5 }, // 以萨迦
      { key: 'child', dx: -0.008, wy: 0.758, hm: 0.97, seed: 1 }, // 西布伦
      { key: 'child', dx: -0.028, wy: 0.726, hm: 0.91, seed: 2 }, // 幼女底拿
    ];
    for (const m of members) {
      queue.push(m.wy, () => {
        const col = Math.floor(animTime * (b.walking ? 5.2 : 2.0) + m.seed) % 6;
        sprites.drawPerson(
          ctx,
          m.key,
          b.walking ? 2 : 0,
          col,
          (baseWx + m.dx) * proj.w,
          m.wy * proj.h,
          proj.humanPx(m.wy, m.hm),
          true,
          alpha,
          b.dip
        );
      });
    }
  }

  // 3) 尽后头：拉结和六岁幼子约瑟（创 33:2 拉结和约瑟在尽后头；33:7 随后约瑟和拉结也前来下拜）
  {
    const b = calcBowOffset('rachel_joseph');
    const baseWx = lerp(0.16, 0.095, formation) + b.dx * 1.45 + offsetX;
    // 第 7 节下拜时，约瑟走到拉结前头（+0.024），严格贴合经文语序翻转！
    const josephLead = bowingGroup === 'rachel_joseph' ? 0.024 : -0.012;
    const rachelWy = 0.728;
    const josephWy = 0.738;

    queue.push(rachelWy, () => {
      const col = Math.floor(animTime * (b.walking ? 5.2 : 2.0) + 2) % 6;
      sprites.drawPerson(
        ctx,
        'rachel',
        b.walking ? 2 : 0,
        col,
        baseWx * proj.w,
        rachelWy * proj.h,
        proj.humanPx(rachelWy, 1.59),
        true,
        alpha,
        b.dip
      );
    });
    queue.push(josephWy, () => {
      const col = Math.floor(animTime * (b.walking ? 5.4 : 2.2) + 4) % 6;
      sprites.drawPerson(
        ctx,
        'joseph_child',
        b.walking ? 2 : 0,
        col,
        (baseWx + josephLead) * proj.w,
        josephWy * proj.h,
        proj.humanPx(josephWy, 1.04),
        true,
        alpha,
        b.dip
      );
    });
  }
}

interface HerdSpec {
  species: 'goat' | 'sheep' | 'camel' | 'cattle' | 'donkey';
  count: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  withYoungRatio: number;
  droverDx: number;
}

interface HerdAnimalSlot {
  species: 'goat' | 'sheep' | 'camel' | 'cattle' | 'donkey';
  wx: number;
  wy: number;
  scaleFactor: number;
  seed: number;
}

const FIVE_GIFT_DROVES_DATA: { animals: HerdAnimalSlot[]; drovers: Array<{ wx: number; wy: number; seed: number }> } = (() => {
  const rng = makeRng(321415);
  const specs: HerdSpec[] = [
    // 1. 母山羊 200 + 公山羊 20（远中景左坡）
    { species: 'goat', count: 38, cx: 0.20, cy: 0.545, rx: 0.11, ry: 0.026, withYoungRatio: 0.15, droverDx: 0.125 },
    // 2. 母绵羊 200 + 公绵羊 20（中景草场，与山羊群留出清晰间隔）
    { species: 'sheep', count: 44, cx: 0.47, cy: 0.565, rx: 0.115, ry: 0.028, withYoungRatio: 0.18, droverDx: 0.130 },
    // 3. 奶崽子的母骆驼 30 只，各带着驼驹（中景右侧高大驼群）
    { species: 'camel', count: 24, cx: 0.74, cy: 0.585, rx: 0.105, ry: 0.030, withYoungRatio: 0.48, droverDx: 0.120 },
    // 4. 母牛 40 + 公牛 10（近中景左草坡）
    { species: 'cattle', count: 22, cx: 0.22, cy: 0.655, rx: 0.115, ry: 0.032, withYoungRatio: 0.22, droverDx: 0.132 },
    // 5. 母驴 20 + 驴驹 10（近中景中右草坡）
    { species: 'donkey', count: 18, cx: 0.56, cy: 0.665, rx: 0.095, ry: 0.028, withYoungRatio: 0.34, droverDx: 0.110 },
  ];

  const animals: HerdAnimalSlot[] = [];
  const drovers: Array<{ wx: number; wy: number; seed: number }> = [];

  for (const sp of specs) {
    drovers.push({ wx: sp.cx + sp.droverDx, wy: sp.cy + 0.008, seed: rng() * 10 });
    for (let i = 0; i < sp.count; i++) {
      // 椭圆自然簇拥分布
      const angle = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng());
      const isYoung = rng() < sp.withYoungRatio;
      animals.push({
        species: sp.species,
        wx: sp.cx + Math.cos(angle) * sp.rx * rad,
        wy: sp.cy + Math.sin(angle) * sp.ry * rad,
        scaleFactor: isYoung ? 0.58 : 0.94 + rng() * 0.12,
        seed: rng() * 16,
      });
    }
  }
  return { animals, drovers };
})();

/**
 * 绘制创 33:8–11 五群共 550 只（另有驼驹，经文未记数）规模的礼物畜群（群群相离，每群配仆人牵引）
 */
export function enqueueFiveGiftDroves(
  ctx: CanvasRenderingContext2D,
  sprites: ImmerseSpriteBank,
  proj: PerspectiveProjector,
  queue: DepthDrawQueue,
  animTime: number,
  transferToEsauProgress: number
): void {
  const moving = transferToEsauProgress > 0.02 && transferToEsauProgress < 0.98;
  const shiftWx = transferToEsauProgress * 0.22;

  for (const d of FIVE_GIFT_DROVES_DATA.drovers) {
    const wx = d.wx + shiftWx;
    if (wx > 1.04) continue;
    queue.push(d.wy, () => {
      const col = Math.floor(animTime * (moving ? 4.8 : 1.8) + d.seed) % 6;
      sprites.drawPerson(
        ctx,
        'villager',
        moving ? 2 : 0,
        col,
        wx * proj.w,
        d.wy * proj.h,
        proj.humanPx(d.wy, 1.69),
        true,
        1 - proj.hazeAt(d.wy) * 0.35
      );
    });
  }

  for (const a of FIVE_GIFT_DROVES_DATA.animals) {
    const wx = a.wx + shiftWx;
    if (wx > 1.05 || wx < -0.05) continue;
    queue.push(a.wy, () => {
      sprites.drawLivestock(
        ctx,
        a.species,
        wx * proj.w,
        a.wy * proj.h,
        proj.pxPerMeter(a.wy),
        true, // 五群礼物全部面向东方以扫大营
        moving,
        false,
        animTime,
        a.seed,
        a.scaleFactor,
        1 - proj.hazeAt(a.wy) * 0.32
      );
    });
  }
}

const NURSING_CARAVAN_FLOCK: readonly HerdAnimalSlot[] = (() => {
  const rng = makeRng(331314);
  const out: HerdAnimalSlot[] = [];
  // 雅各自家浩大乳养牧群：绵羊母子 52 只、山羊母子 24 只、乳牛与牛犊 18 头、驮畜骆驼与毛驴 14 匹（共 108 只）
  for (let i = 0; i < 52; i++) {
    const isLamb = i % 2 === 1;
    const baseIdx = Math.floor(i / 2);
    const u = baseIdx / 26;
    const wx = 0.08 + u * 0.44 + (isLamb ? 0.012 : 0) + (rng() - 0.5) * 0.022;
    const wy = 0.58 + (baseIdx % 5) * 0.028 + (isLamb ? 0.006 : 0) + (rng() - 0.5) * 0.010;
    out.push({ species: 'sheep', wx, wy, scaleFactor: isLamb ? 0.52 : 0.96, seed: rng() * 14 });
  }
  for (let i = 0; i < 24; i++) {
    const isKid = i % 3 === 1;
    const wx = 0.06 + (i / 24) * 0.38 + (rng() - 0.5) * 0.025;
    const wy = 0.545 + (i % 4) * 0.018 + (rng() - 0.5) * 0.008;
    out.push({ species: 'goat', wx, wy, scaleFactor: isKid ? 0.54 : 0.94, seed: rng() * 14 });
  }
  for (let i = 0; i < 18; i++) {
    const isCalf = i % 2 === 1;
    const base = Math.floor(i / 2);
    const wx = 0.14 + (base / 9) * 0.36 + (isCalf ? 0.016 : 0) + (rng() - 0.5) * 0.018;
    const wy = 0.67 + (base % 3) * 0.032 + (isCalf ? 0.008 : 0);
    out.push({ species: 'cattle', wx, wy, scaleFactor: isCalf ? 0.56 : 0.98, seed: rng() * 14 });
  }
  for (let i = 0; i < 8; i++) {
    out.push({
      species: i < 4 ? 'camel' : 'donkey',
      wx: 0.05 + i * 0.052,
      wy: 0.61 + (i % 2) * 0.035,
      scaleFactor: i % 3 === 2 ? 0.62 : 0.98,
      seed: rng() * 14,
    });
  }
  return out;
})();

/**
 * 绘制创 33:12–16 雅各体恤幼童与乳畜的浩大自家牧群队伍
 */
export function enqueueNursingCaravan(
  ctx: CanvasRenderingContext2D,
  sprites: ImmerseSpriteBank,
  proj: PerspectiveProjector,
  queue: DepthDrawQueue,
  animTime: number,
  movingSlowly: boolean,
  driftWx: number
): void {
  for (const a of NURSING_CARAVAN_FLOCK) {
    const wx = a.wx + driftWx;
    if (wx < -0.06 || wx > 0.96) continue;
    queue.push(a.wy, () => {
      sprites.drawLivestock(
        ctx,
        a.species,
        wx * proj.w,
        a.wy * proj.h,
        proj.pxPerMeter(a.wy),
        true,
        movingSlowly,
        false,
        animTime * 0.72, // 刻意放缓步频，体现「量着群畜和孩子的力量慢慢的前行」
        a.seed,
        a.scaleFactor,
        1 - proj.hazeAt(a.wy) * 0.3
      );
    });
  }

  // 随群照看乳畜的牧人
  const shepherds = [
    { wx: 0.12 + driftWx, wy: 0.64, seed: 1 },
    { wx: 0.32 + driftWx, wy: 0.57, seed: 3 },
    { wx: 0.48 + driftWx, wy: 0.69, seed: 5 },
  ];
  for (const sh of shepherds) {
    queue.push(sh.wy, () => {
      const col = Math.floor(animTime * (movingSlowly ? 3.8 : 1.6) + sh.seed) % 6;
      sprites.drawPerson(
        ctx,
        'villager',
        movingSlowly ? 2 : 0,
        col,
        sh.wx * proj.w,
        sh.wy * proj.h,
        proj.humanPx(sh.wy, 1.68),
        true,
        0.95
      );
    });
  }
}
