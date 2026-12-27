/**
 * 外壳公共的 Mover：所有章里一切会动的东西（人、牲畜）都只能经它创建（由外壳按章数据 movers 声明统一生成）。
 * 来源：src/engine/ch13/ch13Mover.ts（B0-5a 提炼，逻辑逐字相同；朝向规则仍在 src/core/facing.ts，不另抄）。
 * 两份的一致性由 scripts/audit-shell.mjs 守住（同样的轨迹喂进去，朝向、步态、选帧逐帧对比）；
 * 第 13 章迁到外壳以后（B0-5b）删掉老文件，这条检查随之改成对 facing.ts 的表驱动。
 * - 位置由外面给（脚本路径、手指带着走、牧群跟随），速度由「位置差分」得出，朝向 = 实际速度方向：
 *   不存在布尔朝向；速度很小就保持上一个朝向并切到待机（带迟滞，不闪切）。
 * - 步频由走过的屏幕距离驱动（gait 每过一格 = 走了一个步长），所以脚不在地上滑；
 *   步频有上限，走得比上限还快时 strideRatio 会变大，自动检查（R2）会抓到。
 * 纯逻辑：不碰画布和 DOM；画法在 moverDraw.ts。
 */
import { type Band, type CattleSprite, type PoseKind, facingFromWorldDelta, poseFor } from '../../core/facing';
import type { MoverSpecies } from '../../data/chapters/types';

export type { MoverSpecies };

interface Spec {
  kind: PoseKind;
  /** 精灵高度（比例 1 时的屏幕像素）。 */
  bodyH: number;
  /** 每个步态帧走过的距离 / 身高（人 0.17 取自主沙盘；羊、牛按各自 walkFps 估）。 */
  ref: number;
  /** 步态帧率上限（帧/秒）：再快脚就滑了。 */
  maxFps: number;
  /** 自然步速（身高/秒）。 */
  natural: number;
}

/**
 * 物种规格表。SHELL-3a 新增的物种只沿用下面三套现有量级，不另造数值：
 * - 人（6×5 图集）：成年主要人物沿用 lot 的 88，平民 / 仆人 / 孩子沿用 clansman 的 84（孩子的图集里人已经画小了，不再缩）；ref 0.17、maxFps 13、natural 1.2 与 patriarch 相同。
 * - 羊式小牲畜（4×4 图集：羊羔、鹿）：沿用 sheep 的 ref 0.22、maxFps 14、natural 2.3；羊羔图集里已按 60% 画小，bodyH 与羊相同 36；鹿 40。
 * - 牛式大牲畜（驴、骆驼，也是 4×4 图集，朝向走 'sheep' 的选行规则）：沿用 cattle 的 ref 0.24、maxFps 9.5；驴 bodyH 40、natural 1.7（与牛同）；骆驼 bodyH 60、natural 1.3（屏幕速度与牛相当）。
 * 速度上限仍是 Herd 里的「natural × bodyH × 1.3」，各新物种都低于「maxFps × ref × bodyH」（脚不滑，audit-species 逐个算）。
 */
const HUMAN = { kind: 'human', ref: 0.17, maxFps: 13, natural: 1.2 } as const;
const SMALL = { kind: 'sheep', ref: 0.22, maxFps: 14, natural: 2.3 } as const;
const BIG = { kind: 'sheep', ref: 0.24, maxFps: 9.5 } as const;
const MAIN = { ...HUMAN, bodyH: 88 };
const PLAIN = { ...HUMAN, bodyH: 84 };

export const MOVER_SPECS: Record<MoverSpecies, Spec> = {
  patriarch: { kind: 'human', bodyH: 92, ref: 0.17, maxFps: 13, natural: 1.2 },
  lot: { kind: 'human', bodyH: 88, ref: 0.17, maxFps: 13, natural: 1.2 },
  clansman: { kind: 'human', bodyH: 84, ref: 0.17, maxFps: 13, natural: 1.2 },
  sheep: { kind: 'sheep', bodyH: 36, ref: 0.22, maxFps: 14, natural: 2.3 },
  cattle: { kind: 'cattle', bodyH: 46, ref: 0.24, maxFps: 9.5, natural: 1.7 },
  // 平民与孩子
  citizen_woman: PLAIN, citizen_mid: PLAIN, citizen_old: PLAIN, citizen_youth: PLAIN, child: PLAIN, villager: PLAIN,
  // 仆人与埃及人
  egypt_servant: PLAIN, elder_servant: PLAIN, egypt_man: PLAIN, egypt_woman: PLAIN, egypt_child: PLAIN,
  // 具名人物：成年男主要人物 88，其余 84
  isaac_adult: MAIN, jacob_adult: MAIN, esau: MAIN, isaac_boy: PLAIN, benjamin: PLAIN, ephraim: PLAIN, hagar: PLAIN, ahuzzath: PLAIN, adam: MAIN, eve: PLAIN,
  // 牲畜与野兽
  lamb: { ...SMALL, bodyH: 36 },
  deer: { ...SMALL, bodyH: 40 },
  donkey: { ...BIG, bodyH: 40, natural: 1.7 },
  donkey_loaded: { ...BIG, bodyH: 40, natural: 1.7 },
  camel: { ...BIG, bodyH: 60, natural: 1.3 },
  camel_loaded: { ...BIG, bodyH: 60, natural: 1.3 },
};

