/**
 * 朝向（纯数学，底层共用，不引用任何上层）：会动的东西「脸朝哪、画哪一行、要不要镜像」只由实际速度方向决定。
 *
 * 规则与主沙盘一致（src/assets/hdSprites.ts 的 resolveIsometricFacingBand 与图集选行）：
 *  - 图集里画的人和牲畜全部朝右：朝左走才镜像（flipX = 屏幕速度 x < 0）；
 *  - 朝上走（背影）、朝下走（斜前）、左右走（侧面）各用各的行；
 *  - 没有「布尔朝向」：不存在 face: 1 | -1，朝向永远是一个弧度（格子角 atan2(dgy, dgx)），由速度差分得出。
 * 这里不能 import hdSprites（它在 src/assets，是上层，还会把整批精灵拉进来），所以把判定函数原样抄一份；
 * scripts/audit-facing.mjs 会把两份逐点对比，谁改了一份没改另一份，npm run audit 就拦下。
 */
import { worldToGrid } from './isoGrid';

export type Band = 'front' | 'side' | 'back';
export interface FacingBand { band: Band; flipX: boolean; vertical: boolean }
/** human = 6×5 人物图集；sheep = 4×4 动物图集；cattle = 牛（单帧图 + 方向图）。 */
export type PoseKind = 'human' | 'sheep' | 'cattle';
export type CattleSprite = 'walk' | 'graze' | 'heading';

/** 主沙盘给人物的水平死区（hdSprites 里 hasSideWalkRow 的物种）；动物用默认值。 */
export const HUMAN_DEADZONE = 0.12;
const ANIMAL_DEADZONE = 1e-8;

/** 世界位移（屏幕平面，x 向右、y 向下）→ 格子朝向弧度。 */
export function facingFromWorldDelta(dwx: number, dwy: number): number {
  const g = worldToGrid(dwx, dwy);
  return Math.atan2(g.gy, g.gx);
}

/** 主沙盘的原判定（原样抄的，audit-facing 逐点对比，不要改）。背影的门槛比正面的低（偏北 12° 就背身），上下不对称。 */
export function bandOf(facingRad: number, deadZone = ANIMAL_DEADZONE): FacingBand {
  const sx = (Math.cos(facingRad) - Math.sin(facingRad)) * 2.0;
  const sy = Math.cos(facingRad) + Math.sin(facingRad);
  const absX = Math.abs(sx);
  const flipX = sx < -deadZone;
  const vertical = absX < 0.24 * Math.abs(sy);
  if (sy < -0.22 * Math.max(0.4, absX)) return { band: 'back', flipX, vertical };
  if (Math.abs(sy) <= 0.34 * absX) return { band: 'side', flipX, vertical };
  return { band: 'front', flipX, vertical };
}

/**
 * 第 13 章（以及以后各章）实际用的分带：上下对称。
 * 偏东偏北 18° 以内都还是侧面（与偏东偏南完全对称），超过才分别用背影 / 斜前；直上直下的判定不变。
 * 与主沙盘 bandOf 只差背影的门槛（主沙盘是 −0.22·max(0.4, |sx|)，这里是 −0.34·|sx|）；
 * 主沙盘要不要同步，等 B0-4 合并时决定（见 docs/OPEN-ITEMS.md）。
 */
export function bandSym(facingRad: number, deadZone = ANIMAL_DEADZONE): FacingBand {
  const sx = (Math.cos(facingRad) - Math.sin(facingRad)) * 2.0;
  const sy = Math.cos(facingRad) + Math.sin(facingRad);
  const absX = Math.abs(sx);
  const flipX = sx < -deadZone;
  const vertical = absX < 0.24 * Math.abs(sy);
  if (Math.abs(sy) <= SIDE_SLOPE * absX) return { band: 'side', flipX, vertical };
  return { band: sy < 0 ? 'back' : 'front', flipX, vertical };
}
/** 侧面带的斜率：|sy| ≤ 0.34·|sx| 都算侧面（约 ±18.8°），上下共用这一个数。 */
const SIDE_SLOPE = 0.34;

/**
 * 图集行：人物 待机 back?4:0、行走 back?3:side?2:1；
 * 羊 待机 back?3:0、行走 back?2:1；牛没有行（返回 -1，用 cattleSprite）。
 */
export function rowFor(kind: PoseKind, band: Band, moving: boolean): number {
  if (kind === 'human') return moving ? (band === 'back' ? 3 : band === 'side' ? 2 : 1) : (band === 'back' ? 4 : 0);
  if (kind === 'sheep') return moving ? (band === 'back' ? 2 : 1) : (band === 'back' ? 3 : 0);
  return -1;
}

/** 牛画哪一类图：行走时朝后或直上直下用方向图，其余用两帧行走图；待机低头吃草。 */
export function cattleSpriteFor(b: FacingBand, moving: boolean): CattleSprite {
  if (!moving) return 'graze';
  return b.vertical || b.band === 'back' ? 'heading' : 'walk';
}

export interface Pose extends FacingBand {
  row: number;
  sprite: CattleSprite | 'sheet';
  /** 牛直上直下走时方向图是左右交替抬腿，镜像不由方向决定，检查时跳过镜像一项。 */
  mirrorFree: boolean;
}

export function poseFor(kind: PoseKind, facingRad: number, moving: boolean): Pose {
  const b = bandSym(facingRad, kind === 'human' ? HUMAN_DEADZONE : ANIMAL_DEADZONE);
  if (kind === 'cattle') {
    const sprite = cattleSpriteFor(b, moving);
    return { ...b, row: -1, sprite, mirrorFree: sprite === 'heading' && b.vertical };
  }
  return { ...b, row: rowFor(kind, b.band, moving), sprite: 'sheet', mirrorFree: false };
}

/** 检查用：速度（屏幕或世界，方向一致即可）在走动时应当画成什么样。 */
export function expectedPose(vx: number, vy: number, kind: PoseKind): Pose {
  return poseFor(kind, facingFromWorldDelta(vx, vy), true);
}