/** 屏幕速度门限（像素/秒）：高于 V_ON 起步，低于 V_OFF 并持续 HOLD 秒才停；V_FACE 以上才更新朝向。 */
export const V_ON = 9;
export const V_OFF = 6;
export const V_FACE = 6;
const HOLD = 0.12;
/** 牛直上直下走（方向图只有单帧，原先靠左右镜像换腿，约 0.4 秒翻一次）：改成身体摇摆当步态，两次翻面之间至少隔这么久（迟滞）。 */
const FLIP_HOLD = 1.8;
const SMOOTH_TAU = 0.06;
/** 朝南偏东（斜前）作为出生朝向，主沙盘的默认站姿也是斜前。 */
const DEFAULT_FACING = facingFromWorldDelta(0.3, 1);

export interface MoverView {
  /** 屏幕像素 / 世界单位。 */
  zoom: number;
  /** 精灵比例（ShellCamera.sprite）。 */
  sprite: number;
}

export class Mover {
  readonly kind: PoseKind;
  x: number;
  y: number;
  /** 平滑后的世界速度（单位/秒），由位置差分得出。 */
  vx = 0;
  vy = 0;
  /** 朝向（格子弧度），只在速度够大时更新。 */
  facing = DEFAULT_FACING;
  moving = false;
  /** 脚下光环色（主角用；null = 没有），由外壳按章数据创建时设置。 */
  ring: string | null = null;
  /** 步态相位（帧数，距离驱动）。 */
  gait = 0;
  /** 最近约 0.5 秒的「每步态帧走过的距离 / 身高」。 */
  strideRatio = 0;
  /** 走过的总屏幕距离（像素，给检查用）。 */
  private px: number;
  private py: number;
  private quiet = 0;
  private sumD = 0;
  private sumF = 0;
  /** 直上直下走时的镜像状态（带迟滞，见 FLIP_HOLD）。 */
  stepFlip = false;
  private flipClock = 0;
  private lastK = 0;
  // 追赶（chase）自带的速度状态
  private cvx = 0;
  private cvy = 0;
  private wait = 0;
  readonly seed: number;

  constructor(readonly id: string, readonly species: MoverSpecies, x: number, y: number, seed = 0) {
    this.kind = MOVER_SPECS[species].kind;
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.seed = seed;
  }

  get spec(): Spec { return MOVER_SPECS[this.species]; }

  /** 瞬移（开幕摆位），不产生速度。 */
  snap(x: number, y: number, facing?: number): void {
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.vx = 0; this.vy = 0; this.cvx = 0; this.cvy = 0;
    this.moving = false; this.quiet = 0; this.wait = 0;
    if (facing !== undefined) this.facing = facing;
  }

  /** 到点：直接落在目标上，速度清零（落点已经在 1 个像素内，不会看出跳）。 */
  snapTo(x: number, y: number): void { this.x = x; this.y = y; this.cvx = 0; this.cvy = 0; }

  /** 朝着目标走，最大速度 vmax（世界单位/秒），起步 / 到点都有缓动；返回离目标的距离。 */
  chase(tx: number, ty: number, dt: number, vmax: number, gain = 3.2): number {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    const want = d < 0.5 ? 0 : Math.min(vmax, d * gain);
    const k = 1 - Math.exp(-dt / 0.14);
    this.cvx += ((d > 0 ? (dx / d) * want : 0) - this.cvx) * k;
    this.cvy += ((d > 0 ? (dy / d) * want : 0) - this.cvy) * k;
    // 不冲过头
    const step = Math.hypot(this.cvx, this.cvy) * dt;
    if (step >= d) { this.x = tx; this.y = ty; this.cvx = 0; this.cvy = 0; return 0; }
    this.x += this.cvx * dt; this.y += this.cvy * dt;
    return Math.hypot(tx - this.x, ty - this.y);
  }

  /** 牧群成员：领头的开始走了 delay 秒以后才起步（错峰），领头停了就各自慢慢收到位。 */
  follow(leader: Mover, ox: number, oy: number, delay: number, dt: number, vmax: number): void {
    if (leader.moving) this.wait += dt; else this.wait = 0;
    const tx = leader.x + ox, ty = leader.y + oy;
    // 领头的刚起步、自己还没动：等够 delay 秒（错峰）；其余时候（已在走、领头停了、摆位变了）直接追
    if (leader.moving && !this.moving && this.wait < delay) { this.cvx = 0; this.cvy = 0; } else this.chase(tx, ty, dt, vmax);
  }

  /** 每帧收尾：由位置差分得出速度、朝向、走 / 停、步态。dt 必须 > 0。 */
  sense(dt: number, view: MoverView): void {
    const rvx = (this.x - this.px) / dt, rvy = (this.y - this.py) / dt;
    this.px = this.x; this.py = this.y;
    const k = 1 - Math.exp(-dt / SMOOTH_TAU);
    this.vx += (rvx - this.vx) * k;
    this.vy += (rvy - this.vy) * k;
    const sp = Math.hypot(this.vx, this.vy) * view.zoom;
    if (!this.moving) {
      if (sp > V_ON) { this.moving = true; this.quiet = 0; }
    } else if (sp < V_OFF) {
      this.quiet += dt;
      if (this.quiet >= HOLD) { this.moving = false; this.quiet = 0; }
    } else this.quiet = 0;
    if (sp >= V_FACE) this.facing = facingFromWorldDelta(this.vx, this.vy);
    const body = this.spec.bodyH * view.sprite;
    const dist = Math.hypot(this.vx, this.vy) * view.zoom * dt;
    let frames = 0;
    if (this.moving) {
      frames = Math.min(dist / (this.spec.ref * body), this.spec.maxFps * dt);
      this.gait += frames;
    }
    this.flipClock += dt;
    const k2 = Math.floor(this.gait) % 2;
    if (k2 !== this.lastK) {
      if (this.flipClock >= FLIP_HOLD) { this.stepFlip = !this.stepFlip; this.flipClock = 0; }
      this.lastK = k2;
    }
    const decay = Math.exp(-dt / 0.5);
    this.sumD = this.sumD * decay + (this.moving ? dist : 0);
    this.sumF = this.sumF * decay + frames;
    this.strideRatio = this.sumF > 0.05 ? this.sumD / (this.sumF * body) : 0;
  }

  /** 自然步速（世界单位/秒）在当前镜头下的值。 */
  naturalSpeed(view: MoverView): number {
    return (this.spec.natural * this.spec.bodyH * view.sprite) / view.zoom;
  }
}

/** 这一刻该画哪一格：渲染和 QA 钩子共用同一份，检查看到的就是画出来的。 */
export interface MoverFrame {
  band: Band;
  flipX: boolean;
  vertical: boolean;
  /** 人 / 羊：图集行；牛：-1。 */
  row: number;
  col: number;
  /** 'sheet' = 人 / 羊图集；牛 = walk / graze / heading。 */
  sprite: CattleSprite | 'sheet';
  /** 牛的图名（walk1、walk2、graze1、graze2、heading-<列>），其他为 ''，给「两帧交替」检查用。 */
  frame: string;
  mirrorFree: boolean;
  /** 身体左右摇摆（弧度，绕脚底）：牛直上直下走时代替「每步翻面」；其余为 0。 */
  sway: number;
}

export function moverFrame(m: Mover, time: number): MoverFrame {
  const pose = poseFor(m.kind, m.facing, m.moving);
  const base = { band: pose.band, flipX: pose.flipX, vertical: pose.vertical, row: pose.row, sprite: pose.sprite, mirrorFree: pose.mirrorFree, sway: 0 };
  if (m.kind === 'human') {
    // 待机：慢慢呼吸（往返播放）；行走：步态相位 = 走过的距离
    const idle = Math.floor(time * 2.4 + m.seed * 3) % 10;
    const col = m.moving ? Math.floor(m.gait) % 6 : (idle < 6 ? idle : 10 - idle) % 6;
    return { ...base, col, frame: '' };
  }
  if (m.kind === 'sheep') {
    // 零弹跳：待机取低头吃草的稳立帧 {1,2,3,2}；行走只取四蹄着地的 1 和 3（第 0 列是腾跃帧，不用）
    const col = m.moving ? (Math.floor(m.gait) % 2 === 0 ? 1 : 3) : [1, 2, 3, 2][Math.floor(time * 1.5 + m.seed) % 4];
    return { ...base, col, frame: '' };
  }
  const k = Math.floor(m.gait) % 2;
  if (pose.sprite === 'heading') {
    const col = pose.vertical ? (pose.band === 'back' ? 2 : 3) : k;
    // 直上直下：步态靠身体左右摇摆（约 ±3°，绕脚底，没有上下弹），镜像只在迟滞（≥ 1.8 秒）之后才翻一次
    const sway = pose.vertical ? Math.sin(m.gait * Math.PI * 0.5) * 0.05 : 0;
    return { ...base, flipX: pose.vertical ? m.stepFlip : pose.flipX, col, frame: `heading-${col}${pose.vertical ? (sway >= 0 ? 'a' : 'b') : ''}`, sway };
  }
  if (pose.sprite === 'walk') return { ...base, col: k, frame: k === 0 ? 'walk1' : 'walk2' };
  const g = Math.floor(time * 1.35 + m.seed) % 2;
  return { ...base, col: g, frame: g === 0 ? 'graze1' : 'graze2' };
}
